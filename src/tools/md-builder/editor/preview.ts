import type { SyntaxNodeRef } from "@lezer/common";
import type { EditorState, Range } from "@codemirror/state";
import { StateEffect, StateField } from "@codemirror/state";
import type { DecorationSet, ViewUpdate } from "@codemirror/view";
import { Decoration, EditorView, ViewPlugin } from "@codemirror/view";

import { parsedField } from "@/tools/md-builder/editor/markdown-state";
import {
  ImageLabelWidget,
  ImageWidget,
  LineBreakWidget,
  OpenLinkWidget,
  RuleWidget,
} from "@/tools/md-builder/editor/widgets";
import { imageSourceOf, isSafeUrl } from "@/tools/md-builder/lib/links";

export type ImageUrls = ReadonlyMap<string, string>;

interface RevealState {
  isFocused: boolean;
  isPointerDown: boolean;
  anchor: number | null;
  spotlight: { start: number; end: number } | null;
}

export const setImages = StateEffect.define<ImageUrls>();
export const setSpotlight = StateEffect.define<{ start: number; end: number } | null>();
const setFocused = StateEffect.define<boolean>();
const setPointerDown = StateEffect.define<boolean>();

const HEADING_PATTERN = /^(?:ATX|Setext)Heading\d$/;
const LINE_BREAK_TAG = /^<br\s*\/?>$/i;

const imagesField = StateField.define<ImageUrls>({
  create: () => new Map(),
  update(images, transaction) {
    for (const effect of transaction.effects) {
      if (effect.is(setImages)) return effect.value;
    }
    return images;
  },
});

const revealField = StateField.define<RevealState>({
  create: () => ({ isFocused: false, isPointerDown: false, anchor: null, spotlight: null }),
  update(current, transaction) {
    let { isFocused, isPointerDown, spotlight } = current;
    if (spotlight && transaction.docChanged) {
      spotlight = {
        start: transaction.changes.mapPos(spotlight.start, 1),
        end: transaction.changes.mapPos(spotlight.end, -1),
      };
    }
    for (const effect of transaction.effects) {
      if (effect.is(setFocused)) isFocused = effect.value;
      if (effect.is(setPointerDown)) isPointerDown = effect.value;
      if (effect.is(setSpotlight)) spotlight = effect.value;
    }
    const isHeld = isPointerDown && !transaction.docChanged;
    const live = isFocused ? transaction.state.selection.main.anchor : null;
    const anchor = isHeld ? current.anchor : live;
    const isSame =
      isFocused === current.isFocused &&
      isPointerDown === current.isPointerDown &&
      spotlight === current.spotlight &&
      anchor === current.anchor;
    return isSame ? current : { isFocused, isPointerDown, anchor, spotlight };
  },
});

function isRevealed(reveal: RevealState, from: number, to: number) {
  const { anchor, spotlight } = reveal;
  const holdsCursor = anchor !== null && anchor >= from && anchor <= to;
  const holdsMatch = spotlight !== null && spotlight.start <= to && spotlight.end >= from;
  return holdsCursor || holdsMatch;
}

const HIDDEN = Decoration.replace({});
const SYNTAX = Decoration.mark({ class: "md-syntax" });
const STRONG = Decoration.mark({ tagName: "strong" });
const EMPHASIS = Decoration.mark({ tagName: "em" });
const STRUCK = Decoration.mark({ tagName: "del" });
const CODE = Decoration.mark({ tagName: "code", attributes: { spellcheck: "false" } });
const LINK = Decoration.mark({ tagName: "a" });
const MUTED = Decoration.mark({ class: "md-muted" });
const LANGUAGE = Decoration.mark({ class: "md-language" });

const WRAPPING_MARKS: Record<string, Decoration> = {
  StrongEmphasis: STRONG,
  Emphasis: EMPHASIS,
  Strikethrough: STRUCK,
  InlineCode: CODE,
};
const WRAPPER_SYNTAX = new Set(["EmphasisMark", "StrikethroughMark", "CodeMark"]);

export function linkAt(state: EditorState, position: number) {
  let url: string | null = null;
  state.field(parsedField).tree.iterate({
    from: position,
    to: position,
    enter(node) {
      if (node.from > position || node.to < position) return false;
      const isLink = node.name === "Link" || node.name === "Autolink";
      const target = isLink ? node.node.getChild("URL") : null;
      const isBareUrl = node.name === "URL" && !node.matchContext(["Image"]);
      if (target) url = state.sliceDoc(target.from, target.to);
      else if (isBareUrl && url === null) url = state.sliceDoc(node.from, node.to);
    },
  });
  return externalUrl(url);
}

