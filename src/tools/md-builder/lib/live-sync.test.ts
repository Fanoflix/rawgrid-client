import { describe, expect, it } from "vitest";

import { MD_BUILDER_COPY } from "@/copy/md-builder";
import {
  exportCriticMarkup,
  parseCriticMarkup,
} from "@/tools/md-builder/lib/critic-markup";
import {
  addedNoteKeys,
  addPendingOp,
  agentNote,
  applyAgentCall,
  applyUserOp,
  authorOf,
  attentionFrom,
  clashesWithTyping,
  documentSnapshot,
  imageRequestFrom,
  eventForAgent,
  emptyLog,
  mapPendingThroughChange,
  noteKeyFor,
  parseThreadKey,
  publishUserChanges,
  rebasePending,
  reopenRange,
  splitNoteTime,
  stripAuthor,
  threadNoteKeys,
  trimQuote,
  unansweredThreadSeqs,
  unreadReplySeqs,
  withNoteTime,
  userEventsSince,
  type AgentCall,
  type LiveLog,
  type ReviewDocument,
  type UserOp,
} from "@/tools/md-builder/lib/live-sync";
import { firstBlockRange } from "@/tools/md-builder/lib/source-change";

function docFrom(markdown: string, name = "plan.md"): ReviewDocument {
  const parsed = parseCriticMarkup(markdown);
  return {
    name,
    source: parsed.source,
    comments: parsed.comments.map((comment, index) => ({ ...comment, id: index + 1 })),
    nextId: parsed.comments.length + 1,
  };
}

function markdownOf(doc: ReviewDocument) {
  return exportCriticMarkup(doc.source, doc.comments);
}

function applyOk(doc: ReviewDocument, log: LiveLog, call: AgentCall) {
  const outcome = applyAgentCall(doc, log, call);
  if (!outcome.ok) throw new Error(outcome.message);
  return outcome;
}

const BASE = docFrom(
  "Upload {==one at a time==}{>>why not three?<<} with retries.\n\nThe tray {==stays open==}{>>agent: it closes on done<<}{>>keep it open<<}."
);

describe("firstBlockRange", () => {
  it("finds the first paragraph, skipping leading blank lines and trailing spaces", () => {
    const text = "\n\nfirst line\nsecond line  \n  \nnext block";
    const range = firstBlockRange(text);
    expect(text.slice(range.start, range.end)).toBe("first line\nsecond line");
  });

  it("covers the whole text when there is no blank line", () => {
    expect(firstBlockRange("one line")).toEqual({ start: 0, end: 8 });
  });
});

describe("thread keys and authors", () => {
  it("parses thread keys with or without the t prefix", () => {
    expect(parseThreadKey("t3")).toBe(3);
    expect(parseThreadKey("3")).toBe(3);
    expect(parseThreadKey("x3")).toBeNull();
  });

  it("tells agent notes from user notes and never doubles the prefix", () => {
    expect(authorOf("agent: sure")).toBe("agent");
    expect(authorOf("Agent:sure")).toBe("agent");
    expect(authorOf("why?")).toBe("user");
    expect(agentNote("agent: done")).toBe("agent: done");
    expect(stripAuthor("agent: done")).toBe("done");
    expect(stripAuthor("why agent: x?")).toBe("why agent: x?");
  });
});

