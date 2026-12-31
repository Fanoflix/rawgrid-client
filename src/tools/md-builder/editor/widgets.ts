import { EditorView, WidgetType } from "@codemirror/view";

import { MD_BUILDER_COPY } from "@/copy/md-builder";

export interface ListMarker {
  number: number | null;
  isChecked: boolean | null;
  checkAt: number;
}

const BULLETS = ["•", "◦", "▪"] as const;

function element(tag: string, className: string, text = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

export class JoinWidget extends WidgetType {
  eq() {
    return true;
  }

  toDOM() {
    return element("span", "md-join", " ");
  }
}

export class EmptyCellWidget extends WidgetType {
  readonly column: number;

  constructor(column: number) {
    super();
    this.column = column;
  }

  eq(other: EmptyCellWidget) {
    return other.column === this.column;
  }

  toDOM() {
    return document.createElement("td");
  }
}

export class ListMarkerWidget extends WidgetType {
  readonly marker: ListMarker;
  readonly depth: number;

  constructor(marker: ListMarker, depth: number) {
    super();
    this.marker = marker;
    this.depth = depth;
  }

  eq(other: ListMarkerWidget) {
    return (
      other.depth === this.depth &&
      other.marker.number === this.marker.number &&
      other.marker.isChecked === this.marker.isChecked
    );
  }

  toDOM(view: EditorView) {
    const { isChecked, number } = this.marker;
    if (isChecked !== null) return checkbox(view, isChecked);
    const text = number === null ? BULLETS[(this.depth - 1) % BULLETS.length] : `${number}.`;
    return element("span", "md-marker", text);
  }

  ignoreEvent() {
    return this.marker.isChecked !== null;
  }
}

function checkbox(view: EditorView, isChecked: boolean) {
  const wrapper = element("span", "md-marker md-check");
  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = isChecked;
  input.tabIndex = -1;
  input.setAttribute("aria-label", MD_BUILDER_COPY.editor.toggleTask);
  wrapper.addEventListener("mousedown", (event) => event.preventDefault());
  input.addEventListener("click", (event) => {
    event.preventDefault();
    const line = view.state.doc.lineAt(view.posAtDOM(wrapper));
    const box = /\[([ xX])\]/.exec(line.text);
    if (!box) return;
    const at = line.from + box.index + 1;
    view.dispatch({
      changes: { from: at, to: at + 1, insert: box[1] === " " ? "x" : " " },
      userEvent: "input.toggle",
    });
  });
  wrapper.append(input);
  return wrapper;
}

export class RuleWidget extends WidgetType {
  eq() {
    return true;
  }

  toDOM() {
    return element("span", "md-rule");
  }

  ignoreEvent() {
    return false;
  }
}

export class LineBreakWidget extends WidgetType {
  eq() {
    return true;
  }

  toDOM() {
    return document.createElement("br");
  }
}

export class ImageWidget extends WidgetType {
  readonly url: string;
  readonly alt: string;

  constructor(url: string, alt: string) {
    super();
    this.url = url;
    this.alt = alt;
  }

  eq(other: ImageWidget) {
    return other.url === this.url && other.alt === this.alt;
  }

  toDOM(view: EditorView) {
    const image = document.createElement("img");
    image.className = "md-image";
    image.src = this.url;
    image.alt = this.alt;
    image.draggable = false;
    image.addEventListener("load", () => view.requestMeasure());
    return image;
  }

  ignoreEvent() {
    return false;
  }
}

export class ImageLabelWidget extends WidgetType {
  readonly alt: string;

  constructor(alt: string) {
    super();
    this.alt = alt;
  }

  eq(other: ImageLabelWidget) {
    return other.alt === this.alt;
  }

  toDOM() {
    return element("span", "md-img", this.alt || MD_BUILDER_COPY.imageFallback);
  }

  ignoreEvent() {
    return false;
  }
}

const OPEN_ICON =
  '<svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg>';

export class OpenLinkWidget extends WidgetType {
  readonly url: string;

  constructor(url: string) {
    super();
    this.url = url;
  }

  eq(other: OpenLinkWidget) {
    return other.url === this.url;
  }

  toDOM() {
    const link = document.createElement("a");
    link.className = "md-open-link";
    link.href = this.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.tabIndex = -1;
    link.innerHTML = OPEN_ICON;
    link.setAttribute("aria-label", MD_BUILDER_COPY.editor.openLink);
    link.addEventListener("mousedown", (event) => event.preventDefault());
    return link;
  }

  ignoreEvent() {
    return true;
  }
}

const POINT_ICON =
  '<svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';

export class PointWidget extends WidgetType {
  readonly id: number;
  readonly className: string;

  constructor(id: number, className: string) {
    super();
    this.id = id;
    this.className = className;
  }

  eq(other: PointWidget) {
    return other.id === this.id && other.className === this.className;
  }

  toDOM() {
    const point = element("span", this.className);
    point.dataset.c = String(this.id);
    point.setAttribute("aria-label", MD_BUILDER_COPY.comment);
    point.innerHTML = POINT_ICON;
    return point;
  }

  ignoreEvent() {
    return true;
  }
}

export class RemovedTextWidget extends WidgetType {
  readonly text: string;

  constructor(text: string) {
    super();
    this.text = text;
  }

  eq(other: RemovedTextWidget) {
    return other.text === this.text;
  }

  toDOM() {
    const isBlock = this.text.trim().includes("\n");
    return element("del", `md-diff-del${isBlock ? " md-diff-del-block" : ""}`, this.text);
  }
}

export class CutWidget extends WidgetType {
  eq() {
    return true;
  }

  toDOM() {
    const cut = element("span", "md-diff-cut");
    cut.setAttribute("aria-hidden", "true");
    return cut;
  }
}
