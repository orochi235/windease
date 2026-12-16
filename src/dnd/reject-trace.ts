import { isTraceEnabled, trace } from '../trace.js';

const MAX_RECENT_REFUSALS = 64;

/** Suppress recent repeated refusals while keeping a fixed memory bound. */
export function traceReject(seen: Set<string> | undefined, targetId: string, reason: string): void {
  if (!isTraceEnabled('dnd')) return;
  const line = `checkAccept ${targetId}: REJECT (${reason})`;
  if (seen?.has(line)) return;
  if (seen) {
    if (seen.size >= MAX_RECENT_REFUSALS) {
      const oldest = seen.values().next().value;
      if (oldest !== undefined) seen.delete(oldest);
    }
    seen.add(line);
  }
  trace('dnd', line);
}

/** Forget diagnostics when the pointer leaves a target. */
export function forgetTargetRejections(seen: Set<string>, targetId: string): void {
  const prefix = `checkAccept ${targetId}: REJECT (`;
  for (const line of seen) if (line.startsWith(prefix)) seen.delete(line);
}
