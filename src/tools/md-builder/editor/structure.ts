import type { SyntaxNode } from "@lezer/common";
import type { EditorState, Range, Text } from "@codemirror/state";
import { StateField } from "@codemirror/state";
import type { DecorationSet } from "@codemirror/view";
import { Decoration, EditorView } from "@codemirror/view";

import { parsedField } from "@/tools/md-builder/editor/markdown-state";
import {
  EmptyCellWidget,
  JoinWidget,
  ListMarkerWidget,
  type ListMarker,
} from "@/tools/md-builder/editor/widgets";
import {
  HEADER_ROW,
  parseTable,
  type MarkdownTable,
  type TableCell,
  type TableRow,
} from "@/tools/md-builder/lib/table-edit";

export type LineKind =
  | "text"
  | "heading"
  | "code"
  | "fence-open"
  | "fence-close"
  | "rule"
  | "raw"
  | "table"
  | "underline"
  | "empty"
  | "gap"
  | "collapsed";

export interface StructureLine {
  from: number;
  to: number;
  contentStart: number;
  kind: LineKind;
  isReachable: boolean;
  isJoined: boolean;
  listDepth: number;
  quoteDepth: number;
  listsBeforeQuote: number;
  classes: string[];
  marker: ListMarker | null;
}

export interface DocumentStructure {
  lines: StructureLine[];
  tables: MarkdownTable[];
  joins: { from: number; to: number }[];
  rawSpot: number | null;
  blocks: DecorationSet;
  rows: DecorationSet;
  cells: DecorationSet;
  atoms: DecorationSet;
}

interface Container {
  listDepth: number;
  quoteDepth: number;
  listsBeforeQuote: number;
  indent: number;
}

interface BuildContext {
  doc: Text;
  source: string;
  lines: StructureLine[];
  tables: MarkdownTable[];
  joins: { from: number; to: number }[];
  rawSpot: number | null;
  frontMatterEnd: number;
}

const HEADING_PATTERN = /^(?:ATX|Setext)Heading(\d)$/;
const BLANK_PATTERN = /^[\s>]*$/;
const PARAGRAPH_NODES = new Set(["Paragraph", "Task"]);
const RAW_NODES = new Set([
  "HTMLBlock",
  "CommentBlock",
  "ProcessingInstructionBlock",
  "LinkReference",
]);
const LIST_NODES = new Set(["BulletList", "OrderedList"]);
const ROOT: Container = { listDepth: 0, quoteDepth: 0, listsBeforeQuote: 0, indent: 0 };

export const ALIGN_STYLES = {
  none: "",
  left: "text-align:left",
  center: "text-align:center",
  right: "text-align:right",
} as const;

function lineIndex(context: BuildContext, position: number) {
  return context.doc.lineAt(position).number - 1;
}

function linesWithin(context: BuildContext, node: { from: number; to: number }) {
  return context.lines.slice(lineIndex(context, node.from), lineIndex(context, node.to) + 1);
}

function quotePrefixLength(text: string, quoteDepth: number) {
  let length = 0;
  for (let depth = 0; depth < quoteDepth; depth++) {
    const mark = /^[ \t]*> ?/.exec(text.slice(length));
    if (!mark) break;
    length += mark[0].length;
  }
  return length;
}

function leadingSpaces(text: string, limit = Infinity) {
  let length = 0;
  while (length < limit && (text[length] === " " || text[length] === "\t")) length++;
  return length;
}

function placeInContainer(line: StructureLine, container: Container) {
  line.listDepth = container.listDepth;
  line.quoteDepth = container.quoteDepth;
  line.listsBeforeQuote = container.listsBeforeQuote;
}

function proseStart(context: BuildContext, line: StructureLine) {
  const text = context.source.slice(line.from, line.to);
  const prefix = quotePrefixLength(text, line.quoteDepth);
  return line.from + prefix + leadingSpaces(text.slice(prefix));
}

function codeStart(context: BuildContext, line: StructureLine, indent: number) {
  const text = context.source.slice(line.from, line.to);
  const prefix = quotePrefixLength(text, line.quoteDepth);
  return line.from + prefix + leadingSpaces(text.slice(prefix), indent);
}

