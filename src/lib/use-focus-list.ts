import { useCallback, useSyncExternalStore } from "react";

const COLLAPSED_STORAGE_KEY = "rawgrid-focus-list-collapsed";
const COLLAPSED_VALUE = "1";
const EXPANDED_VALUE = "0";

type CollapsedListener = () => void;

const listeners = new Set<CollapsedListener>();
let isListCollapsed = readStoredCollapsed();

function readStoredCollapsed() {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(COLLAPSED_STORAGE_KEY) === COLLAPSED_VALUE;
  } catch {
    return false;
  }
}

function storeCollapsed(isCollapsed: boolean) {
  try {
    window.localStorage.setItem(
      COLLAPSED_STORAGE_KEY,
      isCollapsed ? COLLAPSED_VALUE : EXPANDED_VALUE
    );
  } catch {
    return;
  }
}

function subscribe(listener: CollapsedListener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return isListCollapsed;
}

export function useFocusList() {
  const isCollapsed = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  const toggleCollapsed = useCallback(() => {
    isListCollapsed = !isListCollapsed;
    storeCollapsed(isListCollapsed);
    listeners.forEach((listener) => listener());
  }, []);

  return { isCollapsed, toggleCollapsed };
}