function externalUrl(url: string | null) {
  if (!url) return null;
  const target = imageSourceOf(url);
  return isSafeUrl(target) && !target.startsWith("#") ? target : null;
}

class PreviewBuilder {
  readonly ranges: Range<Decoration>[] = [];
  readonly state: EditorState;
  readonly reveal: RevealState;
  readonly images: ImageUrls;

  constructor(state: EditorState) {
    this.state = state;
    this.reveal = state.field(revealField);
    this.images = state.field(imagesField);
  }

  add(decoration: Decoration, from: number, to: number) {
    if (to > from) this.ranges.push(decoration.range(from, to));
  }

  syntax(from: number, to: number, isShown: boolean) {
    this.add(isShown ? SYNTAX : HIDDEN, from, to);
  }

  heading(node: SyntaxNodeRef) {
    const line = this.state.doc.lineAt(node.from);
    const isShown = isRevealed(this.reveal, line.from, line.to);
    node.node.getChildren("HeaderMark").forEach((mark) => {
      if (mark.from > line.to) return;
      const isOpening = mark.from === node.from;
      const after = this.state.sliceDoc(mark.to, line.to);
      const before = this.state.sliceDoc(node.from, mark.from);
      const from = isOpening ? mark.from : node.from + before.trimEnd().length;
      const to = isOpening ? mark.to + (after.length - after.trimStart().length) : line.to;
      this.syntax(from, to, isShown);
    });
  }

  wrapper(node: SyntaxNodeRef, decoration: Decoration) {
    this.add(decoration, node.from, node.to);
    const isShown = isRevealed(this.reveal, node.from, node.to);
    for (let child = node.node.firstChild; child; child = child.nextSibling) {
      if (WRAPPER_SYNTAX.has(child.name)) this.syntax(child.from, child.to, isShown);
    }
  }

  link(node: SyntaxNodeRef) {
    const url = node.node.getChild("URL");
    const [open, close] = node.node.getChildren("LinkMark");
    if (!url || !open || !close) return;
    const isShown = isRevealed(this.reveal, node.from, node.to);
    const href = externalUrl(this.state.sliceDoc(url.from, url.to));
    this.add(LINK, open.to, close.from);
    this.syntax(open.from, open.to, isShown);
    this.syntax(close.from, node.to, isShown);
    if (isShown && href) this.openButton(href, node.to);
  }

  openButton(url: string, at: number) {
    this.ranges.push(Decoration.widget({ widget: new OpenLinkWidget(url), side: 1 }).range(at));
  }

  autolink(node: SyntaxNodeRef) {
    const isShown = isRevealed(this.reveal, node.from, node.to);
    const url = node.node.getChild("URL");
    if (!url) return;
    this.add(LINK, url.from, url.to);
    node.node
      .getChildren("LinkMark")
      .forEach((mark) => this.syntax(mark.from, mark.to, isShown));
    const href = externalUrl(this.state.sliceDoc(url.from, url.to));
    if (isShown && href) this.openButton(href, node.to);
  }

  bareUrl(node: SyntaxNodeRef) {
    this.add(LINK, node.from, node.to);
    const href = externalUrl(this.state.sliceDoc(node.from, node.to));
    if (href && isRevealed(this.reveal, node.from, node.to)) this.openButton(href, node.to);
  }

  image(node: SyntaxNodeRef) {
    const url = node.node.getChild("URL");
    const [open, close] = node.node.getChildren("LinkMark");
    if (!url || !open || !close) return;
    const alt = this.state.sliceDoc(open.to, close.from);
    const source = imageSourceOf(this.state.sliceDoc(url.from, url.to));
    const loaded = this.images.get(source);
    const widget = loaded ? new ImageWidget(loaded, alt) : new ImageLabelWidget(alt);
    if (!isRevealed(this.reveal, node.from, node.to)) {
      this.ranges.push(Decoration.replace({ widget }).range(node.from, node.to));
      return;
    }
    this.add(SYNTAX, node.from, node.to);
    if (loaded) this.ranges.push(Decoration.widget({ widget, side: 1 }).range(node.to));
  }

  rule(node: SyntaxNodeRef) {
    if (isRevealed(this.reveal, node.from, node.to)) this.add(SYNTAX, node.from, node.to);
    else this.ranges.push(Decoration.replace({ widget: new RuleWidget() }).range(node.from, node.to));
  }