describe("agent calls", () => {
  it("appends an agent reply to a thread", () => {
    const outcome = applyOk(BASE, emptyLog(), { tool: "reply", threadId: "t1", text: "three is fine" });
    expect(outcome.published.comments[0].notes).toEqual(["why not three?", "agent: three is fine"]);
    expect(outcome.log.seq).toBe(1);
    expect(outcome.log.events[0]).toMatchObject({ actor: "agent", type: "reply", threadId: 1 });
  });

  it("rejects unknown and resolved threads with different reasons", () => {
    expect(applyAgentCall(BASE, emptyLog(), { tool: "reply", threadId: "t9", text: "x" })).toMatchObject({
      ok: false,
      reason: "unknown_thread",
    });
    const view = applyUserOp(BASE, { kind: "resolve", threadId: 1 })!;
    const log = publishUserChanges(BASE, view, emptyLog(), [{ kind: "resolve", threadId: 1 }]);
    expect(applyAgentCall(view, log, { tool: "reply", threadId: "t1", text: "x" })).toMatchObject({
      ok: false,
      reason: "thread_resolved",
    });
  });

  it("applies an agreed change to the quoted text and keeps the thread open", () => {
    const outcome = applyOk(BASE, emptyLog(), {
      tool: "apply_change",
      threadId: "t1",
      baseSeq: 0,
      replacement: "three at a time",
    });
    expect(outcome.published.comments.map((comment) => comment.id)).toEqual([1, 2]);
    expect(markdownOf(outcome.published)).toBe(
      "Upload {==three at a time==}{>>why not three?<<} with retries.\n\nThe tray {==stays open==}{>>agent: it closes on done<<}{>>keep it open<<}."
    );
    expect(outcome.log.events[0]).toMatchObject({ type: "apply-change", quote: "one at a time" });
  });

  it("refuses a change over a user note the agent has not read", () => {
    const view = applyUserOp(BASE, { kind: "reply", threadId: 1, note: "actually wait" })!;
    const log = publishUserChanges(BASE, view, emptyLog());
    const change = { tool: "apply_change", threadId: "t1", replacement: "x" } as const;
    expect(applyAgentCall(view, log, { ...change, baseSeq: 0 })).toMatchObject({
      ok: false,
      reason: "new_activity",
    });
    expect(applyAgentCall(view, log, { ...change, baseSeq: log.seq }).ok).toBe(true);
  });

  it("refuses a change based on a seq from before MD Builder reloaded", () => {
    const reloaded = emptyLog(1000);
    expect(
      applyAgentCall(BASE, reloaded, { tool: "apply_change", threadId: "t1", baseSeq: 3, replacement: "x" })
    ).toMatchObject({ ok: false, reason: "stale_seq" });
    expect(
      applyAgentCall(BASE, reloaded, { tool: "apply_change", threadId: "t1", baseSeq: 1000, replacement: "x" }).ok
    ).toBe(true);
  });

  it("refuses empty and markup replacements", () => {
    const change = { tool: "apply_change", threadId: "t1", baseSeq: 0 } as const;
    expect(applyAgentCall(BASE, emptyLog(), { ...change, replacement: " " })).toMatchObject({ reason: "empty_text" });
    expect(applyAgentCall(BASE, emptyLog(), { ...change, replacement: "a{>>b<<}" })).toMatchObject({
      reason: "contains_markup",
    });
  });

  it("applies a replacement of several blocks and keeps the thread on the first one", () => {
    const outcome = applyOk(BASE, emptyLog(), {
      tool: "apply_change",
      threadId: "t1",
      baseSeq: 0,
      replacement: "two at a time\n\nThen a new paragraph",
    });
    const markdown = markdownOf(outcome.published);
    expect(markdown).toContain("Upload {==two at a time==}{>>why not three?<<}\n\nThen a new paragraph with retries.");
    expect(markdown).toContain("The tray {==stays open==}");
    const reparsed = parseCriticMarkup(markdown);
    expect(reparsed.source).toBe(outcome.published.source);
    expect(reparsed.comments.map((comment) => outcome.published.source.slice(comment.start, comment.end))).toEqual([
      "two at a time",
      "stays open",
    ]);
  });

  it("splits a commented table into two tables with text between them", () => {
    const table = "| model | price |\n| --- | --- |\n| a | 1 |\n| b | 2 |";
    const doc = docFrom(`Intro.\n\n{==${table}==}{>>make this easier to read<<}\n\nOutro.`);
    const replacement =
      "Wrong or missing:\n\n| model | price |\n| --- | --- |\n| a | 1 |\n\nCorrect:\n\n| model | price |\n| --- | --- |\n| b | 2 |";
    const outcome = applyOk(doc, emptyLog(), {
      tool: "apply_change",
      threadId: "t1",
      baseSeq: 0,
      replacement,
    });
    const thread = outcome.published.comments[0];
    expect(outcome.published.source.slice(thread.start, thread.end)).toBe("Wrong or missing:");
    expect(parseCriticMarkup(markdownOf(outcome.published)).source).toBe(outcome.published.source);
  });

  it("edits text only when it matches once and stays clear of threads", () => {
    expect(applyAgentCall(BASE, emptyLog(), { tool: "edit_text", old: "missing", new: "x" })).toMatchObject({
      reason: "not_found",
    });
    expect(applyAgentCall(BASE, emptyLog(), { tool: "edit_text", old: "t", new: "x" })).toMatchObject({
      reason: "ambiguous",
    });
    expect(
      applyAgentCall(BASE, emptyLog(), { tool: "edit_text", old: "one at a time with", new: "x" })
    ).toMatchObject({ reason: "overlaps_thread" });
    expect(
      applyAgentCall(BASE, emptyLog(), { tool: "edit_text", old: "retries", new: "{==x==}" })
    ).toMatchObject({ reason: "contains_markup" });
    const outcome = applyOk(BASE, emptyLog(), { tool: "edit_text", old: "Upload", new: "Send each upload" });
    expect(markdownOf(outcome.published)).toContain("Send each upload {==one at a time==}");
  });

  it("opens an agent thread on a unique single-line quote", () => {
    const outcome = applyOk(BASE, emptyLog(), { tool: "comment", quote: "with retries", text: "how many?" });
    expect(outcome.threadId).toBe(3);
    expect(markdownOf(outcome.published)).toContain("{==with retries==}{>>agent: how many?<<}");
    expect(applyAgentCall(BASE, emptyLog(), { tool: "comment", quote: "retries.\n\nThe", text: "x" })).toMatchObject({
      reason: "crosses_block",
    });
    expect(applyAgentCall(BASE, emptyLog(), { tool: "comment", quote: "one at", text: "x" })).toMatchObject({
      reason: "overlaps_thread",
    });
  });
});

