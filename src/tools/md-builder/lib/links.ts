const UNSAFE_URL_PATTERN = /^(javascript|vbscript|data):/i;
const LAST_CONTROL_CHAR_CODE = 0x20;
const IMAGE_PATTERN = /!\[[^\]\n]*\]\(([^()\n]*(?:\([^()\n]*\)[^()\n]*)*)\)/g;

export function isSafeUrl(url: string) {
  const visible = [...url]
    .filter((character) => character.charCodeAt(0) > LAST_CONTROL_CHAR_CODE)
    .join("");
  return !UNSAFE_URL_PATTERN.test(visible);
}

export function imageSourceOf(destination: string) {
  const trimmed = destination.trim();
  if (trimmed.startsWith("<")) {
    const close = trimmed.indexOf(">");
    return close > 0 ? trimmed.slice(1, close) : trimmed.slice(1);
  }
  return trimmed.replace(/\s+["'(].*$/, "");
}

export function imageSources(source: string) {
  return [...new Set([...source.matchAll(IMAGE_PATTERN)].map((match) => imageSourceOf(match[1])))].filter(Boolean);
}
