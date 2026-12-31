import type { SyntaxNode } from "@lezer/common";
import type { ChangeSpec, EditorState, TransactionSpec } from "@codemirror/state";
import { EditorSelection } from "@codemirror/state";

import {
  enclosingNode,
  parsedField,
} from "@/tools/md-builder/editor/markdown-state";
import type { Step } from "@/tools/md-builder/editor/steps";
import { structureField } from "@/tools/md-builder/editor/structure";

const LIST_ITEM = new Set(["ListItem"]);
const LISTS = new Set(["BulletList", "OrderedList"]);
const NUMBER_PATTERN = /^(\d+)([.)])$/;

interface ListMark {
  item: SyntaxNode;
  from: number;
  to: number;
  text: string;
  base: number;
  indent: number;
  contentOffset: number;
  task: string;
}

export function listItemAt(state: EditorState, position: number) {
  return enclosingNode(state, position, LIST_ITEM);
}

function quoteLength(text: string) {
  return /^(?:[ \t]*> ?)*/.exec(text)?.[0].length ?? 0;
}

export function markOf(state: EditorState, item: SyntaxNode): ListMark | null {
  const mark = item.getChild("ListMark");
  if (!mark) return null;
  const line = state.doc.lineAt(mark.from);
  const before = state.sliceDoc(line.from, mark.from);
  const base = line.from + quoteLength(before);
  const after = state.sliceDoc(mark.to, line.to);
  const spaces = after.length - after.trimStart().length;
  const gap = after.trim() && spaces <= 4 ? Math.max(1, spaces) : 1;
  const hasTask = item.getChild("Task") !== null;
  return {
    item,
    from: mark.from,
    to: mark.to,
    text: state.sliceDoc(mark.from, mark.to),
    base,
    indent: mark.from - base,
    contentOffset: mark.to - base + gap,
    task: hasTask ? "[ ] " : "",
  };
}

function siblingItem(item: SyntaxNode, direction: "prevSibling" | "nextSibling") {
  let sibling = item[direction];
  while (sibling && sibling.name !== "ListItem") sibling = sibling[direction];
  return sibling;
}

function parentItem(item: SyntaxNode) {
  const parent = item.parent?.parent;
  return parent?.name === "ListItem" ? parent : null;
}

function isLoose(state: EditorState, item: SyntaxNode) {
  const hasBlankBetween = (from: number, to: number) =>
    /\n[ \t>]*\n/.test(state.sliceDoc(from, to));
  const previous = siblingItem(item, "prevSibling");
  const next = siblingItem(item, "nextSibling");
  if (previous) return hasBlankBetween(previous.to, item.from);
  return next !== null && hasBlankBetween(item.to, next.from);
}

function usesOneNumber(state: EditorState, list: SyntaxNode) {
  const numbers = list
    .getChildren("ListItem")
    .map((item) => markOf(state, item)?.text);
  return numbers.length > 1 && numbers.every((number) => number === numbers[0]);
}

function nextMarker(state: EditorState, mark: ListMark) {
  const numbered = NUMBER_PATTERN.exec(mark.text);
  if (!numbered || !mark.item.parent) return mark.text;
  if (usesOneNumber(state, mark.item.parent)) return mark.text;
  return `${Number(numbered[1]) + 1}${numbered[2]}`;
}

function linesOf(state: EditorState, item: SyntaxNode) {
  const first = state.doc.lineAt(item.from).number;
  const last = state.doc.lineAt(item.to).number;
  return Array.from({ length: last - first + 1 }, (_, index) => state.doc.line(first + index));
}

function topmostList(state: EditorState, position: number) {
  let node = enclosingNode(state, position, LISTS);
  let topmost = node;
  while (node) {
    if (LISTS.has(node.name)) topmost = node;
    node = node.parent;
  }
  return topmost;
}

function shiftLines(
  state: EditorState,
  item: SyntaxNode,
  amount: number,
  isSkippingFirst = false
): ChangeSpec[] {
  return linesOf(state, item).flatMap((line, index): ChangeSpec[] => {
    if (index === 0 && isSkippingFirst) return [];
    const at = line.from + quoteLength(line.text);
    const rest = line.text.slice(at - line.from);
    if (!rest.trim()) return [];
    if (amount > 0) return [{ from: at, insert: " ".repeat(amount) }];
    const removable = Math.min(-amount, rest.length - rest.trimStart().length);
    return removable > 0 ? [{ from: at, to: at + removable }] : [];
  });
}

export const renumberLists: Step = (state) => {
  const list = topmostList(state, state.selection.main.head);
  if (!list) return null;
  const changes: ChangeSpec[] = [];
  list.cursor().iterate((node) => {
    if (node.name !== "OrderedList" || usesOneNumber(state, node.node)) return;
    let expected: number | null = null;
    for (const item of node.node.getChildren("ListItem")) {
      const mark = markOf(state, item);
      const numbered = mark && NUMBER_PATTERN.exec(mark.text);
      if (!mark || !numbered) continue;
      expected = expected === null ? Number(numbered[1]) : expected + 1;
      const text = `${expected}${numbered[2]}`;
      if (text === mark.text) continue;
      changes.push({ from: mark.from, to: mark.to, insert: text });
      const widthChange = text.length - mark.text.length;
      if (widthChange) changes.push(...shiftLines(state, item, widthChange, true));
    }
  });
  return changes.length ? { changes } : null;
};