function hardBreakEnds(node: SyntaxNode) {
  const ends = new Set<number>();
  node.cursor().iterate((child) => {
    if (child.name === "HardBreak") ends.add(child.to);
  });
  return ends;
}

function visitProse(context: BuildContext, node: SyntaxNode) {
  const breaks = hardBreakEnds(node);
  linesWithin(context, node).forEach((line, index, all) => {
    line.kind = "text";
    if (index === 0) return;
    line.contentStart = proseStart(context, line);
    if (breaks.has(line.from)) return;
    const previous = all[index - 1];
    const trailing = context.source.slice(previous.contentStart, previous.to);
    const joinFrom = previous.to - (trailing.length - trailing.trimEnd().length);
    line.isJoined = true;
    context.joins.push({ from: joinFrom, to: line.contentStart });
  });
}

function visitHeading(context: BuildContext, node: SyntaxNode, level: number) {
  const lines = linesWithin(context, node);
  lines[0].kind = "heading";
  lines[0].classes.push("md-heading", `md-h${level}`);
  if (lines.length < 2) return;
  const underline = lines[lines.length - 1];
  if (context.rawSpot !== null && context.rawSpot >= underline.from && context.rawSpot <= underline.to) {
    underline.kind = "raw";
    return;
  }
  lines.slice(1, -1).forEach((line, index) => {
    line.kind = "heading";
    line.isJoined = true;
    line.contentStart = proseStart(context, line);
    context.joins.push({ from: lines[index].to, to: line.contentStart });
  });
  underline.kind = "underline";
  underline.isReachable = false;
}

function visitFencedCode(context: BuildContext, node: SyntaxNode) {
  const lines = linesWithin(context, node);
  const opening = lines[0];
  const quotePrefix = quotePrefixLength(
    context.source.slice(opening.from, opening.to),
    opening.quoteDepth
  );
  const indent = node.from - opening.from - quotePrefix;
  const hasClosing = node.getChildren("CodeMark").length > 1;
  lines.forEach((line, index) => {
    const isClosing = hasClosing && index === lines.length - 1 && index > 0;
    line.classes.push("md-code");
    line.kind = "code";
    if (index > 0) line.contentStart = codeStart(context, line, indent);
    if (index === 0) {
      line.kind = "fence-open";
      line.classes.push("md-fence", "md-code-first");
    }
    if (isClosing) {
      line.kind = "fence-close";
      line.isReachable = false;
      line.classes.push("md-fence-end");
    }
    if (index === lines.length - 1) line.classes.push("md-code-last");
  });
}

function visitIndentedCode(context: BuildContext, node: SyntaxNode) {
  const lines = linesWithin(context, node);
  lines.forEach((line, index) => {
    line.kind = "code";
    line.classes.push("md-code");
    line.contentStart = index === 0 ? node.from : codeStart(context, line, node.from - lines[0].from);
    if (index === 0) line.classes.push("md-code-first", "md-code-padded-top");
    if (index === lines.length - 1) line.classes.push("md-code-last", "md-code-padded-bottom");
  });
}

function visitRaw(context: BuildContext, node: { from: number; to: number }) {
  for (const line of linesWithin(context, node)) {
    line.kind = "raw";
    line.contentStart = line.from;
    line.classes.push("md-raw");
  }
}

function visitTable(context: BuildContext, node: SyntaxNode) {
  const table = parseTable(context.source, node.from, node.to);
  const lines = linesWithin(context, node);
  const delimiter = lines[1];
  const isTypingDelimiter =
    context.rawSpot !== null &&
    context.rawSpot >= delimiter.from &&
    context.rawSpot <= delimiter.to;
  if (!table || isTypingDelimiter) {
    visitRaw(context, node);
    return;
  }
  lines.forEach((line, index) => {
    line.kind = "table";
    line.isJoined = index > 0;
    line.contentStart = index === 0 ? table.from : line.from;
  });
  lines[0].classes.push("md-table");
  delimiter.isReachable = false;
  context.tables.push(table);
}

