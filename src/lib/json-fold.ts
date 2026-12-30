import type { SyntaxNode, Tree } from "@lezer/common";

import { JSON_EDITOR_COPY } from "@/copy/json-editor";

export interface JsonFoldRange {
  from: number;
  to: number;
}

export interface JsonContainer extends JsonFoldRange {
  path: string;
  depth: number;
}

export interface JsonContainerSummary {
  kind: "object" | "array";
  count: number;
}

export interface JsonDocument {
  readText: (from: number, to: number) => string;
  lineAt: (position: number) => number;
}

interface PendingContainer {
  node: SyntaxNode;
  path: string;
  depth: number;
}

const ROOT_PATH = "$";

const VALUE_NODES = new Set(["Object", "Array", "String", "Number", "True", "False", "Null"]);

function isContainer(node: SyntaxNode) {
  return node.name === "Object" || node.name === "Array";
}

function childNodes(node: SyntaxNode) {
  const children: SyntaxNode[] = [];
  for (let child = node.firstChild; child; child = child.nextSibling) children.push(child);
  return children;
}

function propertyValue(property: SyntaxNode) {
  const value = property.lastChild;
  return value && VALUE_NODES.has(value.name) ? value : null;
}

function nestedContainers(
  { node, path, depth }: PendingContainer,
  readText: JsonDocument["readText"]
): PendingContainer[] {
  if (node.name === "Array") {
    return childNodes(node)
      .filter((child) => VALUE_NODES.has(child.name))
      .map((child, index) => ({ node: child, path: `${path}[${index}]`, depth: depth + 1 }))
      .filter((entry) => isContainer(entry.node));
  }
  return node.getChildren("Property").flatMap((property) => {
    const key = property.getChild("PropertyName");
    const value = propertyValue(property);
    if (!key || !value || !isContainer(value)) return [];
    return [{ node: value, path: `${path}.${readText(key.from, key.to)}`, depth: depth + 1 }];
  });
}

export function foldRangeOf(container: SyntaxNode): JsonFoldRange | null {
  const open = container.firstChild;
  const close = container.lastChild;
  if (!open || !close || open.to >= close.from) return null;
  return { from: open.to, to: close.type.isError ? container.to : close.from };
}

export function multilineContainers(tree: Tree, document: JsonDocument): JsonContainer[] {
  const containers: JsonContainer[] = [];
  const pending: PendingContainer[] = childNodes(tree.topNode)
    .filter(isContainer)
    .reverse()
    .map((node) => ({ node, path: ROOT_PATH, depth: 0 }));
  for (let entry = pending.pop(); entry; entry = pending.pop()) {
    const range = foldRangeOf(entry.node);
    if (range && document.lineAt(range.from) !== document.lineAt(range.to)) {
      containers.push({ ...range, path: entry.path, depth: entry.depth });
    }
    pending.push(...nestedContainers(entry, document.readText).reverse());
  }
  return containers;
}

export function foldedPaths(containers: readonly JsonContainer[], folds: readonly JsonFoldRange[]) {
  const pathByStart = new Map(containers.map((container) => [container.from, container.path]));
  const paths = new Set<string>();
  for (const fold of folds) {
    const path = pathByStart.get(fold.from);
    if (path !== undefined) paths.add(path);
  }
  return paths;
}

export function containerAt(tree: Tree, foldFrom: number): SyntaxNode | null {
  for (let node: SyntaxNode | null = tree.resolveInner(foldFrom, -1); node; node = node.parent) {
    if (isContainer(node)) return foldRangeOf(node)?.from === foldFrom ? node : null;
  }
  return null;
}

export function summarizeContainer(container: SyntaxNode): JsonContainerSummary {
  if (container.name === "Object") {
    return { kind: "object", count: container.getChildren("Property").length };
  }
  return {
    kind: "array",
    count: childNodes(container).filter((child) => VALUE_NODES.has(child.name)).length,
  };
}

export function summaryLabel({ kind, count }: JsonContainerSummary) {
  return kind === "object" ? JSON_EDITOR_COPY.keyCount(count) : JSON_EDITOR_COPY.itemCount(count);
}