describe("unsaved user changes on top of agent changes", () => {
  it("keeps an unsaved reply when the agent replies to the same thread", () => {
    const pending: UserOp[] = [{ kind: "reply", threadId: 1, note: "mine" }];
    const agent = applyOk(BASE, emptyLog(), { tool: "reply", threadId: "t1", text: "theirs" });
    const rebased = rebasePending(agent.published, pending);
    expect(rebased.view.comments[0].notes).toEqual(["why not three?", "agent: theirs", "mine"]);
    expect(rebased.dropped).toEqual([]);
  });

  it("drops an unsaved reply to a thread that no longer exists and says why", () => {
    const pending: UserOp[] = [{ kind: "reply", threadId: 1, note: "mine" }];
    const withoutThread = applyUserOp(BASE, { kind: "resolve", threadId: 1 })!;
    const rebased = rebasePending(withoutThread, pending);
    expect(rebased.dropped).toEqual([{ op: pending[0], text: "mine", reason: MD_BUILDER_COPY.fragments.droppedReasons.threadGone }]);
  });

  it("keeps an unsaved reply when the agent changes that thread's quoted text", () => {
    const pending: UserOp[] = [{ kind: "reply", threadId: 1, note: "looks good" }];
    const agent = applyOk(BASE, emptyLog(), {
      tool: "apply_change",
      threadId: "t1",
      baseSeq: 0,
      replacement: "three at a time",
    });
    const rebased = rebasePending(agent.published, mapPendingThroughChange(pending, agent.change!).pending);
    expect(rebased.view.comments[0].notes).toEqual(["why not three?", "looks good"]);
  });

  it("moves an unsaved comment when the agent edits text before it", () => {
    const start = BASE.source.indexOf("retries");
    const pending: UserOp[] = [{ kind: "comment", id: 3, start, end: start + 7, note: "how many" }];
    const agent = applyOk(BASE, emptyLog(), { tool: "edit_text", old: "Upload", new: "Send each upload" });
    const mapped = mapPendingThroughChange(pending, agent.change!);
    const rebased = rebasePending(agent.published, mapped.pending);
    const comment = rebased.view.comments.find((candidate) => candidate.id === 3)!;
    expect(rebased.view.source.slice(comment.start, comment.end)).toBe("retries");
  });

  it("drops an unsaved comment on text the agent rewrote", () => {
    const start = BASE.source.indexOf("Upload");
    const pending: UserOp[] = [{ kind: "comment", id: 3, start, end: start + 6, note: "verb?" }];
    const agent = applyOk(BASE, emptyLog(), { tool: "edit_text", old: "Upload", new: "Send" });
    const mapped = mapPendingThroughChange(pending, agent.change!);
    expect(mapped.pending).toEqual([]);
    expect(mapped.dropped[0].reason).toBe(MD_BUILDER_COPY.fragments.droppedReasons.textChanged);
  });

  it("renumbers an unsaved comment whose id the agent took, and follows replies to it", () => {
    const start = BASE.source.indexOf("Upload");
    const pending: UserOp[] = [
      { kind: "comment", id: 3, start, end: start + 6, note: "verb?" },
      { kind: "reply", threadId: 3, note: "or send?" },
    ];
    const agent = applyOk(BASE, emptyLog(), { tool: "comment", quote: "with retries", text: "how many?" });
    const rebased = rebasePending(agent.published, pending);
    expect(rebased.idRemap.get(3)).toBe(4);
    const mine = rebased.view.comments.find((comment) => comment.id === 4)!;
    expect(mine.notes).toEqual(["verb?", "or send?"]);
    expect(rebased.view.comments.find((comment) => comment.id === 3)!.notes).toEqual(["agent: how many?"]);
  });
});

