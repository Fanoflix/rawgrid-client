import type { ChangeEvent, DragEvent } from "react";
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { redo, undo } from "@codemirror/commands";
import { EditorSelection } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";

import { COMMON_COPY } from "@/copy/common";
import { MD_BUILDER_COPY } from "@/copy/md-builder";
import { MD_BUILDER_AGENT_COPY } from "@/copy/md-builder-agent";
import type {
  ClientMcpCallResult,
  ClientMcpImage,
  ClientMcpLocated,
  ClientMcpLocateRequest,
  ClientMcpSession,
} from "@/lib/client-mcp";
import {
  getFileTabId,
  readFileTab,
  scopedToolKey,
  takeFileLaunch,
  updateFileTab,
} from "@/lib/file-tab";
import { useReportToolStatus } from "@/lib/tool-status";
import { useFont } from "@/lib/use-font";
import { useToolState } from "@/lib/use-tool-state";
import { syncText } from "@/tools/md-builder/editor/document-editor";
import type { BoxWithin } from "@/tools/md-builder/editor/geometry";
import {
  DEFAULT_DOCUMENT_NAME,
  AGENT_STATUS_MAX_LENGTH,
  CANCEL_SHORTCUT,
  LIVE_TOOL_NAMES,
  MD_BUILDER_CONFIG,
  PASTED_DOCUMENT_NAME,
} from "@/tools/md-builder/lib/constants";
import type { ReviewComment } from "@/tools/md-builder/lib/critic-markup";
import {
  containsCriticMarkup,
  exportCriticMarkup,
  overlapsComment,
  parseCriticMarkup,
  sortComments,
} from "@/tools/md-builder/lib/critic-markup";
import type { LoadedFile } from "@/tools/md-builder/lib/file-access";
import {
  downloadMarkdown,
  droppedFileHandle,
  hasFileSystemAccess,
  hasHandlePermission,
  lastModifiedOf,
  pickMarkdownFile,
  pickSaveLocation,
  readFile,
  readHandle,
  recallHandle,
  rememberHandle,
  requestHandlePermission,
  writeHandle,
} from "@/tools/md-builder/lib/file-access";
import type {
  AgentCall,
  DroppedOp,
  LiveLog,
  ReviewDocument,
  UserOp,
} from "@/tools/md-builder/lib/live-sync";
import {
  addedNoteKeys,
  addPendingOp,
  agentCallFrom,
  applyAgentCall,
  applyUserOp,
  carryNoteKeys,
  clashesWithTyping,
  documentSnapshot,
  emptyLog,
  eventForAgent,
  imageRequestFrom,
  mapPendingThroughChange,
  needsAgent,
  noteKeyFor,
  parseThreadKey,
  publishUserChanges,
  rebasePending,
  rejectionMessage,
  reopenRange,
  threadNoteKeys,
  userEventsSince,
  withNoteTime,
  attentionFrom,
  unansweredThreadSeqs,
  unreadReplySeqs,
} from "@/tools/md-builder/lib/live-sync";
import type { OutlineEntry } from "@/tools/md-builder/lib/document-outline";
import { documentOutline } from "@/tools/md-builder/lib/document-outline";
import { imageSources } from "@/tools/md-builder/lib/links";
import type { SourceChange } from "@/tools/md-builder/lib/source-change";
import { mapPosition, touchesChange } from "@/tools/md-builder/lib/source-change";
import type { DiffMarks } from "@/tools/md-builder/lib/source-diff";
import type { TextEdit, TextRange } from "@/tools/md-builder/lib/text-edit";
import type { DocumentFind } from "@/tools/md-builder/lib/use-document-find";
import { useDocumentFind } from "@/tools/md-builder/lib/use-document-find";
import { useLiveMode } from "@/tools/md-builder/lib/use-live-mode";
import { useSourceDiff } from "@/tools/md-builder/lib/use-source-diff";
import {
  agentBriefFor,
  agentGuide,
  describeThreads,
  firstLineOf,
  imageMarkdown,
  isCommentShortcut,
  relativeImagePath,
  resolveImageSource,
} from "@/tools/md-builder/lib/utils";

export interface PendingSelection {
  range: TextRange;
  anchor: BoxWithin;
}

export interface CommentComposer extends PendingSelection {
  quote: string;
}

export interface EditHistory {
  canUndo: boolean;
  canRedo: boolean;
}

export interface Confirmation {
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
}

export type MdBuilderView = "document" | "paste";

export type SidebarTab = "comments" | "resolved";

export interface ResolvedThread {
  key: string;
  documentName: string;
  quote: string;
  notes: string[];
  resolvedAt: number;
}

export interface ResolvedThreadView extends ResolvedThread {
  canReopen: boolean;
}

export interface AgentStatus {
  isWorking: boolean;
  text: string;
  threadId: number | null;
}

export interface IncomingNote {
  threadId: number;
  tick: number;
}

export interface MdBuilderState {
  name: string;
  source: string;
  comments: ReviewComment[];
  documentId: number;
  diffMarks: DiffMarks;
  imageUrls: ReadonlyMap<string, string>;
  hasDocument: boolean;
  hasHandle: boolean;
  canSave: boolean;
  hasFileSystemAccess: boolean;
  rememberedName: string | null;
  isDirty: boolean;
  isStale: boolean;
  isDragging: boolean;
  isReady: boolean;
  view: MdBuilderView;
  activeCommentId: number | null;
  pendingSelection: PendingSelection | null;
  composer: CommentComposer | null;
  confirmation: Confirmation | null;
  notice: string | null;
  isCopied: boolean;
  fontSize: number;
  isCommentsCollapsed: boolean;
  hoveredCommentId: number | null;
  focusTick: number;
  newNoteKeys: ReadonlySet<string>;
  newThreadIds: number[];
  droppedNotes: DroppedOp[];
  sidebarTab: SidebarTab;
  resolvedThreads: ResolvedThreadView[];
  incomingNote: IncomingNote | null;
  agentStatus: AgentStatus | null;
  isAgentAway: boolean;
  pendingAgentReplies: Record<number, string>;
  documentPath: string | null;
  hasLastDiff: boolean;
  isFlashingDiff: boolean;
  diffFlashId: number;
  isShowingLastDiff: boolean;
  find: DocumentFind;
  canUndo: boolean;
  canRedo: boolean;
  outline: OutlineEntry[];
  isOutlineOpen: boolean;
  isOutlinePopoverOpen: boolean;
}

interface LiveFiles {
  canReadFiles: boolean;
  locateDocument: (request: ClientMcpLocateRequest) => Promise<ClientMcpLocated>;
  readImage: (path: string, includeData: boolean) => Promise<ClientMcpImage>;
}

interface SyncState {
  published: ReviewDocument | null;
  pending: UserOp[];
  log: LiveLog;
}

interface LoadOptions {
  isRefresh: boolean;
}

const EMPTY_DOCUMENT: ReviewDocument = {
  name: DEFAULT_DOCUMENT_NAME,
  source: "",
  comments: [],
  nextId: 1,
  isOpen: false,
};

const NO_HISTORY: EditHistory = { canUndo: false, canRedo: false };
const NOTICE_MS = 3200;
const PAGE_LOAD_SEQ = Date.now();
const NO_KEYS: string[] = [];
const NO_RESOLVED: ResolvedThread[] = [];
const MAX_RESOLVED = 300;

const WINDOWS_LINE_ENDING = "\r\n";

