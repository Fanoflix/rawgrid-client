import type { TextRange } from "@/tools/md-builder/lib/text-edit";
import { visibleText } from "@/tools/md-builder/lib/visible-text";

export interface FindMatch extends TextRange {
  isInSyntax: boolean;
}

const SPECIAL_CHARACTERS = /[.*+?^${}()|[\]\\]/g;

function occurrences(text: string, query: string): TextRange[] {
  const pattern = new RegExp(query.replace(SPECIAL_CHARACTERS, "\\$&"), "gi");
  return [...text.matchAll(pattern)].map((match) => ({
    start: match.index,
    end: match.index + match[0].length,
  }));
}

let lastSearched = { source: "", visible: visibleText("") };

function searchableText(source: string) {
  if (lastSearched.source !== source) lastSearched = { source, visible: visibleText(source) };
  return lastSearched.visible;
}

function visibleMatches(source: string, query: string): TextRange[] {
  const { text, positions } = searchableText(source);
  return occurrences(text, query).map((match) => ({
    start: positions[match.start],
    end: positions[match.end - 1] + 1,
  }));
}

export function findMatches(source: string, query: string): FindMatch[] {
  if (!query) return [];
  const visible = visibleMatches(source, query);
  const inSyntax = occurrences(source, query).filter((match) =>
    visible.every((shown) => match.end <= shown.start || match.start >= shown.end)
  );
  return [
    ...visible.map((match) => ({ ...match, isInSyntax: false })),
    ...inSyntax.map((match) => ({ ...match, isInSyntax: true })),
  ].sort((first, second) => first.start - second.start);
}

export function matchFrom(matches: TextRange[], position: number) {
  const index = matches.findIndex((match) => match.end > position);
  return index < 0 ? 0 : index;
}

export function stepMatch(current: number, count: number, direction: 1 | -1) {
  return count ? (current + direction + count) % count : 0;
}