describe("activity", () => {
  it("records each saved user note once and lets the agent read only user events", () => {
    const view = [
      { kind: "reply", threadId: 1, note: "more" } as UserOp,
      { kind: "comment", id: 3, start: 0, end: 6, note: "verb?" } as UserOp,
    ].reduce<ReviewDocument>((doc, op) => applyUserOp(doc, op)!, BASE);
    const log = publishUserChanges(BASE, view, emptyLog());
    expect(log.events.map((event) => [event.type, event.threadId, event.note])).toEqual([
      ["comment", 3, "verb?"],
      ["reply", 1, "more"],
    ]);
    const agent = applyOk(view, log, { tool: "reply", threadId: "t3", text: "yes" });
    expect(userEventsSince(agent.log, 0)).toHaveLength(2);
    expect(userEventsSince(agent.log, agent.log.seq)).toHaveLength(0);
  });

  it("gives the agent clean markdown, thread ids, lines and authors", () => {
    const snapshot = documentSnapshot(BASE, emptyLog());
    expect(snapshot.markdown).not.toContain("{==");
    expect(snapshot.threads[1]).toEqual({
      id: "t2",
      line: 3,
      quote: "stays open",
      notes: [
        { author: "agent", text: "it closes on done", at: null },
        { author: "user", text: "keep it open", at: null },
      ],
    });
  });
  it("sends the agent the ends of a long quote and keeps the full text in the document", () => {
    const long = `${"a".repeat(400)}middle${"z".repeat(400)}`;
    const view = applyUserOp(docFrom(long), { kind: "comment", id: 1, start: 0, end: long.length, note: "all of it" })!;
    const log = publishUserChanges(docFrom(long), view, emptyLog());
    const event = eventForAgent(log.events[0]);
    expect(event.quote).toBe(`${"a".repeat(300)}…${"z".repeat(300)}`);
    expect(event.quoteLength).toBe(long.length);
    expect(documentSnapshot(view, log).threads[0].quote).toBe(long);
    expect(trimQuote("short")).toBe("short");
  });
});

describe("note timestamps", () => {
  const at = "2026-10-22T10:42:05Z";

  it("keeps the time inside the note so it round-trips through the file", () => {
    const view = applyUserOp(BASE, { kind: "reply", threadId: 2, note: withNoteTime("sounds good", at) })!;
    const markdown = markdownOf(view);
    expect(markdown).toContain("{>>sounds good<!--rg:2026-10-22T10:42:05Z--><<}");
    const reparsed = docFrom(markdown);
    expect(splitNoteTime(reparsed.comments[1].notes[2])).toEqual({ text: "sounds good", at });
  });

  it("stamps agent notes, strips markers agents try to write, and shows agents clean text with the time", () => {
    const outcome = applyOk(BASE, emptyLog(), {
      tool: "reply",
      threadId: "t1",
      text: "fine<!--rg:1999-01-01T00:00:00Z-->",
    });
    const replyWithTime = applyAgentCall(BASE, emptyLog(), { tool: "reply", threadId: "t1", text: "fine" }, at);
    expect(outcome.published.comments[0].notes[1]).toBe("agent: fine");
    expect(replyWithTime.ok && replyWithTime.published.comments[0].notes[1]).toBe(`agent: fine<!--rg:${at}-->`);
    const snapshot = documentSnapshot(replyWithTime.ok ? replyWithTime.published : BASE, emptyLog());
    expect(snapshot.threads[0].notes[1]).toEqual({ author: "agent", text: "fine", at });
  });

  it("reports no time for notes written without a marker", () => {
    expect(splitNoteTime("plain note")).toEqual({ text: "plain note", at: null });
  });
});

