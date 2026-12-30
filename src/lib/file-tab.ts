import {
  deleteAppState,
  deleteToolStates,
  readAppState,
  readAppStateEntries,
  writeAppState,
} from "@/lib/storage";

export const FILE_TAB = {
  param: "file",
  launchValue: "new",
  storagePrefix: "file-tab:",
  launchTimeoutMs: 5000,
  maxRemembered: 50,
} as const;

export interface FileTabRecord {
  handle: FileSystemFileHandle;
  openedAt: number;
  unsavedSince: number | null;
}

interface FileTab {
  id: string;
  isLaunch: boolean;
}

interface LaunchQueueWindow {
  launchQueue?: {
    setConsumer: (consumer: (params: { files?: readonly FileSystemHandle[] }) => void) => void;
  };
}

let fileTab: FileTab | null = null;

export function getFileTabId() {
  return fileTab?.id ?? null;
}

export function takeFileLaunch() {
  if (!fileTab?.isLaunch) return false;
  fileTab = { ...fileTab, isLaunch: false };
  return true;
}

export function scopedToolKey(tool: string, fileTabId: string | null) {
  return fileTabId === null ? tool : `${tool}@${fileTabId}`;
}

export function withFileParam(href: string, value: string | null) {
  const url = new URL(href);
  if (value === null) url.searchParams.delete(FILE_TAB.param);
  else url.searchParams.set(FILE_TAB.param, value);
  return url.pathname + url.search + url.hash;
}

export function staleFileTabIds(
  records: readonly { id: string; openedAt: number; unsavedSince: number | null }[],
  maxRemembered: number = FILE_TAB.maxRemembered
) {
  return [...records]
    .sort((first, second) => second.openedAt - first.openedAt)
    .slice(maxRemembered)
    .filter((record) => record.unsavedSince === null)
    .map((record) => record.id);
}

function recordKey(id: string) {
  return FILE_TAB.storagePrefix + id;
}

export async function readFileTab(id: string) {
  const record = await readAppState<FileTabRecord>(recordKey(id));
  return record?.handle?.kind === "file" ? record : null;
}

let lastUpdate: Promise<void> = Promise.resolve();

export function updateFileTab(id: string, change: Partial<FileTabRecord>) {
  lastUpdate = lastUpdate
    .then(async () => {
      const record = await readFileTab(id);
      if (record) await writeAppState(recordKey(id), { ...record, ...change });
    })
    .catch(() => undefined);
  return lastUpdate;
}

function nextLaunchedFile() {
  const { launchQueue } = window as unknown as LaunchQueueWindow;
  if (!launchQueue) return Promise.resolve(null);
  return new Promise<FileSystemFileHandle | null>((resolve) => {
    const timer = window.setTimeout(() => resolve(null), FILE_TAB.launchTimeoutMs);
    launchQueue.setConsumer(({ files }) => {
      const file = files?.find((entry) => entry.kind === "file");
      if (!file) return;
      window.clearTimeout(timer);
      resolve(file as FileSystemFileHandle);
    });
  });
}

async function rememberLaunchedFile(handle: FileSystemFileHandle) {
  const entries = await readAppStateEntries<FileTabRecord>(FILE_TAB.storagePrefix);
  const records = entries.map(({ key, value }) => ({
    ...value,
    id: key.slice(FILE_TAB.storagePrefix.length),
  }));
  let known: (typeof records)[number] | undefined;
  for (const record of records) {
    if (await handle.isSameEntry(record.handle)) known = record;
  }
  const id = known?.id ?? crypto.randomUUID().slice(0, 8);
  await writeAppState<FileTabRecord>(recordKey(id), {
    handle,
    openedAt: Date.now(),
    unsavedSince: known?.unsavedSince ?? null,
  });
  for (const staleId of staleFileTabIds(records.filter((record) => record.id !== id))) {
    await deleteAppState(recordKey(staleId));
    await deleteToolStates(`@${staleId}`);
  }
  return id;
}

export async function prepareFileTab() {
  const value = new URL(window.location.href).searchParams.get(FILE_TAB.param);
  if (value === null) return;
  try {
    if (value === FILE_TAB.launchValue) {
      const handle = await nextLaunchedFile();
      if (handle) fileTab = { id: await rememberLaunchedFile(handle), isLaunch: true };
    } else if (await readFileTab(value)) {
      fileTab = { id: value, isLaunch: false };
    }
  } catch {
    fileTab = null;
  }
  window.history.replaceState(
    window.history.state,
    "",
    withFileParam(window.location.href, getFileTabId())
  );
}
