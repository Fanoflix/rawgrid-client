import { MD_BUILDER_COPY } from "@/copy/md-builder";
import { MD_BUILDER_AGENT_COPY } from "@/copy/md-builder-agent";
import { hasModKey } from "@/lib/utils";
import { COMMENT_SHORTCUT } from "@/tools/md-builder/lib/constants";

const HOME_FOLDER = /^(?:\/(?:Users|home)\/[^/]+|[A-Z]:\\Users\\[^\\]+)(?=[\\/]|$)/;

function easeOutCubic(progress: number) {
  return 1 - Math.pow(1 - progress, 3);
}

function topWithin(container: HTMLElement, target: HTMLElement) {
  return (
    target.getBoundingClientRect().top -
    container.getBoundingClientRect().top +
    container.scrollTop
  );
}

export function scrollToCenter(
  container: HTMLElement,
  targetTop: () => number,
  durationMs: number,
  onSettled: () => void
) {
  const centered = () => targetTop() - container.clientHeight / 2;
  return scrollSmoothly(container, centered, durationMs, onSettled);
}

const HEADING_SCROLL_MARGIN_PX = 12;

export function scrollToStart(
  container: HTMLElement,
  targetTop: () => number,
  durationMs: number,
  onSettled: () => void
) {
  const destination = () => targetTop() - HEADING_SCROLL_MARGIN_PX;
  return scrollSmoothly(container, destination, durationMs, onSettled);
}

export function scrollListTo(list: HTMLElement, item: HTMLElement) {
  const top = topWithin(list, item);
  const bottom = top + item.offsetHeight;
  if (top < list.scrollTop) list.scrollTop = top;
  else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
}

function scrollSmoothly(
  container: HTMLElement,
  target: () => number,
  durationMs: number,
  onSettled: () => void
) {
  const destination = () =>
    Math.max(0, Math.min(container.scrollHeight - container.clientHeight, target()));
  const origin = container.scrollTop;
  if (Math.abs(destination() - origin) < 1 || durationMs <= 0) {
    container.scrollTop = destination();
    onSettled();
    return () => undefined;
  }

  let frame = 0;
  const startedAt = performance.now();
  function step(now: number) {
    const progress = Math.min(1, (now - startedAt) / durationMs);
    container.scrollTop = origin + (destination() - origin) * easeOutCubic(progress);
    if (progress < 1) {
      frame = window.requestAnimationFrame(step);
      return;
    }
    frame = 0;
    onSettled();
  }
  frame = window.requestAnimationFrame(step);
  return () => {
    if (frame) window.cancelAnimationFrame(frame);
  };
}

const BRIEF_START_MAX_LENGTH = 80;

export function firstLineOf(source: string, maxLength = BRIEF_START_MAX_LENGTH) {
  const line = source.split("\n").map((text) => text.trim()).find(Boolean) ?? "";
  return line.length > maxLength ? line.slice(0, maxLength) : line;
}

