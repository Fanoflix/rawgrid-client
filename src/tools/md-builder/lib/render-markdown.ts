import type { SyntaxNode } from "@lezer/common";

import { MD_BUILDER_COPY } from "@/copy/md-builder";
import { imageSourceOf, isSafeUrl } from "@/tools/md-builder/lib/links";
import { markdownParser } from "@/tools/md-builder/lib/markdown-parser";
import { hiddenRange } from "@/tools/md-builder/lib/visible-text";

const BLOCK_TAGS: Record<string, string | undefined> = {
  ATXHeading1: "h1",
  ATXHeading2: "h2",
  ATXHeading3: "h3",
  ATXHeading4: "h4",
  ATXHeading5: "h5",
  ATXHeading6: "h6",
  SetextHeading1: "h1",
  SetextHeading2: "h2",
  Paragraph: "p",
};

const CONTAINER_TAGS: Record<string, string | undefined> = {
  Blockquote: "blockquote",
  BulletList: "ul",
};

const INLINE_TAGS: Record<string, string | undefined> = {
  StrongEmphasis: "strong",
  Emphasis: "em",
  Strikethrough: "del",
  InlineCode: "code",
};

const EMAIL_PATTERN = /^[^\s/:]+@[^\s/:]+$/;
const SCHEMELESS_PATTERN = /^www\./i;

function escapeHtml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function childrenOf(node: SyntaxNode) {
  const children: SyntaxNode[] = [];
  for (let child = node.firstChild; child; child = child.nextSibling) children.push(child);
  return children;
}

function hrefOf(url: string) {
  if (EMAIL_PATTERN.test(url)) return `mailto:${url}`;
  return SCHEMELESS_PATTERN.test(url) ? `https://${url}` : url;
}

function linkHtml(url: string, label: string) {
  if (!isSafeUrl(url)) return label;
  return `<a href="${escapeHtml(hrefOf(url))}" target="_blank" rel="noopener noreferrer">${label}</a>`;
}

function renderText(source: string, node: SyntaxNode) {
  let html = "";
  let position = node.from;
  for (const child of childrenOf(node)) {
    html += escapeHtml(source.slice(position, child.from)) + renderInline(source, child);
    position = child.to;
  }
  html += escapeHtml(source.slice(position, node.to));
  return html.replace(/\n[ \t]+/g, "\n").trim();
}

function renderImage(source: string, node: SyntaxNode) {
  const [, labelEnd] = node.getChildren("LinkMark");
  const label = labelEnd ? source.slice(node.from + 2, labelEnd.from) : "";
  return `<span class="md-img">${escapeHtml(label || MD_BUILDER_COPY.imageFallback)}</span>`;
}

function renderInline(source: string, node: SyntaxNode): string {
  const text = source.slice(node.from, node.to);
  const tag = INLINE_TAGS[node.name];
  if (tag) return `<${tag}>${renderText(source, node)}</${tag}>`;
  if (node.name === "HardBreak") return "<br>";
  if (node.name === "Image") return renderImage(source, node);
  if (node.name === "URL" && node.parent?.name !== "Link") return linkHtml(text, escapeHtml(text));
  if (node.name === "Link") {
    const target = node.getChild("URL");
    if (!target) return escapeHtml(text);
    return linkHtml(imageSourceOf(source.slice(target.from, target.to)), renderText(source, node));
  }
  const hidden = hiddenRange(node);
  if (hidden) return escapeHtml(source.slice(hidden.to, node.to));
  return renderText(source, node);
}

function renderItem(source: string, item: SyntaxNode) {
  const marker = item.getChild("Task")?.getChild("TaskMarker");
  const body = childrenOf(item)
    .map((child) => renderBlock(source, child))
    .join("");
  if (!marker) return `<li>${body}</li>`;
  const isDone = source.slice(marker.from, marker.to) !== "[ ]";
  return `<li class="md-task"><input type="checkbox" disabled${isDone ? " checked" : ""}>${body}</li>`;
}

function renderOrderedList(source: string, list: SyntaxNode) {
  const start = parseInt(source.slice(list.from), 10);
  const startAttribute = start === 1 ? "" : ` start="${start}"`;
  return `<ol${startAttribute}>${renderBlocks(source, list)}</ol>`;
}

function renderCode(source: string, node: SyntaxNode) {
  const code = node
    .getChildren("CodeText")
    .map((text) => source.slice(text.from, text.to))
    .join("");
  return `<pre><code>${escapeHtml(code)}\n</code></pre>`;
}

function columnAligns(source: string, table: SyntaxNode) {
  const delimiter = table.getChild("TableDelimiter");
  if (!delimiter) return [];
  const cells = source.slice(delimiter.from, delimiter.to).split("|").map((cell) => cell.trim());
  return cells.filter(Boolean).map((cell) => {
    if (cell.startsWith(":") && cell.endsWith(":")) return "center";
    return cell.endsWith(":") ? "right" : "left";
  });
}

function rowCells(source: string, row: SyntaxNode) {
  const cells: string[] = [];
  let hasOpenCell = false;
  const openCell = () => {
    cells.push("");
    hasOpenCell = true;
  };
  for (const child of childrenOf(row)) {
    if (child.name === "TableCell") {
      if (!hasOpenCell) openCell();
      cells[cells.length - 1] = renderText(source, child);
      continue;
    }
    const isLast = child.nextSibling === null;
    hasOpenCell = false;
    if (!isLast) openCell();
  }
  return cells;
}

function renderTable(source: string, table: SyntaxNode) {
  const aligns = columnAligns(source, table);
  const renderRow = (row: SyntaxNode, tag: "th" | "td") => {
    const cells = rowCells(source, row);
    const filled = aligns.map((align, column) => {
      const style = align === "left" ? "" : ` style="text-align:${align}"`;
      return `<${tag}${style}>${cells[column] ?? ""}</${tag}>`;
    });
    return `<tr>${filled.join("")}</tr>`;
  };
  const header = table.getChildren("TableHeader").map((row) => renderRow(row, "th"));
  const body = table.getChildren("TableRow").map((row) => renderRow(row, "td"));
  return `<table><thead>${header.join("")}</thead><tbody>${body.join("")}</tbody></table>`;
}

function renderBlocks(source: string, parent: SyntaxNode) {
  return childrenOf(parent)
    .map((child) => renderBlock(source, child))
    .join("");
}

function renderBlock(source: string, node: SyntaxNode): string {
  const blockTag = BLOCK_TAGS[node.name];
  if (blockTag) return `<${blockTag}>${renderText(source, node)}</${blockTag}>`;
  const containerTag = CONTAINER_TAGS[node.name];
  if (containerTag) return `<${containerTag}>${renderBlocks(source, node)}</${containerTag}>`;
  switch (node.name) {
    case "ListItem":
      return renderItem(source, node);
    case "OrderedList":
      return renderOrderedList(source, node);
    case "Task":
      return `<p>${renderText(source, node)}</p>`;
    case "Table":
      return renderTable(source, node);
    case "FencedCode":
    case "CodeBlock":
      return renderCode(source, node);
    case "HorizontalRule":
      return "<hr>";
  }
  return hiddenRange(node) ? "" : `<p>${escapeHtml(source.slice(node.from, node.to))}</p>`;
}

export function renderMarkdown(source: string): string {
  return renderBlocks(source, markdownParser.parse(source).topNode);
}
