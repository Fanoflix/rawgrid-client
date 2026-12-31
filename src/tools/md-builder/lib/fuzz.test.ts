import { describe, expect, it } from "vitest";

import { rankCommands } from "@/lib/command-search";
import {
  exportCriticMarkup,
  parseCriticMarkup,
  type CommentRange,
} from "@/tools/md-builder/lib/critic-markup";
import { findMatches } from "@/tools/md-builder/lib/find-text";
import { renderMarkdown } from "@/tools/md-builder/lib/render-markdown";
import { visibleText } from "@/tools/md-builder/lib/visible-text";

function makeRandom(seed: number) {
  let state = seed >>> 0;
  return function next() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

const MARKDOWN_PIECES = [
  "# ",
  "## ",
  "- ",
  "- [x] ",
  "> ",
  "```\n",
  "```",
  "**",
  "*",
  "_",
  "`",
  "[",
  "](https://x.y)",
  "![",
  "|",
  "| - |",
  "\n",
  "\n\n",
  " ",
  "\\*",
  "{",
  "}",
  "<",
  ">",
  "&",
  "word",
  "another",
  "émoji 🙂",
  "https://example.com/path",
  "1. ",
  "---",
];

const ITERATIONS = 300;

function randomMarkdown(random: () => number, maxPieces = 40) {
  const count = 1 + Math.floor(random() * maxPieces);
  let text = "";
  for (let index = 0; index < count; index++) {
    text += MARKDOWN_PIECES[Math.floor(random() * MARKDOWN_PIECES.length)];
  }
  return text;
}

function randomComments(random: () => number, source: string) {
  const comments: CommentRange[] = [];
  const count = Math.floor(random() * 4);
  let cursor = 0;
  for (let index = 0; index < count && cursor < source.length; index++) {
    const isPoint = random() < 0.3;
    const earliest = isPoint && comments.length > 0 ? cursor + 1 : cursor;
    if (earliest > source.length) break;
    const start =
      earliest + Math.floor(random() * (source.length - earliest + 1));
    const end = Math.min(
      source.length,
      isPoint ? start : start + 1 + Math.floor(random() * 11)
    );
    const noteCount = 1 + Math.floor(random() * 3);
    const notes = Array.from(
      { length: noteCount },
      (_, note) => `${random() < 0.5 ? "agent: " : ""}note ${index}.${note}`
    );
    comments.push({ start, end, notes });
    cursor = end;
  }
  return comments;
}

function containsMarkup(text: string) {
  return /\{==|==\}|\{>>|<<\}/.test(text);
}

describe("fuzz: critic markup round trip", () => {
  it("re-parses what it exports for random documents and comments", () => {
    const random = makeRandom(42);
    for (let iteration = 0; iteration < ITERATIONS; iteration++) {
      const source = randomMarkdown(random);
      if (containsMarkup(source)) continue;
      const comments = randomComments(random, source).filter(
        (comment) => !containsMarkup(source.slice(comment.start, comment.end))
      );
      const exported = exportCriticMarkup(source, comments);
      const parsed = parseCriticMarkup(exported);
      expect(parsed.source).toBe(source.replace(/\r\n/g, "\n"));
      expect(parsed.comments.map((comment) => comment.notes)).toEqual(
        comments.map((comment) => comment.notes)
      );
      expect(exportCriticMarkup(parsed.source, parsed.comments)).toBe(exported);
    }
  });
});

describe("fuzz: markdown renderer", () => {
  it("never throws and never lets HTML through", () => {
    const random = makeRandom(7);
    for (let iteration = 0; iteration < ITERATIONS; iteration++) {
      const html = renderMarkdown(randomMarkdown(random, 60));
      expect(html).not.toMatch(/<(?!\/?(?:h[1-6]|p|ul|ol|li|blockquote|hr|br|pre|code|table|thead|tbody|tr|th|td|strong|em|del|a|span|input)\b)/);
    }
  });
});

describe("fuzz: visible text and find", () => {
  it("points every match back at the text it found", () => {
    const random = makeRandom(11);
    for (let iteration = 0; iteration < ITERATIONS; iteration++) {
      const source = randomMarkdown(random, 60);
      const { text, positions } = visibleText(source);
      expect(positions).toHaveLength(text.length);
      positions.forEach((position, index) => {
        const isJoinedLine = source[position] === "\n" && text[index] === " ";
        expect(isJoinedLine || source[position] === text[index]).toBe(true);
      });
      const matches = findMatches(source, "a");
      matches.forEach((match, index) => {
        expect(source.slice(match.start, match.end).toLowerCase()).toBe("a");
        if (index > 0) expect(match.start).toBeGreaterThanOrEqual(matches[index - 1].end);
      });
    }
  });
});

describe("fuzz: command search", () => {
  it("never throws and keeps results a subset of the input", () => {
    const random = makeRandom(99);
    const commands = [
      { label: "play", group: "timer" },
      { label: "Paste Markdown", group: "MD Builder" },
      { label: "prettify json", group: "json prettify" },
      { label: "dark mode", group: "theme" },
    ];
    const alphabet = "abcdefghijklmnopqrstuvwxyz   ()[]{}*+?.^$|\\";
    for (let iteration = 0; iteration < ITERATIONS; iteration++) {
      const length = Math.floor(random() * 12);
      let query = "";
      for (let index = 0; index < length; index++) {
        query += alphabet[Math.floor(random() * alphabet.length)];
      }
      const ranked = rankCommands(commands, query);
      expect(ranked.every((command) => commands.includes(command))).toBe(true);
      expect(new Set(ranked).size).toBe(ranked.length);
    }
  });
});