describe("resolving and reopening", () => {
  it("records a user resolve as a resolve event, not a delete", () => {
    const pending: UserOp[] = [{ kind: "resolve", threadId: 2 }];
    const view = applyUserOp(BASE, pending[0])!;
    const log = publishUserChanges(BASE, view, emptyLog(), pending);
    expect(log.events.map((event) => [event.type, event.threadId])).toEqual([["resolve", 2]]);
    expect(log.resolvedIds).toEqual([2]);
  });

  it("reopens a resolved thread on its quote when the text is still there once", () => {
    const view = applyUserOp(BASE, { kind: "resolve", threadId: 2 })!;
    const range = reopenRange(view, "stays open")!;
    const reopened = applyUserOp(view, {
      kind: "restore",
      id: view.nextId,
      ...range,
      notes: ["agent: it closes on done", "keep it open"],
    })!;
    expect(markdownOf(reopened)).toBe(markdownOf(BASE));
  });

  it("cannot reopen when the quote is gone, repeated or already commented", () => {
    expect(reopenRange(BASE, "not in the document")).toBeNull();
    expect(reopenRange(BASE, "t")).toBeNull();
    expect(reopenRange(BASE, "stays open")).toBeNull();
    expect(reopenRange(BASE, "")).toBeNull();
  });
});

describe("addedNoteKeys", () => {
  it("finds notes added to existing threads and whole new threads after a reload", () => {
    const after = docFrom(
      "Upload {==one at a time==}{>>why not three?<<}{>>agent: three is fine<<} with {==retries==}{>>agent: how many?<<}.\n\nThe tray {==stays open==}{>>agent: it closes on done<<}{>>keep it open<<}."
    );
    const [first, second] = [after.comments[0], after.comments[1]];
    expect(addedNoteKeys(BASE, after)).toEqual([
      noteKeyFor(after.source, first, 1),
      noteKeyFor(after.source, second, 0),
    ]);
  });

  it("treats an edited note as new", () => {
    const after = docFrom(markdownOf(BASE).replace("keep it open", "keep it open please"));
    expect(addedNoteKeys(BASE, after)).toEqual([noteKeyFor(after.source, after.comments[1], 1)]);
  });

  it("finds nothing when the file did not change", () => {
    expect(addedNoteKeys(BASE, docFrom(markdownOf(BASE)))).toEqual([]);
  });
});

describe("threadNoteKeys", () => {
  it("covers every note in the thread and none in other threads", () => {
    const after = docFrom(
      "Upload {==one at a time==}{>>why not three?<<}{>>agent: three is fine<<} with {==retries==}{>>agent: how many?<<}."
    );
    const [first, second] = [after.comments[0], after.comments[1]];
    const keys = threadNoteKeys(after.source, first);
    expect([...keys]).toEqual([noteKeyFor(after.source, first, 0), noteKeyFor(after.source, first, 1)]);
    expect(keys.has(noteKeyFor(after.source, second, 0))).toBe(false);
  });

  it("still matches the thread's earlier notes after the user replies", () => {
    const before = docFrom("Upload {==one at a time==}{>>why not three?<<}{>>agent: three is fine<<}.");
    const keys = threadNoteKeys(before.source, before.comments[0]);
    const replied = applyUserOp(before, { kind: "reply", threadId: before.comments[0].id, note: "ok, three" });
    expect(replied).not.toBeNull();
    const thread = replied!.comments[0];
    expect(keys.has(noteKeyFor(replied!.source, thread, 1))).toBe(true);
    expect(keys.has(noteKeyFor(replied!.source, thread, 2))).toBe(false);
  });
});

