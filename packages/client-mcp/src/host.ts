import { execFileSync } from "node:child_process";

export type HostKind = "background" | "terminal" | "unknown";

export interface SessionHost {
  kind: HostKind;
  app: string | null;
}

const BACKGROUND_PATTERN = /\b(bg-spare|bg-pty-host|daemon run)\b/;
const APP_PATTERN = /\/([^/]+)\.app\//;
const MAX_ANCESTORS = 10;

export const UNKNOWN_HOST: SessionHost = { kind: "unknown", app: null };

export function hostFromAncestry(commands: readonly string[]): SessionHost {
  if (!commands.length) return UNKNOWN_HOST;
  if (commands.some((command) => BACKGROUND_PATTERN.test(command))) {
    return { kind: "background", app: null };
  }
  const appCommand = commands.find((command) => APP_PATTERN.test(command));
  const app = appCommand ? appCommand.match(APP_PATTERN)?.[1] ?? null : null;
  return { kind: "terminal", app };
}

interface Ancestor {
  pid: number;
  command: string;
}

function readAncestors(startPid: number) {
  const ancestors: Ancestor[] = [];
  let pid = startPid;
  for (let depth = 0; depth < MAX_ANCESTORS && pid > 1; depth++) {
    const line = execFileSync("ps", ["-o", "ppid=,command=", "-p", String(pid)], {
      encoding: "utf8",
    }).trim();
    if (!line) break;
    const [, parent, command] = line.match(/^(\d+)\s+(.*)$/) ?? [];
    if (!parent) break;
    ancestors.push({ pid, command });
    pid = Number(parent);
  }
  return ancestors;
}

export function ancestorsOf(startPid: number): Ancestor[] {
  if (process.platform === "win32") return [];
  try {
    return readAncestors(startPid);
  } catch {
    return [];
  }
}
