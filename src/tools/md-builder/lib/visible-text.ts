import type { SyntaxNode, SyntaxNodeRef } from "@lezer/common";

import {
  frontMatterEnd,
  markdownParser,
} from "@/tools/md-builder/lib/markdown-parser";

const HIDDEN_NODES = new Set([
  "HeaderMark",
  "EmphasisMark",
  "StrikethroughMark",
  "CodeMark",
  "LinkMark",
  "LinkTitle",
  "QuoteMark",
  "ListMark",
  "TaskMarker",
  "TableDelimiter",
]);
const TARGET_OWNERS = new Set(["Link", "Image"]);

export interface VisibleText {
  text: string;
  positions: number[];
}

export function hiddenRange(node: SyntaxNodeRef) {
  if (HIDDEN_NODES.has(node.name)) return { from: node.from, to: node.to };
  if (node.name === "Escape") return { from: node.from, to: node.from + 1 };
  const isLinkTarget = node.name === "URL" && TARGET_OWNERS.has(node.node.parent?.name ?? "");
  return isLinkTarget ? { from: node.from, to: node.to } : null;
}

function isSoftBreak(node: SyntaxNode | null) {
  let owner = node;
  while (owner && owner.name !== "Paragraph" && owner.name !== "Task") owner = owner.parent;
  return owner !== null;
}

export function visibleText(source: string): VisibleText {
  const tree = markdownParser.parse(source);
  const contentStart = frontMatterEnd(source);
  const hidden: { from: number; to: number }[] = [];
  tree.iterate({
    enter(node) {
      if (node.name !== "Document" && node.from < contentStart) return false;
      const range = hiddenRange(node);
      if (range) hidden.push(range);
    },
  });

  let text = "";
  const positions: number[] = [];
  const copy = (from: number, to: number) => {
    for (let at = from; at < to; at++) {
      const isBreak = source[at] === "\n";
      const isJoiningLine = isBreak && isSoftBreak(tree.resolveInner(at));
      const isIndent = /[ \t]/.test(source[at]) && /[ \n]$/.test(text) && positions.length > 0;
      if (isJoiningLine && text.endsWith(" ")) continue;
      if (isIndent) continue;
      text += isJoiningLine ? " " : source[at];
      positions.push(at);
    }
  };
  let copiedUpTo = contentStart;
  for (const { from, to } of hidden) {
    if (from > copiedUpTo) copy(copiedUpTo, from);
    copiedUpTo = Math.max(copiedUpTo, to);
  }
  copy(copiedUpTo, source.length);
  return { text, positions };
}