function markerFor(context: BuildContext, item: SyntaxNode, number: number | null) {
  const task = item.getChild("Task")?.getChild("TaskMarker");
  const mark = item.getChild("ListMark");
  if (!mark) return null;
  const line = context.lines[lineIndex(context, mark.from)];
  const isTaskOnLine = task && lineIndex(context, task.from) === lineIndex(context, mark.from);
  const markerEnd = isTaskOnLine ? task.to : mark.to;
  const after = context.source.slice(markerEnd, line.to);
  const spaces = leadingSpaces(after);
  line.contentStart = markerEnd + (spaces > 4 && after.trim() ? 1 : Math.min(spaces, after.trim() ? spaces : 1));
  line.marker = {
    number,
    isChecked: isTaskOnLine ? context.source[task.from + 1].toLowerCase() === "x" : null,
    checkAt: isTaskOnLine ? task.from + 1 : -1,
  };
  return line;
}

function visitList(context: BuildContext, list: SyntaxNode, container: Container) {
  const isOrdered = list.name === "OrderedList";
  let number = 0;
  for (const item of list.getChildren("ListItem")) {
    const mark = item.getChild("ListMark");
    if (number === 0 && mark && isOrdered) {
      number = parseInt(context.source.slice(mark.from, mark.to), 10) || 0;
    } else {
      number += 1;
    }
    const nested: Container = {
      ...container,
      listDepth: container.listDepth + 1,
      listsBeforeQuote: container.quoteDepth ? container.listsBeforeQuote : container.listDepth + 1,
    };
    linesWithin(context, item).forEach((line) => placeInContainer(line, nested));
    markerFor(context, item, isOrdered ? number : null);
    visitChildren(context, item, nested);
  }
}

function markBlockTop(context: BuildContext, node: SyntaxNode, isFirst: boolean) {
  const index = lineIndex(context, node.from);
  const previous = context.lines[index - 1];
  if (isFirst || !previous) return;
  const isTouching = !BLANK_PATTERN.test(context.source.slice(previous.from, previous.to));
  if (isTouching) context.lines[index].classes.push("md-touching");
}

function visitChildren(context: BuildContext, parent: SyntaxNode, container: Container) {
  let isFirst = true;
  for (let node = parent.firstChild; node; node = node.nextSibling) {
    if (node.name.endsWith("Mark")) continue;
    if (node.from < context.frontMatterEnd) continue;
    const isNestedList = LIST_NODES.has(node.name) && container.listDepth > 0;
    if (!isNestedList) markBlockTop(context, node, isFirst);
    isFirst = false;
    visitBlock(context, node, container);
  }
}

function visitQuote(context: BuildContext, node: SyntaxNode, container: Container) {
  const nested = { ...container, quoteDepth: container.quoteDepth + 1 };
  const lines = linesWithin(context, node);
  lines.forEach((line) => {
    placeInContainer(line, nested);
    line.contentStart = Math.max(line.contentStart, proseStart(context, line));
  });
  visitChildren(context, node, nested);
}

function visitBlock(context: BuildContext, node: SyntaxNode, container: Container) {
  const firstLine = context.lines[lineIndex(context, node.from)];
  firstLine.contentStart = Math.max(firstLine.contentStart, node.from);
  const heading = HEADING_PATTERN.exec(node.name);
  if (heading) visitHeading(context, node, Number(heading[1]));
  else if (PARAGRAPH_NODES.has(node.name)) visitProse(context, node);
  else if (LIST_NODES.has(node.name)) visitList(context, node, container);
  else if (node.name === "Blockquote") visitQuote(context, node, container);
  else if (node.name === "FencedCode") visitFencedCode(context, node);
  else if (node.name === "CodeBlock") visitIndentedCode(context, node);
  else if (node.name === "Table") visitTable(context, node);
  else if (node.name === "HorizontalRule") {
    const [line] = linesWithin(context, node);
    line.kind = "rule";
  } else if (RAW_NODES.has(node.name)) visitRaw(context, node);
}

function isInsideList(context: BuildContext, start: number, end: number) {
  const before = context.lines[start - 1];
  const after = context.lines[end + 1];
  return Boolean(before?.listDepth && after?.listDepth);
}

