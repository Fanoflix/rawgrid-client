import { GFM, parser } from "@lezer/markdown";

export const markdownParser = parser.configure(GFM);

const FRONT_MATTER_PATTERN = /^---[ \t]*\n[\s\S]*?\n---[ \t]*(?=\n|$)/;

export function frontMatterEnd(source: string) {
  return FRONT_MATTER_PATTERN.exec(source)?.[0].length ?? 0;
}
