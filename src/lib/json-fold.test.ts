import { describe, expect, it } from "vitest";
import { parser } from "@lezer/json";

import {
  containerAt,
  foldedPaths,
  multilineContainers,
  summarizeContainer,
  summaryLabel,
  type JsonDocument,
} from "@/lib/json-fold";

const SAMPLE = JSON.stringify(
  {
    name: "rawgrid",
    tools: [{ id: "base64", tags: ["text"] }, { id: "json", tags: [] }],
    nested: { ok: true, deeper: { count: 2 } },
    flat: {},
  },
  null,
  2
);

function documentOf(text: string): JsonDocument {
  return {
    readText: (from, to) => text.slice(from, to),
    lineAt: (position) => text.slice(0, position).split("\n").length,
  };
}

function containersOf(text: string) {
  return multilineContainers(parser.parse(text), documentOf(text));
}

describe("multilineContainers", () => {
  it("lists every multi-line object and array in document order with its path and depth", () => {
    expect(containersOf(SAMPLE).map(({ path, depth }) => [path, depth])).toEqual([
      ["$", 0],
      ['$."tools"', 1],
      ['$."tools"[0]', 2],
      ['$."tools"[0]."tags"', 3],
      ['$."tools"[1]', 2],
      ['$."nested"', 1],
      ['$."nested"."deeper"', 2],
    ]);
  });

  it("covers the text between the brackets", () => {
    const nested = containersOf(SAMPLE).find((container) => container.path === '$."nested"');
    expect(nested).toBeDefined();
    const inside = SAMPLE.slice(nested!.from, nested!.to);
    expect(inside.trimStart().startsWith('"ok": true')).toBe(true);
    expect(SAMPLE[nested!.from - 1]).toBe("{");
    expect(SAMPLE[nested!.to]).toBe("}");
  });

  it("skips single-line containers", () => {
    expect(containersOf('{"a":[1,2],"b":{"c":1}}')).toEqual([]);
  });

  it("keeps paths stable when the keys are sorted", () => {
    const sorted = JSON.stringify(
      { nested: { deeper: { count: 2 }, ok: true }, tools: [{ id: "base64" }] },
      null,
      4
    );
    const paths = containersOf(sorted).map((container) => container.path);
    expect(paths).toContain('$."nested"."deeper"');
    expect(paths).toContain('$."tools"[0]');
  });

  it("still finds the parsed containers of broken json", () => {
    const broken = '{\n  "a": {\n    "b": 1\n  },\n  "c": [\n    1,\n';
    expect(containersOf(broken).map((container) => container.path)).toContain('$."a"');
  });
});

describe("foldedPaths", () => {
  it("names the container each fold starts in and ignores unknown ranges", () => {
    const containers = containersOf(SAMPLE);
    const nested = containers.find((container) => container.path === '$."nested"')!;
    const tags = containers.find((container) => container.path === '$."tools"[0]."tags"')!;
    expect(
      foldedPaths(containers, [nested, tags, { from: 5, to: 6 }])
    ).toEqual(new Set(['$."nested"', '$."tools"[0]."tags"']));
  });
});

describe("container summaries", () => {
  it("counts keys and items of the folded container", () => {
    const tree = parser.parse(SAMPLE);
    const containers = containersOf(SAMPLE);
    const labelAt = (path: string) => {
      const container = containers.find((candidate) => candidate.path === path)!;
      const node = containerAt(tree, container.from);
      return node ? summaryLabel(summarizeContainer(node)) : null;
    };
    expect(labelAt("$")).toBe("4 keys");
    expect(labelAt('$."tools"')).toBe("2 items");
    expect(labelAt('$."tools"[0]."tags"')).toBe("1 item");
    expect(labelAt('$."nested"."deeper"')).toBe("1 key");
  });

  it("finds no container for a position that isn't right after an opening bracket", () => {
    expect(containerAt(parser.parse(SAMPLE), 5)).toBeNull();
  });
});