function makeRandom(seed: number) {
  let state = seed >>> 0;
  return function next() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

const WORDS = ["alpha", "beta", "gamma", "delta", "omega", "sigma", "theta", "kappa"];

function randomCall(random: () => number, doc: ReviewDocument, log: LiveLog): AgentCall {
  const ids = doc.comments.map((comment) => comment.id);
  const anyId = () => `t${ids.length && random() < 0.8 ? ids[Math.floor(random() * ids.length)] : 99}`;
  const word = () => WORDS[Math.floor(random() * WORDS.length)];
  const pick = Math.floor(random() * 4);
  if (pick === 0) return { tool: "reply", threadId: anyId(), text: word() };
  if (pick === 1) return { tool: "apply_change", threadId: anyId(), baseSeq: log.seq, replacement: word() };
  if (pick === 2) return { tool: "edit_text", old: word(), new: `${word()} ${word()}` };
  return { tool: "comment", quote: word(), text: word() };
}

function randomUserOp(random: () => number, view: ReviewDocument): UserOp | null {
  const comments = view.comments;
  const pick = Math.floor(random() * 4);
  if (pick === 0 || !comments.length) {
    const word = WORDS[Math.floor(random() * WORDS.length)];
    const start = view.source.indexOf(word);
    if (start < 0) return null;
    return { kind: "comment", id: view.nextId, start, end: start + word.length, note: `on ${word}` };
  }
  const thread = comments[Math.floor(random() * comments.length)];
  if (pick === 1) return { kind: "reply", threadId: thread.id, note: "user reply" };
  if (pick === 3) return { kind: "resolve", threadId: thread.id };
  return { kind: "delete-note", threadId: thread.id, noteIndex: thread.notes.length - 1 };
}

const TYPED = ["x", " word", "\n", "\n\n", "**", "- ", ""];

function randomTyping(random: () => number, view: ReviewDocument): UserOp {
  const start = Math.floor(random() * (view.source.length + 1));
  const removed = random() < 0.4 ? Math.floor(random() * 8) : 0;
  const before = view.source.slice(start, start + removed);
  return { kind: "edit-text", start, before, after: TYPED[Math.floor(random() * TYPED.length)], anchors: [] };
}

describe("interleaving fuzz", () => {
  it("never loses typing and always round-trips with unique thread ids", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const random = makeRandom(seed);
      let published = docFrom(WORDS.join(" ") + "\n\n" + WORDS.slice().reverse().join(" "));
      let log = emptyLog();
      let pending: UserOp[] = [];
      let view = published;

      const publish = () => {
        log = publishUserChanges(published, view, log, pending);
        published = view;
        pending = [];
      };

      for (let step = 0; step < 40; step++) {
        if (random() < 0.5) {
          const op = random() < 0.5 ? randomTyping(random, view) : randomUserOp(random, view);
          const next = op ? applyUserOp(view, op) : null;
          if (op && next) {
            pending = addPendingOp(pending, op, next);
            view = next;
          }
        } else if (random() < 0.8) {
          const outcome = applyAgentCall(published, log, randomCall(random, published, log));
          if (outcome.ok && outcome.change && clashesWithTyping(pending, outcome.change)) publish();
          else if (outcome.ok) {
            published = outcome.published;
            log = outcome.log;
            if (outcome.change) {
              pending = mapPendingThroughChange(pending, outcome.change).pending;
            }
            const rebased = rebasePending(published, pending);
            expect(rebased.dropped.filter(({ op }) => op.kind === "edit-text")).toEqual([]);
            pending = rebased.pending;
            view = rebased.view;
          }
        } else publish();

        expect(rebasePending(published, pending).view.source).toBe(view.source);
        const reparsed = parseCriticMarkup(markdownOf(view));
        expect(reparsed.source).toBe(view.source);
        expect(reparsed.comments.map((comment) => comment.notes)).toEqual(
          [...view.comments].sort((a, b) => a.start - b.start || a.end - b.end).map((comment) => comment.notes)
        );
        expect(new Set(view.comments.map((comment) => comment.id)).size).toBe(view.comments.length);
      }
    }
  });
});

