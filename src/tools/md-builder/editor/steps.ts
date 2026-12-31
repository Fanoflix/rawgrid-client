import type {
  ChangeSet,
  EditorState,
  Transaction,
  TransactionSpec,
} from "@codemirror/state";
import { Annotation } from "@codemirror/state";

export type Step = (state: EditorState) => TransactionSpec | null;

export const externalSync = Annotation.define<boolean>();
export const structuralEdit = Annotation.define<boolean>();

export function runSteps(
  state: EditorState,
  steps: Step[],
  userEvent: string
): Transaction | null {
  let current = state;
  let changes: ChangeSet | null = null;
  const effects: TransactionSpec["effects"][] = [];
  for (const step of steps) {
    const spec = step(current);
    if (!spec) continue;
    const transaction = current.update({ ...spec, filter: false });
    changes = changes ? changes.compose(transaction.changes) : transaction.changes;
    effects.push(transaction.effects);
    current = transaction.state;
  }
  if (!changes) return null;
  return state.update({
    changes,
    selection: current.selection,
    effects: effects.flat().flatMap((effect) => effect ?? []),
    scrollIntoView: true,
    userEvent,
    annotations: structuralEdit.of(true),
  });
}