export function agentBriefFor(fileName: string, source: string) {
  const start = firstLineOf(source).replace(/`/g, "'");
  const locate = start
    ? MD_BUILDER_AGENT_COPY.briefLocate.replace(MD_BUILDER_AGENT_COPY.briefStartPlaceholder, start)
    : "";
  return MD_BUILDER_AGENT_COPY.brief
    .replace(MD_BUILDER_AGENT_COPY.briefFilePlaceholder, fileName)
    .replace(` ${MD_BUILDER_AGENT_COPY.briefLocatePlaceholder}`, locate ? ` ${locate}` : "");
}

export function agentGuide(canWake: boolean) {
  return [
    ...MD_BUILDER_AGENT_COPY.guide,
    canWake ? MD_BUILDER_AGENT_COPY.guideEndTurn : MD_BUILDER_AGENT_COPY.guideLoop,
  ].join("\n");
}

const HOST_ORDER = { terminal: 0, unknown: 1, background: 2 } as const;
const NAMED_ORDER = 0;
const MINUTE_MS = 60_000;
const TIME_UNITS = [
  { suffix: "d", ms: 24 * 60 * MINUTE_MS },
  { suffix: "h", ms: 60 * MINUTE_MS },
  { suffix: "m", ms: MINUTE_MS },
] as const;

export function orderSessions<
  T extends {
    name: string | null;
    isAgentActive: boolean;
    isTaken: boolean;
    canWake: boolean;
    hostKind: keyof typeof HOST_ORDER;
    startedAt: string;
  },
>(sessions: readonly T[]) {
  const orderOf = (session: T) => (session.name ? NAMED_ORDER : HOST_ORDER[session.hostKind]);
  return [...sessions].sort(
    (first, second) =>
      Number(first.isTaken) - Number(second.isTaken) ||
      Number(second.canWake) - Number(first.canWake) ||
      Number(second.isAgentActive) - Number(first.isAgentActive) ||
      orderOf(first) - orderOf(second) ||
      second.startedAt.localeCompare(first.startedAt)
  );
}

export function sessionLabel(session: { name: string | null; agentName: string | null }) {
  return session.name ?? session.agentName ?? MD_BUILDER_COPY.live.unknownAgent;
}

export function liveButtonLabel(
  session: { name: string | null; agentName: string | null } | null,
  hasAgentStarted: boolean
) {
  if (!session) return MD_BUILDER_COPY.live.button;
  const label = sessionLabel(session);
  return hasAgentStarted
    ? MD_BUILDER_COPY.live.buttonConnected(label)
    : MD_BUILDER_COPY.live.buttonWaiting(label);
}

export function timeSince(iso: string, now: number) {
  const elapsed = now - Date.parse(iso);
  if (!Number.isFinite(elapsed) || elapsed < MINUTE_MS) return MD_BUILDER_COPY.fragments.justNow;
  const unit = TIME_UNITS.find((candidate) => elapsed >= candidate.ms) ?? TIME_UNITS[2];
  return MD_BUILDER_COPY.fragments.timeAgo(`${Math.floor(elapsed / unit.ms)}${unit.suffix}`);
}

export function sessionHostLabel(hostKind: string, hostApp: string | null) {
  if (hostKind === "background") return MD_BUILDER_COPY.live.hostBackground;
  if (hostKind === "terminal") {
    return hostApp
      ? MD_BUILDER_COPY.live.hostAppTerminal(hostApp)
      : MD_BUILDER_COPY.live.hostTerminal;
  }
  return null;
}

export function shortenHomeFolder(path: string) {
  return path.replace(HOME_FOLDER, "~");
}

export function formatNoteTime(at: string | null) {
  const date = at ? new Date(at) : null;
  if (!date || Number.isNaN(date.getTime())) return null;
  return {
    short: date.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }),
    full: date.toLocaleString(undefined, { dateStyle: "full", timeStyle: "medium" }),
  };
}

export function isCommentShortcut(event: KeyboardEvent) {
  return (
    hasModKey(event) &&
    !event.shiftKey &&
    !event.altKey &&
    event.key === COMMENT_SHORTCUT.key
  );
}

export function isSubmitShortcut(event: {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
}) {
  return event.key === "Enter" && (event.metaKey || event.ctrlKey);
}

const URL_SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*:|^\/\/|^#/i;

function folderOf(path: string) {
  return path.slice(0, path.lastIndexOf("/")) || "/";
}

function normalizePath(path: string) {
  const segments: string[] = [];
  for (const segment of path.split("/")) {
    if (segment === "" || segment === ".") continue;
    if (segment === "..") segments.pop();
    else segments.push(segment);
  }
  return `/${segments.join("/")}`;
}

export function resolveImageSource(documentPath: string, source: string) {
  if (!source || URL_SCHEME_PATTERN.test(source)) return null;
  let decoded = source;
  try {
    decoded = decodeURI(source);
  } catch {
    return null;
  }
  return normalizePath(decoded.startsWith("/") ? decoded : `${folderOf(documentPath)}/${decoded}`);
}

export function relativeImagePath(documentPath: string, imagePath: string) {
  const from = normalizePath(folderOf(documentPath)).split("/").filter(Boolean);
  const to = normalizePath(imagePath).split("/").filter(Boolean);
  let shared = 0;
  while (shared < from.length && shared < to.length - 1 && from[shared] === to[shared]) shared++;
  const steps = [...from.slice(shared).map(() => ".."), ...to.slice(shared)];
  return steps.map((step) => encodeURIComponent(step).replace(/%2F/g, "/")).join("/");
}

export function imageMarkdown(alt: string, path: string) {
  return `![${alt}](${path})`;
}

export function describeThreads(newThreadCount: number, commentCount: number) {
  if (newThreadCount > 0) return MD_BUILDER_COPY.newThreadCount(newThreadCount);
  if (commentCount > 0) return MD_BUILDER_COPY.commentCount(commentCount);
  return null;
}
