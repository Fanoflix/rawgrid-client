export const MD_BUILDER_AGENT_COPY = {
  allowRules: "mcp__plugin_rawgrid_rawgrid\nmcp__rawgrid",
  prompt:
    "Review the document open in Rawgrid's MD Builder. Call the rawgrid tool get_document and follow the guide in its answer.",
  guide: [
    "These are the user's rules for answering comments in MD Builder. In them, I and me mean the user.",
    "1. Notes from you have author agent; all others are mine. Answer every thread whose last note is mine. Skip threads whose last note is yours.",
    "2. Before you start on a thread, call set_status with its threadId and a few words about what you're doing.",
    "3. If I asked for a change or agreed to your suggestion, apply it with apply_change (or edit_text for text outside the quote), then reply saying what you changed. Otherwise answer with reply.",
    "4. You can't resolve threads. I resolve them myself.",
    "5. Write each note exactly as you would write your reply to me in this chat, in Markdown with real line breaks. Don't sign notes.",
    "6. Always pass the latest seq you read as baseSeq. If a call is rejected, follow the reason it gives, usually by calling get_document again.",
    "7. I also edit the document myself. An edit-text event is one of my edits: quote is the text before, note is the text after. Keep my wording, don't change it back, and don't reply to these events.",
  ],
  guideEndTurn:
    "8. When every thread is answered, end your turn. Don't wait for more comments: this chat is woken when I add one.",
  guideLoop:
    "8. Then call wait_for_activity with the latest seq you read, and answer each new event the same way. Keep going until I tell you to stop. If MD Builder disconnects, keep calling it: MD Builder reconnects on its own after a page reload. If it says MD Builder reloaded, call get_document before anything else.",
  noDocument: "MD Builder has no document open. Ask the user to open one.",
  reloaded:
    "MD Builder reloaded, so thread ids and seq changed. Call get_document before anything else.",
  briefFilePlaceholder: "{file}",
  briefLocatePlaceholder: "{locate}",
  briefLocate: "Its first line is `{start}`.",
  briefStartPlaceholder: "{start}",
  brief: [
    "Review the comments in `{file}`. {locate} Find it in this project. If you can't, or several files match, ask me which one.",
    "",
    "The comments are written as CriticMarkup:",
    "- `{==quoted text==}{>>comment<<}` is a comment on the quoted text. `{>>comment<<}` on its own is a comment about that spot.",
    "- Several `{>>...<<}` blocks after one highlight form a thread, oldest first. Notes starting with `agent:` are yours; all others are mine.",
    "",
    "For each thread whose last note is mine:",
    "- Reply by adding `{>>agent: your reply<<}` right after the last block in that thread.",
    "- If I asked for a change or agreed to your suggestion, make the change inside the highlight, keep the `{==` `==}` around the new text, and reply saying what you changed.",
    "- Never remove a thread's markup. I resolve threads myself.",
    "- Write each note exactly as you would write your reply to me in this chat, in Markdown with real line breaks: paragraphs, lists, bold and code blocks all show the same way in MD Builder. A note can span several lines. Don't sign notes.",
    "Skip threads whose last note is yours.",
    "",
    "Notes may end with a time marker such as `<!--rg:2026-10-22T10:42:05Z-->`. Leave existing markers as they are, and end each note you add with one holding the current UTC time (`date -u +%Y-%m-%dT%H:%M:%SZ`).",
    "",
    "Rules: never edit or delete my notes. Never put `{==`, `==}`, `{>>` or `<<}` inside a note. Keep each highlight within one paragraph, and never overlap or nest highlights. Leave everything else untouched. Write the whole file in one go.",
    "",
    "Then watch the file. When I save new comments, repeat, until I tell you to stop.",
  ].join("\n"),
  invalidArgument: (argument: string) => `Missing or invalid argument: ${argument}`,
  unknownTool: (tool: string) => `Unknown tool: ${tool}`,
  rejected: (reason: string, explanation: string) => `Rejected (${reason}): ${explanation}`,
  rejections: {
    unknown_thread: "There is no thread with that id. Call get_document for the current threads.",
    thread_resolved: "That thread was already resolved.",
    new_activity:
      "The user added to that thread or edited its quoted text after the seq you read. Call get_document, read the thread and its text again, then decide.",
    not_found: "That text is not in the document. Call get_document and copy the text exactly.",
    ambiguous: "That text appears more than once. Include more surrounding text so it matches once.",
    overlaps_thread:
      "That text overlaps a commented passage. Use apply_change or reply on that thread instead.",
    contains_markup: "CriticMarkup ({== ==}, {>> <<}) is not allowed in text you send.",
    crosses_block: "A comment can only cover text within one line.",
    empty_text: "The text is empty.",
    stale_seq:
      "MD Builder reloaded after you read the document, so thread ids and seq changed. Call get_document and try again.",
    document_not_found:
      "MD Builder couldn't find this document in your project folder. Pass documentPath, the path of the Markdown file.",
    document_ambiguous:
      "Several files in your project have this document's name and first line. Pass documentPath with the one open in MD Builder. Matches:",
    image_not_found: "There is no image file at that path.",
    not_an_image: "That file is not a PNG, JPG, GIF, WebP, AVIF or SVG image.",
    outside_project:
      "The image is outside your project folder. Copy it into the project, for example next to the document, and pass the copy's path.",
    image_too_large: "The image is over 10 MB. Use a smaller copy.",
    bridge_outdated:
      "This @rawgrid/client-mcp is too old to read images. Ask the user to run /mcp and reconnect rawgrid, or start a new session.",
    user_editing:
      "The user is editing that text right now, and their version stays. Call get_document to read what they wrote, then decide whether your change is still needed.",
    not_connected: "MD Builder is not connected to this session.",
  },
} as const;