  fence(node: SyntaxNodeRef) {
    const isShown = isRevealed(this.reveal, node.from, node.to);
    const [open, close] = node.node.getChildren("CodeMark");
    const info = node.node.getChild("CodeInfo");
    if (open) this.syntax(open.from, info?.from ?? open.to, isShown);
    if (info) this.add(LANGUAGE, info.from, info.to);
    if (close) this.syntax(close.from, close.to, false);
  }

  enter(node: SyntaxNodeRef) {
    const wrapping = WRAPPING_MARKS[node.name];
    if (wrapping) this.wrapper(node, wrapping);
    else if (HEADING_PATTERN.test(node.name)) this.heading(node);
    else if (node.name === "Link") this.link(node);
    else if (node.name === "Autolink") this.autolink(node);
    else if (node.name === "URL" && !hasLinkParent(node)) this.bareUrl(node);
    else if (node.name === "HorizontalRule") this.rule(node);
    else if (node.name === "FencedCode") this.fence(node);
    else if (node.name === "Escape") {
      this.syntax(node.from, node.from + 1, isRevealed(this.reveal, node.from, node.to));
    } else if (node.name === "HardBreak") this.hardBreak(node);
    else if (node.name === "HTMLTag") this.htmlTag(node);
    else if (node.name === "Comment") this.add(MUTED, node.from, node.to);
    else if (node.name === "Image") {
      this.image(node);
      return false;
    }
  }

  hardBreak(node: SyntaxNodeRef) {
    const isBackslash = this.state.sliceDoc(node.from, node.from + 1) === "\\";
    if (isBackslash) {
      this.syntax(node.from, node.from + 1, isRevealed(this.reveal, node.from, node.from + 1));
    }
  }

  htmlTag(node: SyntaxNodeRef) {
    const isLineBreak = LINE_BREAK_TAG.test(this.state.sliceDoc(node.from, node.to));
    if (!isLineBreak) this.add(MUTED, node.from, node.to);
    else if (isRevealed(this.reveal, node.from, node.to)) {
      this.add(SYNTAX, node.from, node.to);
    } else {
      this.ranges.push(
        Decoration.replace({ widget: new LineBreakWidget() }).range(node.from, node.to)
      );
    }
  }
}

function hasLinkParent(node: SyntaxNodeRef) {
  const parent = node.node.parent?.name;
  return parent === "Link" || parent === "Image" || parent === "Autolink" || parent === "LinkReference";
}

function buildPreview(view: EditorView) {
  const builder = new PreviewBuilder(view.state);
  const { tree, frontMatterEnd } = view.state.field(parsedField);
  const seen = new Set<number>();
  for (const { from, to } of view.visibleRanges) {
    tree.iterate({
      from: Math.max(from, frontMatterEnd),
      to,
      enter(node) {
        if (node.to <= frontMatterEnd && node.from < frontMatterEnd) return node.name === "Document";
        const key = node.from * 64 + (node.type.id % 64);
        if (node.name !== "Document" && seen.has(key)) return;
        seen.add(key);
        return builder.enter(node);
      },
    });
  }
  return Decoration.set(builder.ranges, true);
}

function hasNewReveal(update: ViewUpdate) {
  return (
    update.startState.field(revealField) !== update.state.field(revealField) ||
    update.startState.field(imagesField) !== update.state.field(imagesField)
  );
}

const previewPlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;

    constructor(view: EditorView) {
      this.decorations = buildPreview(view);
    }

    update(update: ViewUpdate) {
      if (update.docChanged || update.viewportChanged || hasNewReveal(update)) {
        this.decorations = buildPreview(update.view);
      }
    }
  },
  { decorations: (plugin) => plugin.decorations }
);

const pointerHold = EditorView.domEventHandlers({
  mousedown(event, view) {
    if (event.button !== 0) return;
    view.dispatch({ effects: setPointerDown.of(true) });
    const release = () => {
      window.removeEventListener("mouseup", release, true);
      window.removeEventListener("dragend", release, true);
      window.setTimeout(() => {
        if (view.dom.isConnected) view.dispatch({ effects: setPointerDown.of(false) });
      });
    };
    window.addEventListener("mouseup", release, true);
    window.addEventListener("dragend", release, true);
  },
});

export const livePreview = [
  imagesField,
  revealField,
  previewPlugin,
  pointerHold,
  EditorView.focusChangeEffect.of((_, isFocused) => setFocused.of(isFocused)),
];
