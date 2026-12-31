import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

import { COMMON_COPY } from "@/copy/common"

const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["10", "11", "13"],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const IS_MAC =
  typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform)

export const MOD_KEY_LABEL = IS_MAC
  ? COMMON_COPY.keys.command
  : COMMON_COPY.keys.control

export function hasModKey(event: KeyboardEvent) {
  return IS_MAC ? event.metaKey : event.ctrlKey
}

const TYPING_TARGETS = "input, textarea, [contenteditable=true]"
const ESCAPE_OWNING_TARGETS = `${TYPING_TARGETS}, [role=dialog], [role=alertdialog]`

export function isTypingTarget(target: EventTarget | null) {
  return target instanceof Element && target.closest(TYPING_TARGETS) !== null
}

export function isPageEscape(event: KeyboardEvent) {
  if (event.key !== "Escape" || event.defaultPrevented) return false
  return !(
    event.target instanceof Element &&
    event.target.closest(ESCAPE_OWNING_TARGETS)
  )
}
