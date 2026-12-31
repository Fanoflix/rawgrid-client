import type { SyntaxNodeRef } from "@lezer/common";

import {
  frontMatterEnd,
  markdownParser,
} from "@/tools/md-builder/lib/markdown-parser";
import { hiddenRange } from "@/tools/md-builder/lib/visible-text";

export interface OutlineEntry {
  start: number;
  level: number;
  depth: number;
  title: string;
}

export interface OutlineMatch extends OutlineEntry {
  isMatch: boolean;
}

const HEADING_PATTERN = /^(?:ATX|Setext)Heading(\d)$/;
function headingTitle(source: string, heading: SyntaxNodeRef) {
  let title = "";
  let copiedUpTo = heading.from;
  const skip = (from: number, to: number) => {
    title += source.slice(copiedUpTo, from);
    copiedUpTo = Math.max(copiedUpTo, to);
  };
  heading.node.cursor().iterate((node) => {
    const hidden = hiddenRange(node);
    if (hidden) skip(hidden.from, hidden.to);
  });
  title += source.slice(copiedUpTo, heading.to);
  return title.replace(/\s+/g, " ").trim();
}

export function documentOutline(source: string): OutlineEntry[] {
  const contentStart = frontMatterEnd(source);
  const parentLevels: number[] = [];
  const entries: OutlineEntry[] = [];
  markdownParser.parse(source).iterate({
    enter(node) {
      const match = HEADING_PATTERN.exec(node.name);
      if (!match || node.from < contentStart) return;
      const level = Number(match[1]);
      const title = headingTitle(source, node);
      if (!title) return false;
      while (parentLevels.length && parentLevels[parentLevels.length - 1] >= level) {
        parentLevels.pop();
      }
      entries.push({ start: node.from, level, depth: parentLevels.length, title });
      parentLevels.push(level);
      return false;
    },
  });
  return entries;
}

export function filterOutline(entries: OutlineEntry[], query: string): OutlineMatch[] {
  const wanted = query.trim().toLowerCase();
  if (!wanted) return entries.map((entry) => ({ ...entry, isMatch: true }));
  const kept: OutlineMatch[] = [];
  let shallowestKept = 0;
  for (const entry of [...entries].reverse()) {
    const isMatch = entry.title.toLowerCase().includes(wanted);
    const isParentOfMatch = entry.depth < shallowestKept;
    if (!isMatch && !isParentOfMatch) continue;
    kept.unshift({ ...entry, isMatch });
    shallowestKept = entry.depth;
  }
  return kept;
}