function classifyBlankRun(context: BuildContext, start: number, end: number) {
  const { lines } = context;
  const isAtStart = start === 0;
  const isAtEnd = end === lines.length - 1;
  const isTight = isInsideList(context, start, end);
  for (let index = start; index <= end; index++) {
    const line = lines[index];
    const isOpeningGap = index === start && !isAtStart;
    const isClosingGap = index === end && !isAtEnd;
    const holdsCursor =
      context.rawSpot !== null && context.rawSpot >= line.from && context.rawSpot <= line.to;
    line.contentStart = line.to;
    if (holdsCursor || (!isOpeningGap && !isClosingGap)) {
      line.kind = "empty";
      continue;
    }
    const isSecondOfTwo = isClosingGap && end - start === 1 && !isAtStart;
    line.isReachable = false;
    line.kind = isSecondOfTwo ? "collapsed" : "gap";
    line.classes.push(isSecondOfTwo ? "md-collapsed" : "md-gap");
    if (isTight) line.classes.push("md-gap-tight");
  }
}

function classifyBlankLines(context: BuildContext) {
  const { lines, source } = context;
  let runStart = -1;
  for (let index = 0; index <= lines.length; index++) {
    const line = lines[index];
    const isBlank =
      line !== undefined &&
      line.kind === "text" &&
      !line.marker &&
      BLANK_PATTERN.test(source.slice(line.from, line.to));
    if (isBlank && runStart < 0) runStart = index;
    if (isBlank || runStart < 0) continue;
    classifyBlankRun(context, runStart, index - 1);
    runStart = -1;
  }
}

function lineDecorations(context: BuildContext) {
  const { lines, joins } = context;
  const blocks: Range<Decoration>[] = [];
  const atoms: Range<Decoration>[] = [];
  const hide = (from: number, to: number, spec: Parameters<typeof Decoration.replace>[0] = {}) => {
    if (to <= from) return;
    const range = Decoration.replace(spec).range(from, to);
    blocks.push(range);
    atoms.push(range);
  };

  lines.forEach((line, index) => {
    if (line.kind === "underline") {
      hide(lines[index - 1].to, line.to);
      return;
    }
    if (line.isJoined) return;
    const classes = [...line.classes];
    const quoteIndents = line.quoteDepth;
    const listIndents = line.listDepth - (line.quoteDepth ? line.listsBeforeQuote : 0);
    if (line.kind === "text" && !line.quoteDepth && !line.listDepth) classes.push("md-prose");
    if (line.quoteDepth) classes.push("md-quote");
    if (line.quoteDepth > 1) classes.push("md-quote-nested");
    if (line.listDepth) classes.push("md-item");
    const styles = [
      line.quoteDepth && line.listsBeforeQuote ? `--md-outer-lists:${line.listsBeforeQuote}` : "",
      line.listDepth ? `--md-lists:${listIndents}` : "",
      line.quoteDepth ? `--md-quotes:${quoteIndents}` : "",
    ].filter(Boolean);
    if (classes.length || styles.length) {
      blocks.push(
        Decoration.line({
          class: classes.join(" "),
          attributes: styles.length ? { style: styles.join(";") } : undefined,
        }).range(line.from)
      );
    }
    if (line.marker) hide(line.from, line.contentStart, { widget: new ListMarkerWidget(line.marker, line.listDepth) });
    else if (line.contentStart > line.from) hide(line.from, line.contentStart);
  });
  joins.forEach((join) => hide(join.from, join.to, { widget: new JoinWidget() }));
  return { blocks, atoms };
}

function rowDecoration(className: string) {
  return Decoration.mark({ tagName: "tr", class: className, inclusive: true });
}

