const OPENING =
  "The user commented on the document connected to this chat in Rawgrid's MD Builder. Nothing failed: this message only wakes you up.";
const CLOSING = "Then end your turn. You are woken again when the user comments next.";

export function wakePromptFor(sinceSeq: number | null) {
  const read =
    sinceSeq === null
      ? "Call the rawgrid tool get_document and follow the guide in its answer."
      : `Call the rawgrid tool wait_for_activity with sinceSeq ${sinceSeq} to read the new comments, and answer them by the guide you got from get_document. If you no longer have that guide or the document, call get_document instead.`;
  return `${OPENING} ${read} ${CLOSING}`;
}
