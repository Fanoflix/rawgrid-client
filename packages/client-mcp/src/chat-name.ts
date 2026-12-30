import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const MAX_NAME_LENGTH = 80;

export function sessionsFolder() {
  return join(process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude"), "sessions");
}

function readName(folder: string, pid: number) {
  try {
    const record: unknown = JSON.parse(readFileSync(join(folder, `${pid}.json`), "utf8"));
    const name = (record as { name?: unknown } | null)?.name;
    return typeof name === "string" ? name.trim().slice(0, MAX_NAME_LENGTH) || null : null;
  } catch {
    return null;
  }
}

export function chatNameFor(pids: readonly number[], folder = sessionsFolder()) {
  for (const pid of pids) {
    const name = readName(folder, pid);
    if (name) return name;
  }
  return null;
}