function tableDecorations(context: BuildContext) {
  const rows: Range<Decoration>[] = [];
  const cells: Range<Decoration>[] = [];
  const hidden: Range<Decoration>[] = [];
  const hide = (from: number, to: number) => {
    if (to > from) hidden.push(Decoration.replace({}).range(from, to));
  };

  for (const table of context.tables) {
    const width = table.header.cells.length;
    const addRow = (row: TableRow, index: number) => {
      const isHeader = index === HEADER_ROW;
      if (row.to > row.from) {
        rows.push(rowDecoration(index % 2 === 1 ? "md-row-even" : "md-row").range(row.from, row.to));
      }
      row.cells.forEach((cell, column) => {
        if (cell.to > cell.from) {
          cells.push(
            Decoration.mark({
              tagName: isHeader ? "th" : "td",
              inclusive: true,
              attributes: {
                "data-cell": `${table.from}:${index}:${column}`,
                style: ALIGN_STYLES[table.aligns[column] ?? "none"],
              },
            }).range(cell.from, cell.to)
          );
        }
        hide(cell.from, cell.contentFrom);
        hide(visibleCellEnd(context, cell), cell.to);
      });
      for (let column = row.cells.length; column < width; column++) {
        cells.push(
          Decoration.widget({ widget: new EmptyCellWidget(column), side: 1 }).range(row.to)
        );
      }
    };
    addRow(table.header, HEADER_ROW);
    table.body.forEach(addRow);
    const firstRow = table.body[0];
    hide(table.header.to, firstRow ? firstRow.from : table.delimiter.to);
    table.body.slice(1).forEach((row, index) => hide(table.body[index].to, row.from));
  }
  return { rows, cells, hidden };
}

function visibleCellEnd({ rawSpot }: { rawSpot: number | null }, cell: TableCell) {
  const isEmpty = cell.contentFrom === cell.contentTo;
  const end = isEmpty ? Math.max(cell.innerTo, cell.contentFrom) : cell.contentTo;
  const isTypingSpaces = rawSpot !== null && rawSpot > end && rawSpot <= cell.innerTo;
  return isTypingSpaces ? rawSpot : end;
}

function cursorOf(state: EditorState) {
  const { main } = state.selection;
  return main.empty ? main.head : null;
}

function buildStructure(state: EditorState, rawSpot: number | null): DocumentStructure {
  const { tree, frontMatterEnd } = state.field(parsedField);
  const { doc } = state;
  const lines: StructureLine[] = [];
  for (let number = 1; number <= doc.lines; number++) {
    const line = doc.line(number);
    lines.push({
      from: line.from,
      to: line.to,
      contentStart: line.from,
      kind: "text",
      isReachable: true,
      isJoined: false,
      listDepth: 0,
      quoteDepth: 0,
      listsBeforeQuote: 0,
      classes: [],
      marker: null,
    });
  }
  const context: BuildContext = {
    doc,
    source: doc.toString(),
    lines,
    tables: [],
    joins: [],
    rawSpot,
    frontMatterEnd,
  };
  if (frontMatterEnd > 0) visitRaw(context, { from: 0, to: frontMatterEnd });
  visitChildren(context, tree.topNode, ROOT);
  classifyBlankLines(context);
  const { blocks, atoms } = lineDecorations(context);
  const { rows, cells, hidden } = tableDecorations(context);
  return {
    lines,
    tables: context.tables,
    joins: context.joins,
    rawSpot,
    blocks: Decoration.set([...blocks, ...hidden], true),
    rows: Decoration.set(rows, true),
    cells: Decoration.set(cells, true),
    atoms: Decoration.set([...atoms, ...hidden], true),
  };
}

export const structureField = StateField.define<DocumentStructure>({
  create: (state) => buildStructure(state, null),
  update(structure, transaction) {
    const { state } = transaction;
    if (transaction.docChanged) return buildStructure(state, cursorOf(state));
    const isLeavingSpot =
      structure.rawSpot !== null &&
      transaction.selection !== undefined &&
      state.doc.lineAt(structure.rawSpot).number !==
        state.doc.lineAt(state.selection.main.head).number;
    return isLeavingSpot ? buildStructure(state, null) : structure;
  },
  provide: (field) => [
    EditorView.decorations.from(field, (structure) => structure.blocks),
    EditorView.decorations.from(field, (structure) => structure.cells),
    EditorView.decorations.from(field, (structure) => structure.rows),
    EditorView.atomicRanges.of((view) => view.state.field(field).atoms),
  ],
});