describe("typing next to an agent", () => {
  function typed(source: string, start: number, before: string, after: string): UserOp {
    expect(source.slice(start, start + before.length)).toBe(before);
    return { kind: "edit-text", start, before, after, anchors: [] };
  }

  it("joins touching keystrokes into one edit and drops one that is typed and deleted", () => {
    const doc = docFrom("one two");
    const first = typed("one two", 3, "", "a");
    const second = typed("onea two", 4, "", "b");
    const pending = addPendingOp(addPendingOp([], first, doc), second, doc);
    expect(pending).toEqual([typed("one two", 3, "", "ab")]);
    expect(addPendingOp(pending, typed("oneab two", 3, "ab", ""), doc)).toEqual([]);
  });

  it("clashes only where the agent changes the words being typed", () => {
    const pending = [typed("one two three", 4, "two", "2")];
    expect(clashesWithTyping(pending, { from: 5, to: 6, insertLength: 4 })).toBe(true);
    expect(clashesWithTyping(pending, { from: 8, to: 13, insertLength: 1 })).toBe(false);
  });

  it("tells the agent which lines changed", () => {
    const before = docFrom("# Plan\n\nWait one second.\n\nDone.");
    const op = typed(before.source, 13, "one", "two");
    const after = applyUserOp(before, op);
    if (!after) throw new Error("edit did not apply");
    const log = publishUserChanges(before, after, emptyLog(), [op]);
    expect(log.events.map(({ type, quote, note }) => ({ type, quote, note }))).toEqual([
      { type: "edit-text", quote: "Wait one second.", note: "Wait two second." },
    ]);
  });
});

describe("add_image", () => {
  const image = "![meme](images/meme.png)";

  it("puts the image on its own paragraph after the line that holds the anchor", () => {
    const outcome = applyOk(BASE, emptyLog(), { tool: "add_image", after: "with retries", markdown: image });
    expect(outcome.published.source).toBe(
      "Upload one at a time with retries.\n\n![meme](images/meme.png)\n\nThe tray stays open."
    );
    expect(outcome.published.comments.map((comment) => outcome.published.source.slice(comment.start, comment.end))).toEqual([
      "one at a time",
      "stays open",
    ]);
  });

  it("separates the image from a next line that follows directly, and appends at the end", () => {
    const doc = docFrom("# Title\nfirst line");
    expect(applyOk(doc, emptyLog(), { tool: "add_image", after: "Title", markdown: image }).published.source).toBe(
      "# Title\n\n![meme](images/meme.png)\n\nfirst line"
    );
    expect(applyOk(doc, emptyLog(), { tool: "add_image", after: "first", markdown: image }).published.source).toBe(
      "# Title\nfirst line\n\n![meme](images/meme.png)"
    );
  });

  it("rejects anchors that are missing, repeated or inside a thread that spans lines", () => {
    expect(applyAgentCall(BASE, emptyLog(), { tool: "add_image", after: "nope", markdown: image })).toMatchObject({ reason: "not_found" });
    expect(applyAgentCall(BASE, emptyLog(), { tool: "add_image", after: "t", markdown: image })).toMatchObject({ reason: "ambiguous" });
    const spanning = docFrom("{==first\nsecond==}{>>both lines<<}");
    expect(applyAgentCall(spanning, emptyLog(), { tool: "add_image", after: "first", markdown: image })).toMatchObject({
      reason: "overlaps_thread",
    });
  });

  it("reads add_image arguments and keeps brackets and line breaks out of the alt text", () => {
    expect(imageRequestFrom({ path: " docs/a.png ", after: "x", alt: "a [b]\nc" })).toEqual({
      path: "docs/a.png",
      alt: "a  b  c",
      after: "x",
      documentPath: null,
    });
    expect(imageRequestFrom({ after: "x" })).toBe("Missing or invalid argument: path");
  });
});

describe("waking the agent", () => {
  it("counts only threads whose last note is the user's as unanswered", () => {
    const seqs = unansweredThreadSeqs(BASE, 40);
    const lastAuthors = BASE.comments.map((comment) => [comment.id, authorOf(comment.notes.at(-1)!)]);
    expect(Object.keys(seqs).map(Number)).toEqual(
      lastAuthors.filter(([, author]) => author === "user").map(([id]) => id)
    );
    expect(new Set(Object.values(seqs))).toEqual(new Set([40]));
  });

  it("asks for attention only for comments the agent hasn't read", () => {
    expect(attentionFrom({}, null)).toBeNull();
    expect(attentionFrom({ 1: 40, 2: 42 }, null)).toEqual({ seq: 42, sinceSeq: null });
    expect(attentionFrom({ 1: 40, 2: 42 }, 41)).toEqual({ seq: 42, sinceSeq: 41 });
    expect(attentionFrom({ 1: 40, 2: 42 }, 42)).toBeNull();
  });

  it("keeps the same object when nothing was read, so React skips the update", () => {
    const pending = { 1: 40 };
    expect(unreadReplySeqs(pending, 39)).toBe(pending);
    expect(unreadReplySeqs(pending, 40)).toEqual({});
  });
});
