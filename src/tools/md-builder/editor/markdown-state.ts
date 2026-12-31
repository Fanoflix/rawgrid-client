import type { SyntaxNode, Tree } from "@lezer/common";
import { TreeFragment } from "@lezer/common";
import type { EditorState, Transaction } from "@codemirror/state";
import { StateField } from "@codemirror/state";

import {
  frontMatterEnd,
  markdownParser,
} from "@/tools/md-builder/lib/markdown-parser";

export interface ParsedMarkdown {
  tree: Tree;
  fragments: readonly TreeFragment[];
  frontMatterEnd: number;
}

function parseMarkdown(
  source: string,
  fragments: readonly TreeFragment[]
): ParsedMarkdown {
  const tree = markdownParser.parse(source, fragments);
  return {
    tree,
    fragments: TreeFragment.addTree(tree, fragments),
    frontMatterEnd: frontMatterEnd(source),
  };
}

function reusableFragments(parsed: ParsedMarkdown, transaction: Transaction) {
  const changed: { fromA: number; toA: number; fromB: number; toB: number }[] = [];
  transaction.changes.iterChangedRanges((fromA, toA, fromB, toB) =>
    changed.push({ fromA, toA, fromB, toB })
  );
  return TreeFragment.applyChanges(parsed.fragments, changed);
}

export const parsedField = StateField.define<ParsedMarkdown>({
  create: (state) => parseMarkdown(state.doc.toString(), []),
  update: (parsed, transaction) =>
    transaction.docChanged
      ? parseMarkdown(
          transaction.newDoc.toString(),
          reusableFragments(parsed, transaction)
        )
      : parsed,
});

export function enclosingNode(
  state: EditorState,
  position: number,
  names: ReadonlySet<string>
): SyntaxNode | null {
  const { tree } = state.field(parsedField);
  for (const side of [-1, 1] as const) {
    let node: SyntaxNode | null = tree.resolveInner(position, side);
    while (node) {
      if (names.has(node.name)) return node;
      node = node.parent;
    }
  }
  return null;
}