function documentFromMarkdown(text: string, name: string, firstId = 1): ReviewDocument {
  const parsed = parseCriticMarkup(text.replace(/\r\n?/g, "\n"));
  return {
    name,
    isOpen: true,
    lineEnding: text.includes(WINDOWS_LINE_ENDING) ? WINDOWS_LINE_ENDING : undefined,
    source: parsed.source,
    comments: parsed.comments.map((comment, index) => ({
      ...comment,
      id: firstId + index,
    })),
    nextId: firstId + parsed.comments.length,
  };
}

function fileTextOf({ source, comments, lineEnding }: ReviewDocument) {
  const text = exportCriticMarkup(source, comments);
  return lineEnding ? text.replace(/\n/g, lineEnding) : text;
}

function serializeFlag(value: boolean) {
  return value ? "1" : "0";
}

function deserializeFlag(raw: string) {
  return raw === "1";
}

function serializeKeys(keys: string[]) {
  return JSON.stringify(keys);
}

const NOT_LOCATED: ClientMcpLocated = { path: null, candidates: [] };
const NO_PATHS: Record<string, string> = {};
const MAX_REMEMBERED_PATHS = 50;

function documentKey(name: string, firstLine: string) {
  return `${name}\n${firstLine}`;
}

function serializePaths(paths: Record<string, string>) {
  return JSON.stringify(paths);
}

function deserializePaths(raw: string) {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return NO_PATHS;
    return Object.fromEntries(
      Object.entries(parsed).filter((entry): entry is [string, string] => typeof entry[1] === "string")
    );
  } catch {
    return NO_PATHS;
  }
}

function deserializeKeys(raw: string) {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((key): key is string => typeof key === "string") : [];
  } catch {
    return [];
  }
}

function serializeResolved(threads: ResolvedThread[]) {
  return JSON.stringify(threads);
}

function isResolvedThread(value: unknown): value is ResolvedThread {
  if (!value || typeof value !== "object") return false;
  const thread = value as Record<string, unknown>;
  return (
    typeof thread.key === "string" &&
    typeof thread.documentName === "string" &&
    typeof thread.quote === "string" &&
    typeof thread.resolvedAt === "number" &&
    Array.isArray(thread.notes) &&
    thread.notes.every((note) => typeof note === "string")
  );
}

function deserializeResolved(raw: string) {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isResolvedThread) : [];
  } catch {
    return [];
  }
}

function serializeDocument(reviewDoc: ReviewDocument) {
  return JSON.stringify({
    name: reviewDoc.name,
    markdown: fileTextOf(reviewDoc),
    isOpen: reviewDoc.isOpen,
  });
}

function deserializeDocument(raw: string): ReviewDocument {
  try {
    const parsed = JSON.parse(raw) as { name?: string; markdown?: string; isOpen?: boolean };
    if (typeof parsed?.markdown !== "string") return { ...EMPTY_DOCUMENT };
    if (!parsed.markdown && !parsed.isOpen) return { ...EMPTY_DOCUMENT };
    return documentFromMarkdown(
      parsed.markdown,
      parsed.name || DEFAULT_DOCUMENT_NAME
    );
  } catch {
    return { ...EMPTY_DOCUMENT };
  }
}

function currentNoteTime() {
  return new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
}

function clampSeconds(value: unknown) {
  const seconds = typeof value === "number" ? value : MD_BUILDER_CONFIG.waitDefaultSeconds;
  return Math.min(MD_BUILDER_CONFIG.waitMaxSeconds, Math.max(1, Math.round(seconds)));
}

function isDocumentOpen(reviewDoc: ReviewDocument) {
  return reviewDoc.isOpen ?? reviewDoc.source.length > 0;
}

function touchesRange(range: TextRange, change: SourceChange) {
  return touchesChange(range.start, range.end, change);
}