export function splitListItem(item: SyntaxNode): Step {
  return (state) => {
    const mark = markOf(state, item);
    if (!mark) return null;
    const { head } = state.selection.main;
    const line = state.doc.lineAt(mark.from);
    const lead = state.sliceDoc(line.from, mark.base) + " ".repeat(mark.indent);
    const quote = state.sliceDoc(line.from, mark.base).trimEnd();
    const separator = isLoose(state, item) ? `\n${quote}\n` : "\n";
    const gap = " ".repeat(mark.contentOffset - mark.indent - mark.text.length);
    const insert = `${separator}${lead}${nextMarker(state, mark)}${gap}${mark.task}`;
    const { from, to } = trimmedSplit(state, head);
    return {
      changes: { from, to, insert },
      selection: EditorSelection.cursor(from + insert.length),
    };
  };
}

export function trimmedSplit(state: EditorState, head: number) {
  const line = state.doc.lineAt(head);
  const structureLine = state.field(structureField).lines[line.number - 1];
  const before = state.sliceDoc(Math.min(structureLine.contentStart, head), head);
  const after = state.sliceDoc(head, line.to);
  return {
    from: head - (before.length - before.trimEnd().length),
    to: head + (after.length - after.trimStart().length),
  };
}

export function removeListMarker(item: SyntaxNode): Step {
  return (state) => {
    const line = state.doc.lineAt(item.from);
    const { contentStart } = state.field(structureField).lines[line.number - 1];
    const mark = markOf(state, item);
    if (!mark) return null;
    const isTouchingBefore = line.number > 1 && state.doc.line(line.number - 1).text.trim() !== "";
    const lastLine = state.doc.lineAt(item.to);
    const isTouchingAfter =
      lastLine.number < state.doc.lines && state.doc.line(lastLine.number + 1).text.trim() !== "";
    const lead = isTouchingBefore ? `${state.sliceDoc(line.from, mark.base).trimEnd()}\n` : "";
    const changes: ChangeSpec[] = [
      { from: line.from, insert: lead },
      { from: mark.base, to: contentStart },
      ...shiftLines(state, item, -mark.contentOffset, true),
    ];
    if (isTouchingAfter) changes.push({ from: lastLine.to, insert: "\n" });
    const start = line.from + lead.length + (mark.base - line.from);
    return { changes, selection: EditorSelection.cursor(start) };
  };
}

function markerLike(state: EditorState, item: SyntaxNode, mark: ListMark) {
  const target = markOf(state, item);
  const isSameKind = target && NUMBER_PATTERN.test(target.text) === NUMBER_PATTERN.test(mark.text);
  return !target || isSameKind ? null : target.text;
}

function outdentItem(state: EditorState, item: SyntaxNode): ChangeSpec[] {
  const parent = parentItem(item);
  const mark = markOf(state, item);
  const parentMark = parent && markOf(state, parent);
  if (!mark || !parent || !parentMark) return [];
  const marker = markerLike(state, parent, mark);
  const swap = marker ? [{ from: mark.from, to: mark.to, insert: marker }] : [];
  return [...shiftLines(state, item, parentMark.indent - mark.indent), ...swap];
}

function indentItem(state: EditorState, item: SyntaxNode): ChangeSpec[] {
  const previous = siblingItem(item, "prevSibling");
  const mark = markOf(state, item);
  const previousMark = previous && markOf(state, previous);
  if (!mark || !previousMark) return [];
  const restart = NUMBER_PATTERN.test(mark.text)
    ? [{ from: mark.from, to: mark.to, insert: mark.text.replace(/^\d+/, "1") }]
    : [];
  const nestedLists = previous.getChildren("OrderedList");
  const isJoiningNested = nestedLists.length > 0;
  return [
    ...shiftLines(state, item, previousMark.contentOffset - mark.indent),
    ...(isJoiningNested ? [] : restart),
  ];
}

function selectedItems(state: EditorState) {
  const { from, to } = state.selection.main;
  const first = listItemAt(state, from);
  if (!first || state.selection.main.empty) return first ? [first] : [];
  const items: SyntaxNode[] = [];
  state.field(parsedField).tree.iterate({
    from,
    to,
    enter(node) {
      if (node.name !== "ListItem") return;
      if (node.from < state.doc.lineAt(from).from) return;
      items.push(node.node);
      return false;
    },
  });
  return items.length ? items : [first];
}

export function shiftSelectedItems(direction: "in" | "out"): Step {
  return (state): TransactionSpec | null => {
    const changes = selectedItems(state).flatMap((item) =>
      direction === "in" ? indentItem(state, item) : outdentItem(state, item)
    );
    return changes.length ? { changes } : null;
  };
}

export function isNestedItem(item: SyntaxNode) {
  return parentItem(item) !== null;
}
