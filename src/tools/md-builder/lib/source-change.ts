export interface SourceChange {
  from: number;
  to: number;
  insertLength: number;
}

const BLANK_LINE_PATTERN = /\n[ \t]*\n/;

export function mapPosition(position: number, change: SourceChange) {
  if (position <= change.from) return position;
  if (position >= change.to) return position + change.insertLength - (change.to - change.from);
  return null;
}

export function touchesChange(start: number, end: number, change: SourceChange) {
  if (start === end) return start > change.from && start < change.to;
  return start < change.to && end > change.from;
}

export function firstBlockRange(text: string) {
  const start = text.length - text.trimStart().length;
  const rest = text.slice(start);
  const blankLine = BLANK_LINE_PATTERN.exec(rest);
  const block = blankLine ? rest.slice(0, blankLine.index) : rest;
  return { start, end: start + block.trimEnd().length };
}

export function spansBlocks(text: string) {
  return BLANK_LINE_PATTERN.test(text);
}