export function useMdBuilder() {
  const [fileTabId] = useState(getFileTabId);
  const [canReconnect, setCanReconnect] = useState(fileTabId === null);
  const [needsFileAccess, setNeedsFileAccess] = useState(false);
  const initialValue = useMemo(() => ({ ...EMPTY_DOCUMENT }), []);
  const {
    value: reviewDoc,
    setValue: setReviewDoc,
    isReady,
  } = useToolState<ReviewDocument>({
    tool: scopedToolKey("md-builder", fileTabId),
    initialValue,
    serialize: serializeDocument,
    deserialize: deserializeDocument,
  });
  const {
    value: newNoteKeyList,
    setValue: setNewNoteKeyList,
    isReady: areNewNotesReady,
  } = useToolState<string[]>({
    tool: scopedToolKey("md-builder:new-notes", fileTabId),
    initialValue: NO_KEYS,
    serialize: serializeKeys,
    deserialize: deserializeKeys,
  });
  const { value: resolvedList, setValue: setResolvedList } = useToolState<ResolvedThread[]>({
    tool: scopedToolKey("md-builder:resolved", fileTabId),
    initialValue: NO_RESOLVED,
    serialize: serializeResolved,
    deserialize: deserializeResolved,
  });
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>("comments");
  const [incomingNote, setIncomingNote] = useState<IncomingNote | null>(null);
  const [agentStatus, setAgentStatus] = useState<AgentStatus | null>(null);
  const [isAgentAway, setIsAgentAway] = useState(false);
  const [agentReadSeq, setAgentReadSeq] = useState<number | null>(null);
  const activeAgentCallsRef = useRef(0);
  const agentAwayTimerRef = useRef<number | null>(null);
  const [pendingReplySeqs, setPendingReplySeqs] = useState<Record<number, number>>({});
  const isLiveRef = useRef(false);
  const [documentPath, setDocumentPath] = useState<string | null>(null);
  const documentPathRef = useRef<string | null>(null);
  const [imageUrlsByPath, setImageUrlsByPath] = useState<Record<string, string>>({});
  const requestedImagesRef = useRef(new Set<string>());
  const liveFilesRef = useRef<LiveFiles | null>(null);
  const canWakeRef = useRef(false);
  const waitingSinceRef = useRef<string | null>(null);
  const { value: rememberedPaths, setValue: setRememberedPaths } = useToolState<Record<string, string>>({
    tool: "md-builder:document-paths",
    initialValue: NO_PATHS,
    serialize: serializePaths,
    deserialize: deserializePaths,
  });
  const rememberedPathsRef = useRef(rememberedPaths);

  const [handle, setHandle] = useState<FileSystemFileHandle | null>(null);
  const [lastModified, setLastModified] = useState(0);
  const [rememberedHandle, setRememberedHandle] =
    useState<FileSystemFileHandle | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [isStale, setIsStale] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [view, setView] = useState<MdBuilderView>("document");
  const [activeCommentId, setActiveCommentId] = useState<number | null>(null);
  const [pendingSelection, setPendingSelection] =
    useState<PendingSelection | null>(null);
  const [composer, setComposer] = useState<CommentComposer | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isCopied, setIsCopied] = useState(false);
  const [droppedNotes, setDroppedNotes] = useState<DroppedOp[]>([]);
  const copiedTimerRef = useRef<number | null>(null);
  const { value: isCommentsCollapsed, setValue: setIsCommentsCollapsed } =
    useToolState<boolean>({
      tool: "md-builder:comments-collapsed",
      initialValue: false,
      serialize: serializeFlag,
      deserialize: deserializeFlag,
    });
  const [hoveredCommentId, setHoveredCommentId] = useState<number | null>(
    null
  );
  const [focusTick, setFocusTick] = useState(0);
  const { value: isOutlineOpen, setValue: setIsOutlineOpen } = useToolState<boolean>({
    tool: "md-builder:outline",
    initialValue: true,
    serialize: serializeFlag,
    deserialize: deserializeFlag,
  });
  const [isOutlinePopoverOpen, setIsOutlinePopoverOpen] = useState(false);
  const [history, setHistory] = useState<EditHistory>(NO_HISTORY);
  const [documentId, setDocumentId] = useState(0);
  const replyDraftsRef = useRef(new Map<string, string>());
  const toolRef = useRef<HTMLDivElement | null>(null);

  const documentRef = useRef<HTMLDivElement | null>(null);
  const editorRef = useRef<EditorView | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragCounterRef = useRef(0);
  const noticeTimerRef = useRef<number | null>(null);

  const viewRef = useRef<ReviewDocument>(reviewDoc);
  const isViewOwnedRef = useRef(false);
  const typingTimerRef = useRef<number | null>(null);
  const handleRef = useRef<FileSystemFileHandle | null>(null);
  const lastModifiedRef = useRef(0);
  const composerRef = useRef<CommentComposer | null>(null);
  const syncRef = useRef<SyncState>({
    published: null,
    pending: [],
    log: emptyLog(PAGE_LOAD_SEQ),
  });
  const waitersRef = useRef(new Set<() => void>());
  const diskWriteRef = useRef<Promise<void>>(Promise.resolve());

  useLayoutEffect(() => {
    if (!isViewOwnedRef.current) viewRef.current = reviewDoc;
    handleRef.current = handle;
    lastModifiedRef.current = lastModified;
    composerRef.current = composer;
    documentPathRef.current = documentPath;
    rememberedPathsRef.current = rememberedPaths;
  });

  const { fontSize, increaseFont, decreaseFont } = useFont({
    tool: "md-builder",
    defaultSize: MD_BUILDER_CONFIG.defaultFontSize,
    minSize: MD_BUILDER_CONFIG.minFontSize,
    maxSize: MD_BUILDER_CONFIG.maxFontSize,
  });

  const {
    diffMarks,
    hasLastDiff,
    isFlashing: isFlashingDiff,
    flashId: diffFlashId,
    isShowingLastDiff,
    recordChange,
    recordReload,
    carryTextEdit,
    endTurn,
    resetDiffs,
    toggleLastDiff,
  } = useSourceDiff();

  const imageList = imageSources(reviewDoc.source).join("\n");
  const documentImages = useMemo(() => imageList.split("\n").filter(Boolean), [imageList]);
  const imageUrls = useMemo(() => {
    const urls = new Map<string, string>();
    if (!documentPath) return urls;
    for (const source of documentImages) {
      const path = resolveImageSource(documentPath, source);
      const url = path === null ? undefined : imageUrlsByPath[path];
      if (url) urls.set(source, url);
    }
    return urls;
  }, [documentImages, documentPath, imageUrlsByPath]);

  const hasDocument = isDocumentOpen(reviewDoc);
  const outlinedSource = useDeferredValue(reviewDoc.source);
  const outline = useMemo(() => documentOutline(outlinedSource), [outlinedSource]);
  const find = useDocumentFind(editorRef, reviewDoc.source);

  const newNoteKeys = useMemo(() => new Set(newNoteKeyList), [newNoteKeyList]);
  const sortedComments = useMemo(
    () => sortComments(reviewDoc.comments),
    [reviewDoc.comments]
  );
  const newThreadIds = useMemo(
    () =>
      sortedComments
        .filter((comment) =>
          comment.notes.some((_, index) =>
            newNoteKeys.has(noteKeyFor(reviewDoc.source, comment, index))
          )
        )
        .map((comment) => comment.id),
    [sortedComments, newNoteKeys, reviewDoc.source]
  );

  const resolvedThreads = useMemo(
    () =>
      resolvedList
        .filter((thread) => thread.documentName === reviewDoc.name)
        .sort((first, second) => second.resolvedAt - first.resolvedAt)
        .map((thread) => ({
          ...thread,
          canReopen: reopenRange(reviewDoc, thread.quote) !== null,
        })),
    [resolvedList, reviewDoc]
  );

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(
      () => setNotice(null),
      NOTICE_MS
    );
  }, []);

  const showDocument = useCallback(
    (next: ReviewDocument) => {
      isViewOwnedRef.current = true;
      viewRef.current = next;
      setReviewDoc(next);
    },
    [setReviewDoc]
  );

  const showDocumentInEditor = useCallback(
    (next: ReviewDocument) => {
      showDocument(next);
      if (editorRef.current) syncText(editorRef.current, next.source);
    },
    [showDocument]
  );

  const clearTypingTimer = useCallback(() => {
    if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = null;
  }, []);

  const resetSync = useCallback(() => {
    const { log } = syncRef.current;
    syncRef.current = {
      published: null,
      pending: [],
      log: { ...emptyLog(log.firstSeq), seq: log.seq },
    };
    clearTypingTimer();
    setIsDirty(false);
    setDroppedNotes([]);
  }, [clearTypingTimer]);

  useEffect(() => {
    if (!hasFileSystemAccess || fileTabId !== null) return;
    let isMounted = true;
    recallHandle().then((recalled) => {
      if (isMounted) setRememberedHandle(recalled);
    });
    return () => {
      isMounted = false;
    };
  }, [fileTabId]);

  const keepHandle = useCallback(
    (kept: FileSystemFileHandle) => {
      setRememberedHandle(kept);
      void rememberHandle(kept);
      if (fileTabId !== null) void updateFileTab(fileTabId, { handle: kept });
    },
    [fileTabId]
  );

  const loadDocument = useCallback(
    (loaded: LoadedFile, options: LoadOptions = { isRefresh: false }) => {
      const previous = viewRef.current;
      const next = documentFromMarkdown(
        loaded.text,
        loaded.name,
        options.isRefresh ? previous.nextId : 1
      );
      if (options.isRefresh) {
        recordReload(previous.source, next.source);
        showDocumentInEditor(next);
      } else {
        resetDiffs();
        showDocument(next);
        setDocumentId((current) => current + 1);
        setHistory(NO_HISTORY);
      }
      setNewNoteKeyList((current) =>
        options.isRefresh ? [...new Set([...current, ...addedNoteKeys(previous, next)])] : NO_KEYS
      );
      resetSync();
      setHandle(loaded.handle);
      setLastModified(loaded.lastModified);
      setIsStale(false);
      setActiveCommentId(null);
      setComposer(null);
      setPendingSelection(null);
      setView("document");
      if (!options.isRefresh) setDocumentPath(null);
      if (loaded.handle) keepHandle(loaded.handle);
    },
    [keepHandle, recordReload, resetDiffs, resetSync, setNewNoteKeyList, showDocument, showDocumentInEditor]
  );

  const openHandle = useCallback(
    async (nextHandle: FileSystemFileHandle, options?: LoadOptions) => {
      try {
        loadDocument(await readHandle(nextHandle), options);
      } catch {
        showNotice(MD_BUILDER_COPY.loadError);
      }
    },
    [loadDocument, showNotice]
  );

  const openCopy = useCallback(
    async (file: File) => {
      try {
        loadDocument(await readFile(file));
      } catch {
        showNotice(MD_BUILDER_COPY.loadError);
      }
    },
    [loadDocument, showNotice]
  );

  const guardUnsaved = useCallback(
    (action: () => void, confirmLabel: string) => {
      if (!isDirty) {
        action();
        return;
      }
      setConfirmation({
        message: MD_BUILDER_COPY.discardPrompt,
        confirmLabel,
        onConfirm: action,
      });
    },
    [isDirty]
  );

  const pickAndOpen = useCallback(async () => {
    if (!hasFileSystemAccess) {
      fileInputRef.current?.click();
      return;
    }
    try {
      const picked = await pickMarkdownFile();
      if (picked) await openHandle(picked);
    } catch {
      fileInputRef.current?.click();
    }
  }, [openHandle]);

  function openFile() {
    guardUnsaved(() => void pickAndOpen(), MD_BUILDER_COPY.open);
  }

  const uploadFile = useCallback(() => {
    guardUnsaved(() => fileInputRef.current?.click(), MD_BUILDER_COPY.upload);
  }, [guardUnsaved]);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) void openCopy(file);
    event.target.value = "";
  }

  function reopenRemembered() {
    if (!rememberedHandle) return;
    guardUnsaved(async () => {
      try {
        if (!(await requestHandlePermission(rememberedHandle))) {
          showNotice(MD_BUILDER_COPY.permissionError);
          return;
        }
        if (needsFileAccess) {
          setNeedsFileAccess(false);
          return;
        }
        await openHandle(rememberedHandle);
      } catch {
        showNotice(MD_BUILDER_COPY.loadError);
      }
    }, MD_BUILDER_COPY.reopenFile);
  }

  const refresh = useCallback(() => {
    if (!handle) return;
    guardUnsaved(
      () => void openHandle(handle, { isRefresh: true }),
      MD_BUILDER_COPY.refresh
    );
  }, [guardUnsaved, handle, openHandle]);

  const exportedMarkdown = useCallback(() => fileTextOf(viewRef.current), []);

  const publish = useCallback(() => {
    clearTypingTimer();
    const sync = syncRef.current;
    if (!sync.pending.length) {
      setIsDirty(false);
      return;
    }
    const published = sync.published ?? viewRef.current;
    const log = publishUserChanges(published, viewRef.current, sync.log, sync.pending);
    syncRef.current = { published: null, pending: [], log };
    if (isLiveRef.current) {
      const awaitingReply = log.events.filter(
        (event) =>
          event.seq > sync.log.seq &&
          event.actor === "user" &&
          event.threadId !== null &&
          (event.type === "comment" || event.type === "reply" || event.type === "edit-note")
      );
      if (awaitingReply.length) {
        setPendingReplySeqs((current) => {
          const next = { ...current };
          awaitingReply.forEach((event) => {
            next[event.threadId as number] = event.seq;
          });
          return next;
        });
      }
    }
    setIsDirty(false);
    if (log.events.some((event) => event.seq > sync.log.seq && needsAgent(event))) {
      waitersRef.current.forEach((wake) => wake());
    }
  }, [clearTypingTimer]);

  const writeTo = useCallback(
    async (target: FileSystemFileHandle) => {
      try {
        const modified = await writeHandle(target, exportedMarkdown());
        publish();
        setHandle(target);
        setLastModified(modified);
        setIsStale(false);
        keepHandle(target);
        if (viewRef.current.name !== target.name) {
          showDocument({ ...viewRef.current, name: target.name });
        }
        showNotice(MD_BUILDER_COPY.saved);
      } catch {
        showNotice(MD_BUILDER_COPY.saveError);
      }
    },
    [exportedMarkdown, keepHandle, publish, showDocument, showNotice]
  );

  const queueDiskWrite = useCallback(() => {
    const target = handleRef.current;
    if (!target) return;
    diskWriteRef.current = diskWriteRef.current
      .then(async () => {
        const onDisk = await lastModifiedOf(target);
        if (onDisk !== null && onDisk !== lastModifiedRef.current) {
          setIsStale(true);
          setIsDirty(true);
          return;
        }
        const modified = await writeHandle(
          target,
          fileTextOf(syncRef.current.published ?? viewRef.current)
        );
        lastModifiedRef.current = modified;
        setLastModified(modified);
      })
      .catch(() => showNotice(MD_BUILDER_COPY.saveError));
  }, [showNotice]);

  const publishTyping = useCallback(() => {
    publish();
    queueDiskWrite();
  }, [publish, queueDiskWrite]);

  const applyAgentChange = useCallback(
    (call: AgentCall): ClientMcpCallResult => {
      const sync = syncRef.current;
      const published = sync.published ?? viewRef.current;
      const outcome = applyAgentCall(published, sync.log, call, currentNoteTime());
      if (!outcome.ok) return { ok: false, error: outcome.message };
      const openComposer = composerRef.current;
      const isEditingChangedText =
        outcome.change !== null &&
        (clashesWithTyping(sync.pending, outcome.change) ||
          (openComposer !== null && touchesRange(openComposer.range, outcome.change)));
      if (isEditingChangedText) {
        publishTyping();
        return { ok: false, error: rejectionMessage("user_editing") };
      }

      let pending = sync.pending;
      const dropped: DroppedOp[] = [];
      if (outcome.change) {
        const mapped = mapPendingThroughChange(pending, outcome.change);
        pending = mapped.pending;
        dropped.push(...mapped.dropped);
      }
      const rebased = rebasePending(outcome.published, pending);
      dropped.push(...rebased.dropped);
      syncRef.current = {
        published: rebased.pending.length ? outcome.published : null,
        pending: rebased.pending,
        log: outcome.log,
      };
      const sourceBefore = viewRef.current.source;
      showDocumentInEditor(rebased.view);
      recordChange(sourceBefore, rebased.view.source);
      const isTypingQueued = typingTimerRef.current !== null;
      setIsDirty(rebased.pending.length > 0 && !isTypingQueued);
      if (dropped.length) setDroppedNotes((current) => [...current, ...dropped]);
      if (rebased.idRemap.size) {
        setActiveCommentId((current) =>
          current === null ? current : rebased.idRemap.get(current) ?? current
        );
      }

      const change = outcome.change;
      if (change && openComposer) {
        const start = mapPosition(openComposer.range.start, change);
        const end = mapPosition(openComposer.range.end, change);
        if (start !== null && end !== null) {
          setComposer({ ...openComposer, range: { start, end } });
        }
      }
      if (change) setPendingSelection(null);

      const thread =
        outcome.threadId === null
          ? undefined
          : outcome.published.comments.find((comment) => comment.id === outcome.threadId);
      if (thread) {
        setIncomingNote((current) => ({
          threadId: thread.id,
          tick: (current?.tick ?? 0) + 1,
        }));
      }
      if (thread && call.tool === "reply") {
        setPendingReplySeqs((current) => {
          if (!(thread.id in current)) return current;
          const next = { ...current };
          delete next[thread.id];
          return next;
        });
      }
      if (thread && (call.tool === "reply" || call.tool === "comment")) {
        const key = noteKeyFor(outcome.published.source, thread, thread.notes.length - 1);
        setNewNoteKeyList((current) => (current.includes(key) ? current : [...current, key]));
      }

      queueDiskWrite();
      return {
        ok: true,
        value: {
          applied: call.tool,
          seq: outcome.log.seq,
          threadId: outcome.threadId === null ? null : `t${outcome.threadId}`,
          ...(call.tool === "add_image" ? { markdown: call.markdown } : {}),
        },
      };
    },
    [publishTyping, queueDiskWrite, recordChange, setNewNoteKeyList, showDocumentInEditor]
  );

  const waitForActivity = useCallback(
    async (args: Record<string, unknown>): Promise<ClientMcpCallResult> => {
      const sinceSeq =
        typeof args.sinceSeq === "number" ? args.sinceSeq : syncRef.current.log.seq;
      const timeoutMs = clampSeconds(args.timeoutSeconds) * 1000;
      if (sinceSeq < syncRef.current.log.firstSeq) {
        return {
          ok: true,
          value: {
            seq: syncRef.current.log.seq,
            reloaded: true,
            note: MD_BUILDER_AGENT_COPY.reloaded,
            events: [],
          },
        };
      }
      const eventsNow = () => userEventsSince(syncRef.current.log, sinceSeq);

      let timedOut = false;
      if (!eventsNow().some(needsAgent)) {
        timedOut = await new Promise<boolean>((resolve) => {
          const timer = window.setTimeout(() => {
            waitersRef.current.delete(wake);
            resolve(true);
          }, timeoutMs);
          function wake() {
            window.clearTimeout(timer);
            waitersRef.current.delete(wake);
            resolve(false);
          }
          waitersRef.current.add(wake);
        });
      }
      return {
        ok: true,
        value: {
          seq: syncRef.current.log.seq,
          timedOut,
          events: eventsNow().map(eventForAgent),
        },
      };
    },
    []
  );

  const locateDocument = useCallback(
    async (agentHint?: string) => {
      const files = liveFilesRef.current;
      if (!files?.canReadFiles) return NOT_LOCATED;
      const published = syncRef.current.published ?? viewRef.current;
      const firstLine = firstLineOf(exportCriticMarkup(published.source, published.comments), Infinity);
      const key = documentKey(published.name, firstLine);
      const located = await files.locateDocument({
        name: published.name,
        firstLine,
        hint: agentHint ?? rememberedPathsRef.current[key],
      });
      const { path } = located;
      if (!path) return located;
      documentPathRef.current = path;
      setDocumentPath(path);
      if (agentHint) {
        setRememberedPaths((current) =>
          Object.fromEntries([...Object.entries(current).filter(([saved]) => saved !== key), [key, path]].slice(-MAX_REMEMBERED_PATHS))
        );
      }
      return located;
    },
    [setRememberedPaths]
  );

  const addImage = useCallback(
    async (args: Record<string, unknown>): Promise<ClientMcpCallResult> => {
      const request = imageRequestFrom(args);
      if (typeof request === "string") return { ok: false, error: request };
      const files = liveFilesRef.current;
      if (!files) return { ok: false, error: rejectionMessage("not_connected") };
      if (!files.canReadFiles) return { ok: false, error: rejectionMessage("bridge_outdated") };
      const hinted = request.documentPath ? await locateDocument(request.documentPath) : NOT_LOCATED;
      const searched = hinted.path || documentPathRef.current ? NOT_LOCATED : await locateDocument();
      const located = hinted.path ?? documentPathRef.current ?? searched.path;
      if (!located && searched.candidates.length > 1) {
        return {
          ok: false,
          error: `${rejectionMessage("document_ambiguous")} ${searched.candidates.join(", ")}`,
        };
      }
      if (!located) return { ok: false, error: rejectionMessage("document_not_found") };
      const image = await files.readImage(request.path, false);
      if (!image.ok) return { ok: false, error: rejectionMessage(image.reason) };
      const markdown = imageMarkdown(request.alt, relativeImagePath(located, image.path));
      return applyAgentChange({ tool: "add_image", after: request.after, markdown });
    },
    [applyAgentChange, locateDocument]
  );

  const respondToAgent = useCallback(
    async (tool: string, args: Record<string, unknown>): Promise<ClientMcpCallResult> => {
      if (!isDocumentOpen(viewRef.current)) return { ok: false, error: MD_BUILDER_AGENT_COPY.noDocument };
      if (tool === LIVE_TOOL_NAMES.setStatus) {
        const text = typeof args.text === "string" ? args.text.trim() : "";
        const threadId =
          typeof args.threadId === "string" ? parseThreadKey(args.threadId) : null;
        setAgentStatus({
          isWorking: true,
          text: text.slice(0, AGENT_STATUS_MAX_LENGTH) || MD_BUILDER_COPY.agentThinking,
          threadId,
        });
        return { ok: true, value: { shown: true } };
      }
      if (tool === LIVE_TOOL_NAMES.waitForActivity) {
        const sinceSeq =
          typeof args.sinceSeq === "number" ? args.sinceSeq : syncRef.current.log.seq;
        setPendingReplySeqs((current) => unreadReplySeqs(current, sinceSeq));
        endTurn();
        setAgentStatus({ isWorking: false, text: MD_BUILDER_COPY.agentWaiting, threadId: null });
        const result = await waitForActivity(args);
        const value = result.ok ? (result.value as { seq: number; timedOut?: boolean; events?: unknown[] }) : null;
        if (value?.events?.length) setAgentReadSeq(value.seq);
        if (value?.events?.length && !value.timedOut) {
          setAgentStatus({ isWorking: true, text: MD_BUILDER_COPY.agentThinking, threadId: null });
        }
        return result;
      }
      setAgentStatus((current) =>
        current?.isWorking
          ? current
          : { isWorking: true, text: MD_BUILDER_COPY.agentThinking, threadId: null }
      );
      if (tool === LIVE_TOOL_NAMES.getDocument) {
        const hint = typeof args.documentPath === "string" ? args.documentPath.trim() : "";
        if (hint) await locateDocument(hint);
        const sync = syncRef.current;
        setAgentReadSeq(sync.log.seq);
        return {
          ok: true,
          value: {
            guide: agentGuide(canWakeRef.current),
            ...documentSnapshot(sync.published ?? viewRef.current, sync.log, documentPathRef.current),
          },
        };
      }
      if (tool === LIVE_TOOL_NAMES.addImage) return addImage(args);
      const call = agentCallFrom(tool, args);
      if (typeof call === "string") return { ok: false, error: call };
      return applyAgentChange(call);
    },
    [addImage, applyAgentChange, endTurn, locateDocument, waitForActivity]
  );

  const clearAgentAwayTimer = useCallback(() => {
    if (agentAwayTimerRef.current) window.clearTimeout(agentAwayTimerRef.current);
    agentAwayTimerRef.current = null;
  }, []);

  const handleAgentCall = useCallback(
    async (tool: string, args: Record<string, unknown>): Promise<ClientMcpCallResult> => {
      activeAgentCallsRef.current += 1;
      clearAgentAwayTimer();
      setIsAgentAway(false);
      try {
        return await respondToAgent(tool, args);
      } finally {
        activeAgentCallsRef.current -= 1;
        if (activeAgentCallsRef.current === 0) {
          agentAwayTimerRef.current = window.setTimeout(
            () => setIsAgentAway(true),
            MD_BUILDER_CONFIG.agentAwayMs
          );
        }
      }
    },
    [clearAgentAwayTimer, respondToAgent]
  );

  useEffect(() => clearAgentAwayTimer, [clearAgentAwayTimer]);

  const attention = useMemo(
    () => attentionFrom(pendingReplySeqs, agentReadSeq),
    [agentReadSeq, pendingReplySeqs]
  );

  function showAgentWaiting() {
    endTurn();
    setIsAgentAway(false);
    setAgentStatus({ isWorking: false, text: MD_BUILDER_COPY.agentWaiting, threadId: null });
  }

  function followSession({ canWake, waitingSince }: ClientMcpSession) {
    canWakeRef.current = canWake;
    if (waitingSince === waitingSinceRef.current) return;
    waitingSinceRef.current = waitingSince;
    if (waitingSince !== null) {
      clearAgentAwayTimer();
      setPendingReplySeqs((current) => unreadReplySeqs(current, agentReadSeq));
      showAgentWaiting();
      return;
    }
    if (attention) {
      setAgentStatus({ isWorking: true, text: MD_BUILDER_COPY.agentReading, threadId: null });
    }
  }

  const live = useLiveMode({
    hasDocument,
    fileTabId,
    canReconnect,
    onCall: handleAgentCall,
    onSessionChange: followSession,
    onConnected: (session) => {
      clearAgentAwayTimer();
      setIsAgentAway(false);
      setAgentStatus(null);
      setAgentReadSeq(null);
      requestedImagesRef.current.clear();
      publish();
      setPendingReplySeqs(unansweredThreadSeqs(viewRef.current, syncRef.current.log.seq));
      canWakeRef.current = session.canWake;
      waitingSinceRef.current = session.waitingSince;
      if (session.canWake) showAgentWaiting();
      queueDiskWrite();
    },
  });
  const isLive = live.state.connected !== null;
  const {
    locateDocument: locateWithBridge,
    readImage,
    setAttention,
    setIsPanelOpen: setIsLivePanelOpen,
  } = live;

  useEffect(() => {
    if (isLive) setAttention(attention);
  }, [attention, isLive, setAttention]);

  async function connectToSession(session: ClientMcpSession) {
    if (handle) {
      const isAllowed = await requestHandlePermission(handle).catch(() => false);
      if (!isAllowed) showNotice(MD_BUILDER_COPY.permissionError);
      setCanReconnect(isAllowed || fileTabId === null);
    }
    live.connect(session);
  }

  const canOpenFileTab = isReady && areNewNotesReady;
  useEffect(() => {
    if (fileTabId === null || !canOpenFileTab || needsFileAccess) return;
    let isMounted = true;

    async function openFileTab(id: string) {
      const record = await readFileTab(id);
      if (!isMounted || !record) return;
      setRememberedHandle(record.handle);
      try {
        if (!(await hasHandlePermission(record.handle, "read"))) {
          if (isMounted) setNeedsFileAccess(true);
          return;
        }
        const loaded = await readHandle(record.handle);
        const isWritable = await hasHandlePermission(record.handle, "readwrite");
        if (!isMounted) return;
        const hasStoredDocument = isDocumentOpen(viewRef.current);
        if (record.unsavedSince !== null && hasStoredDocument) {
          setHandle(record.handle);
          setLastModified(record.unsavedSince);
          setIsStale(loaded.lastModified !== record.unsavedSince);
          setIsDirty(true);
        } else {
          loadDocument(loaded, { isRefresh: hasStoredDocument });
        }
        setCanReconnect(isWritable);
        if (takeFileLaunch()) setIsLivePanelOpen(true);
      } catch {
        if (isMounted && takeFileLaunch()) showNotice(MD_BUILDER_COPY.loadError);
      }
    }

    void openFileTab(fileTabId);
    return () => {
      isMounted = false;
    };
  }, [canOpenFileTab, fileTabId, loadDocument, needsFileAccess, setIsLivePanelOpen, showNotice]);

  useEffect(() => {
    if (!needsFileAccess || !rememberedHandle) return;
    const askForAccess = () => {
      requestHandlePermission(rememberedHandle)
        .then((isAllowed) => {
          if (isAllowed) setNeedsFileAccess(false);
          else showNotice(MD_BUILDER_COPY.permissionError);
        })
        .catch(() => showNotice(MD_BUILDER_COPY.permissionError));
    };
    document.addEventListener("click", askForAccess, { once: true, capture: true });
    return () => document.removeEventListener("click", askForAccess, { capture: true });
  }, [needsFileAccess, rememberedHandle, showNotice]);

  const hasHandle = handle !== null;
  useEffect(() => {
    if (fileTabId === null || !hasHandle) return;
    void updateFileTab(fileTabId, { unsavedSince: isDirty ? lastModified : null });
  }, [fileTabId, hasHandle, isDirty, lastModified]);

  useEffect(() => {
    if (fileTabId !== null && hasDocument) document.title = reviewDoc.name;
  }, [fileTabId, hasDocument, reviewDoc.name]);

  useLayoutEffect(() => {
    liveFilesRef.current = live.state.connected
      ? { canReadFiles: live.state.connected.canReadFiles, locateDocument: locateWithBridge, readImage }
      : null;
  });

  useEffect(() => {
    if (isLive && hasDocument && documentPath === null) void locateDocument();
  }, [documentPath, hasDocument, isLive, locateDocument, reviewDoc.name]);

  useEffect(() => {
    if (!isLive || !documentPath) return;
    for (const source of documentImages) {
      const path = resolveImageSource(documentPath, source);
      if (path === null || requestedImagesRef.current.has(path)) continue;
      requestedImagesRef.current.add(path);
      void readImage(path, true).then((image) => {
        if (!image.ok || !image.data) return;
        const bytes = Uint8Array.from(atob(image.data), (character) => character.charCodeAt(0));
        const url = URL.createObjectURL(new Blob([bytes], { type: image.mime }));
        setImageUrlsByPath((current) => ({ ...current, [path]: url }));
      });
    }
  }, [documentImages, documentPath, isLive, readImage]);

  const imageUrlsRef = useRef(imageUrlsByPath);
  useLayoutEffect(() => {
    imageUrlsRef.current = imageUrlsByPath;
  });
  useEffect(
    () => () => Object.values(imageUrlsRef.current).forEach((url) => URL.revokeObjectURL(url)),
    []
  );

  useLayoutEffect(() => {
    isLiveRef.current = isLive;
  });

  const pendingAgentReplies = useMemo(() => {
    if (!isLive || agentStatus === null) return {};
    return Object.fromEntries(
      Object.keys(pendingReplySeqs).map((key) => {
        const threadId = Number(key);
        const text =
          agentStatus.isWorking && agentStatus.threadId === threadId
            ? agentStatus.text
            : MD_BUILDER_COPY.agentThinking;
        return [threadId, text];
      })
    ) as Record<number, string>;
  }, [agentStatus, isLive, pendingReplySeqs]);

  const canSave =
    hasDocument && (isDirty || (handle === null && !isLive));

  const save = useCallback(async () => {
    if (!canSave) return;
    if (isLive) publish();
    if (!hasFileSystemAccess) {
      if (!isLive) downloadMarkdown(exportedMarkdown(), reviewDoc.name);
      return;
    }
    if (!handle) {
      if (isLive) return;
      try {
        const target = await pickSaveLocation(reviewDoc.name);
        if (target) await writeTo(target);
      } catch {
        showNotice(MD_BUILDER_COPY.saveError);
      }
      return;
    }
    const onDisk = await lastModifiedOf(handle);
    if (onDisk !== null && onDisk !== lastModified) {
      setConfirmation({
        message: MD_BUILDER_COPY.diskChangedPrompt,
        confirmLabel: COMMON_COPY.save,
        onConfirm: () => void writeTo(handle),
      });
      return;
    }
    await writeTo(handle);
  }, [
    canSave,
    exportedMarkdown,
    handle,
    isLive,
    lastModified,
    publish,
    reviewDoc.name,
    showNotice,
    writeTo,
  ]);

  function download() {
    if (!hasDocument) return;
    downloadMarkdown(exportedMarkdown(), reviewDoc.name);
  }

  const copyMarkdown = useCallback(async () => {
    if (!hasDocument) return;
    await navigator.clipboard.writeText(exportedMarkdown());
    setIsCopied(true);
    if (copiedTimerRef.current) window.clearTimeout(copiedTimerRef.current);
    copiedTimerRef.current = window.setTimeout(
      () => setIsCopied(false),
      MD_BUILDER_CONFIG.copiedFeedbackMs
    );
  }, [exportedMarkdown, hasDocument]);

  async function copyAgentPrompt() {
    if (isLive) {
      await navigator.clipboard.writeText(MD_BUILDER_AGENT_COPY.prompt);
      showNotice(MD_BUILDER_COPY.copiedLivePrompt);
      return;
    }
    await navigator.clipboard.writeText(agentBriefFor(reviewDoc.name, reviewDoc.source));
    showNotice(MD_BUILDER_COPY.copiedAgentBrief);
  }

  const showPasteView = useCallback(() => {
    guardUnsaved(() => setView("paste"), MD_BUILDER_COPY.paste);
  }, [guardUnsaved]);

  function cancelPaste() {
    setView("document");
  }

  function loadPastedText(text: string) {
    if (!text.trim()) return;
    loadDocument({
      text,
      name: PASTED_DOCUMENT_NAME,
      handle: null,
      lastModified: 0,
    });
  }

  function closeDocument() {
    guardUnsaved(() => {
      showDocument({ ...EMPTY_DOCUMENT });
      setNewNoteKeyList(NO_KEYS);
      resetDiffs();
      resetSync();
      setHandle(null);
      setLastModified(0);
      setIsStale(false);
      setActiveCommentId(null);
      setComposer(null);
      setPendingSelection(null);
      setHistory(NO_HISTORY);
    }, COMMON_COPY.close);
  }

  function confirmPending() {
    const pending = confirmation;
    setConfirmation(null);
    pending?.onConfirm();
  }

  function cancelConfirmation() {
    setConfirmation(null);
  }

  useEffect(() => {
    if (!handle) return;
    let isMounted = true;

    async function checkDisk() {
      const onDisk = await lastModifiedOf(handle!);
      if (!isMounted || onDisk === null) return;
      setIsStale(onDisk !== lastModified);
    }

    const interval = window.setInterval(
      checkDisk,
      MD_BUILDER_CONFIG.diskPollMs
    );
    window.addEventListener("focus", checkDisk);
    document.addEventListener("visibilitychange", checkDisk);
    return () => {
      isMounted = false;
      window.clearInterval(interval);
      window.removeEventListener("focus", checkDisk);
      document.removeEventListener("visibilitychange", checkDisk);
    };
  }, [handle, lastModified]);

  useEffect(() => {
    function warn(event: BeforeUnloadEvent) {
      const isTypingUnsaved = syncRef.current.pending.length > 0;
      if (isDirty || isTypingUnsaved) event.preventDefault();
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  useEffect(
    () => () => {
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    },
    []
  );

  useEffect(() => clearTypingTimer, [clearTypingTimer]);

  useEffect(() => {
    function publishWhenHidden() {
      if (document.hidden && typingTimerRef.current !== null) publishTyping();
    }
    document.addEventListener("visibilitychange", publishWhenHidden);
    return () => document.removeEventListener("visibilitychange", publishWhenHidden);
  }, [publishTyping]);

  function recordOp(op: UserOp) {
    const current = viewRef.current;
    const next = applyUserOp(current, op);
    if (!next) return false;
    const sync = syncRef.current;
    syncRef.current = {
      ...sync,
      published: sync.published ?? current,
      pending: addPendingOp(sync.pending, op, next),
    };
    showDocument(next);
    return true;
  }

  function commitUserOp(op: UserOp) {
    if (!recordOp(op)) return false;
    if (isLive) publishTyping();
    else setIsDirty(true);
    return true;
  }

  function commitTyping(edits: TextEdit[]) {
    for (const edit of edits) {
      const before = viewRef.current;
      if (!recordOp({ kind: "edit-text", ...edit })) {
        if (editorRef.current) syncText(editorRef.current, viewRef.current.source);
        return;
      }
      const after = viewRef.current;
      carryTextEdit(edit);
      setNewNoteKeyList((current) =>
        current.length ? carryNoteKeys(current, before, after) : current
      );
    }
    if (!isLive) {
      setIsDirty(true);
      return;
    }
    clearTypingTimer();
    typingTimerRef.current = window.setTimeout(publishTyping, MD_BUILDER_CONFIG.typingPauseMs);
  }

  function trackHistory(next: EditHistory) {
    setHistory((current) =>
      current.canUndo === next.canUndo && current.canRedo === next.canRedo ? current : next
    );
  }

  function undoTextEdit() {
    const isUndone = editorRef.current !== null && undo(editorRef.current);
    if (!isUndone) showNotice(MD_BUILDER_COPY.textEdit.nothingToUndo);
  }

  function redoTextEdit() {
    const isRedone = editorRef.current !== null && redo(editorRef.current);
    if (!isRedone) showNotice(MD_BUILDER_COPY.textEdit.nothingToRedo);
  }

  function refuseMarkup() {
    showNotice(MD_BUILDER_COPY.textEdit.markupError);
  }

  const trackSelection = useCallback((selection: PendingSelection | null) => {
    if (composerRef.current) return;
    setPendingSelection(selection);
  }, []);

  function toggleOutline() {
    const width = toolRef.current?.clientWidth ?? 0;
    if (width >= MD_BUILDER_CONFIG.outlineMinWidth) setIsOutlineOpen((current) => !current);
    else setIsOutlinePopoverOpen((current) => !current);
  }

  function beginComment() {
    if (!pendingSelection) return;
    const { range, anchor } = pendingSelection;
    const quote = reviewDoc.source.slice(range.start, range.end);
    if (containsCriticMarkup(quote)) {
      showNotice(MD_BUILDER_COPY.markupError);
      return;
    }
    if (overlapsComment(reviewDoc.comments, range.start, range.end)) {
      showNotice(MD_BUILDER_COPY.overlapError);
      return;
    }
    setComposer({ range, anchor, quote });
    setPendingSelection(null);
  }

  const closeComposer = useCallback(() => {
    const end = composerRef.current?.range.end;
    composerRef.current = null;
    setComposer(null);
    const editor = editorRef.current;
    if (!editor || end === undefined) return;
    editor.focus();
    editor.dispatch({ selection: EditorSelection.cursor(Math.min(end, editor.state.doc.length)) });
  }, []);

  useEffect(() => {
    if (!composer) return;
    function handleCancelShortcut(event: KeyboardEvent) {
      if (event.key !== CANCEL_SHORTCUT.key) return;
      event.preventDefault();
      event.stopPropagation();
      closeComposer();
    }
    window.addEventListener("keydown", handleCancelShortcut, true);
    return () => window.removeEventListener("keydown", handleCancelShortcut, true);
  }, [closeComposer, composer]);

  useEffect(() => {
    if (!pendingSelection || composer) return;
    function handleCommentShortcut(event: KeyboardEvent) {
      if (!isCommentShortcut(event)) return;
      event.preventDefault();
      beginComment();
    }
    window.addEventListener("keydown", handleCommentShortcut);
    return () => window.removeEventListener("keydown", handleCommentShortcut);
  });

  function submitComment(note: string) {
    const trimmed = note.trim();
    if (!composer || !trimmed) return;
    const id = viewRef.current.nextId;
    const isCommitted = commitUserOp({
      kind: "comment",
      id,
      start: composer.range.start,
      end: composer.range.end,
      note: withNoteTime(trimmed, currentNoteTime()),
    });
    if (!isCommitted) {
      showNotice(MD_BUILDER_COPY.overlapError);
      return;
    }
    closeComposer();
    setActiveCommentId(id);
  }

  function addReply(commentId: number, note: string) {
    const trimmed = note.trim();
    if (!trimmed) return;
    const { source, comments } = viewRef.current;
    const thread = comments.find((comment) => comment.id === commentId);
    const readKeys = thread ? threadNoteKeys(source, thread) : null;
    if (!commitUserOp({ kind: "reply", threadId: commentId, note: withNoteTime(trimmed, currentNoteTime()) })) return;
    if (readKeys) setNewNoteKeyList((current) => current.filter((key) => !readKeys.has(key)));
    setActiveCommentId(commentId);
  }

  function editNote(commentId: number, noteIndex: number, note: string) {
    const trimmed = note.trim();
    if (!trimmed) return;
    commitUserOp({
      kind: "edit-note",
      threadId: commentId,
      noteIndex,
      note: withNoteTime(trimmed, currentNoteTime()),
    });
  }

  function deleteNote(commentId: number, noteIndex: number) {
    commitUserOp({ kind: "delete-note", threadId: commentId, noteIndex });
    setActiveCommentId((current) => (current === commentId ? null : current));
  }

  function markNoteRead(commentId: number, noteIndex: number) {
    const comment = viewRef.current.comments.find((candidate) => candidate.id === commentId);
    if (!comment) return;
    const key = noteKeyFor(viewRef.current.source, comment, noteIndex);
    setNewNoteKeyList((current) => current.filter((saved) => saved !== key));
  }

  function resolveThread(commentId: number) {
    const thread = viewRef.current.comments.find((comment) => comment.id === commentId);
    if (!thread) return;
    const record: ResolvedThread = {
      key: `${Date.now()}-${commentId}`,
      documentName: viewRef.current.name,
      quote: viewRef.current.source.slice(thread.start, thread.end),
      notes: thread.notes,
      resolvedAt: Date.now(),
    };
    if (!commitUserOp({ kind: "resolve", threadId: commentId })) return;
    setPendingReplySeqs((current) => {
      if (!(commentId in current)) return current;
      const next = { ...current };
      delete next[commentId];
      return next;
    });
    setResolvedList((current) => [...current, record].slice(-MAX_RESOLVED));
    setActiveCommentId((current) => (current === commentId ? null : current));
    showNotice(MD_BUILDER_COPY.resolvedNotice);
  }

  function reopenThread(key: string) {
    const record = resolvedList.find((thread) => thread.key === key);
    if (!record) return;
    const range = reopenRange(viewRef.current, record.quote);
    if (!range) {
      showNotice(MD_BUILDER_COPY.reopenUnavailable);
      return;
    }
    const id = viewRef.current.nextId;
    if (!commitUserOp({ kind: "restore", id, ...range, notes: record.notes })) {
      showNotice(MD_BUILDER_COPY.reopenUnavailable);
      return;
    }
    setResolvedList((current) => current.filter((thread) => thread.key !== key));
    setSidebarTab("comments");
    showNotice(MD_BUILDER_COPY.reopenedNotice);
    focusComment(id);
  }

  function dismissDroppedNote(index: number) {
    setDroppedNotes((current) => current.filter((_, position) => position !== index));
  }

  async function copyDroppedNote(index: number) {
    const dropped = droppedNotes[index];
    if (dropped?.text) await navigator.clipboard.writeText(dropped.text);
  }

  function focusComment(commentId: number | null) {
    setActiveCommentId(commentId);
    if (commentId === null) return;
    setIsCommentsCollapsed(false);
    setFocusTick((tick) => tick + 1);
  }

  function openComment(commentId: number) {
    setActiveCommentId(commentId);
    setIsCommentsCollapsed(false);
    setSidebarTab("comments");
  }

  function focusNextNew() {
    if (!newThreadIds.length) return;
    const currentIndex = activeCommentId === null ? -1 : newThreadIds.indexOf(activeCommentId);
    focusComment(newThreadIds[(currentIndex + 1) % newThreadIds.length]);
  }

  function hoverComment(commentId: number | null) {
    setHoveredCommentId(commentId);
  }

  function toggleCommentsCollapsed() {
    setIsCommentsCollapsed((current) => !current);
  }

  function handleDragEnter(event: DragEvent) {
    if (!event.dataTransfer?.types?.includes("Files")) return;
    event.preventDefault();
    dragCounterRef.current += 1;
    if (dragCounterRef.current === 1) setIsDragging(true);
  }

  function handleDragOver(event: DragEvent) {
    if (!event.dataTransfer?.types?.includes("Files")) return;
    event.preventDefault();
  }

  function handleDragLeave(event: DragEvent) {
    if (!event.dataTransfer?.types?.includes("Files")) return;
    event.preventDefault();
    dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
    if (dragCounterRef.current === 0) setIsDragging(false);
  }

  function handleDrop(event: DragEvent) {
    if (!event.dataTransfer?.types?.includes("Files")) return;
    event.preventDefault();
    dragCounterRef.current = 0;
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    const pendingHandle = droppedFileHandle(event.dataTransfer);
    guardUnsaved(() => {
      if (!pendingHandle) {
        if (file) void openCopy(file);
        return;
      }
      pendingHandle
        .then((dropped) => {
          if (dropped && dropped.kind === "file") {
            return openHandle(dropped as FileSystemFileHandle);
          }
          if (file) return openCopy(file);
        })
        .catch(() => {
          if (file) void openCopy(file);
        });
    }, MD_BUILDER_COPY.open);
  }

  const state: MdBuilderState = {
    name: reviewDoc.name,
    source: reviewDoc.source,
    comments: sortedComments,
    documentId,
    diffMarks,
    imageUrls,
    hasDocument,
    hasHandle,
    canSave,
    hasFileSystemAccess,
    rememberedName: rememberedHandle?.name ?? null,
    isDirty,
    isStale,
    isDragging,
    isReady,
    view,
    activeCommentId,
    pendingSelection,
    composer,
    confirmation,
    notice,
    isCopied,
    fontSize,
    isCommentsCollapsed,
    hoveredCommentId,
    focusTick,
    newNoteKeys,
    newThreadIds,
    droppedNotes,
    sidebarTab,
    resolvedThreads,
    incomingNote,
    agentStatus: isLive ? agentStatus : null,
    isAgentAway: isLive && isAgentAway,
    pendingAgentReplies,
    documentPath,
    hasLastDiff,
    isFlashingDiff,
    diffFlashId,
    isShowingLastDiff,
    find,
    canUndo: history.canUndo,
    canRedo: history.canRedo,
    outline,
    isOutlineOpen,
    isOutlinePopoverOpen,
  };

  useReportToolStatus(
    "md-builder",
    describeThreads(newThreadIds.length, sortedComments.length)
  );

  return {
    state,
    live: { ...live, connect: connectToSession },
    documentRef,
    toolRef,
    editorRef,
    viewRef,
    replyDraftsRef,
    fileInputRef,
    openFile,
    uploadFile,
    handleFileChange,
    reopenRemembered,
    refresh,
    save,
    download,
    copyMarkdown,
    copyAgentPrompt,
    showPasteView,
    cancelPaste,
    loadPastedText,
    closeDocument,
    confirmPending,
    cancelConfirmation,
    beginComment,
    commitTyping,
    trackHistory,
    trackSelection,
    refuseMarkup,
    openComment,
    undoTextEdit,
    redoTextEdit,
    toggleOutline,
    setIsOutlinePopoverOpen,
    cancelComment: closeComposer,
    submitComment,
    addReply,
    editNote,
    deleteNote,
    markNoteRead,
    resolveThread,
    reopenThread,
    setSidebarTab,
    dismissDroppedNote,
    copyDroppedNote,
    focusComment,
    focusNextNew,
    hoverComment,
    toggleCommentsCollapsed,
    handleDragEnter,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    toggleLastDiff,
    increaseFont,
    decreaseFont,
  };
}
