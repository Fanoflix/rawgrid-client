import { describe, expect, it } from "vitest";

import { renderMarkdown } from "@/tools/md-builder/lib/render-markdown";

describe("renderMarkdown", () => {
  it("renders headings, paragraphs and inline marks", () => {
    expect(renderMarkdown("# Title\n\nSome **bold**, *em*, ~~old~~ and `a < b`.")).toBe(
      "<h1>Title</h1><p>Some <strong>bold</strong>, <em>em</em>, <del>old</del> and <code>a &lt; b</code>.</p>"
    );
  });

  it("keeps line breaks inside a paragraph", () => {
    expect(renderMarkdown("one\n  two")).toBe("<p>one\ntwo</p>");
  });

  it("renders nested lists and tasks", () => {
    expect(renderMarkdown("3. first\n   - inner\n4. second")).toBe(
      '<ol start="3"><li><p>first</p><ul><li><p>inner</p></li></ul></li><li><p>second</p></li></ol>'
    );
    expect(renderMarkdown("- [x] done\n- [ ] open")).toBe(
      '<ul><li class="md-task"><input type="checkbox" disabled checked><p>done</p></li><li class="md-task"><input type="checkbox" disabled><p>open</p></li></ul>'
    );
  });

  it("renders quotes, rules and code", () => {
    expect(renderMarkdown("> said **so**\n\n---\n\n```ts\nif (a < b) {\n  go();\n}\n```")).toBe(
      "<blockquote><p>said <strong>so</strong></p></blockquote><hr><pre><code>if (a &lt; b) {\n  go();\n}\n</code></pre>"
    );
  });

  it("renders tables with alignment, empty cells and short rows", () => {
    expect(renderMarkdown("| a | b | c |\n| --- | ---: | :-: |\n| 1 |  | 3 |\n| 4 |")).toBe(
      "<table><thead><tr><th>a</th>" +
        '<th style="text-align:right">b</th><th style="text-align:center">c</th></tr></thead>' +
        '<tbody><tr><td>1</td><td style="text-align:right"></td><td style="text-align:center">3</td></tr>' +
        '<tr><td>4</td><td style="text-align:right"></td><td style="text-align:center"></td></tr></tbody></table>'
    );
  });

  it("shows HTML and escaped symbols as text", () => {
    expect(renderMarkdown("<script>alert(1)</script>")).toBe(
      "<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>"
    );
    expect(renderMarkdown("a \\* b")).toBe("<p>a * b</p>");
  });

  it("links web addresses and leaves unsafe ones as plain text", () => {
    expect(renderMarkdown("[docs](https://example.com)")).toContain('<a href="https://example.com"');
    expect(renderMarkdown("see https://example.com/a?b=1&c=2")).toContain(
      'href="https://example.com/a?b=1&amp;c=2"'
    );
    for (const url of ["javascript:alert(1)", "JaVaScRiPt:alert(1)", "vbscript:x", "data:text/html,x"]) {
      expect(renderMarkdown(`[click](${url})`)).not.toContain("<a ");
    }
  });

  it("keeps brackets that are not links", () => {
    expect(renderMarkdown("an [aside] here")).toBe("<p>an [aside] here</p>");
  });

  it("labels images by their description", () => {
    expect(renderMarkdown('![a "meme"](images/meme.png)')).toBe(
      '<p><span class="md-img">a &quot;meme&quot;</span></p>'
    );
  });
});
