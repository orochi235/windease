import { isTraceEnabled, trace } from '../trace.js';

/** Trace a `checkAccept` refusal on `dnd`, once per drag for each target and
 *  reason. The check runs on every hover sample and for every highlighted
 *  target, so an unfiltered line repeats each frame. */
export function traceReject(seen: Set<string> | undefined, targetId: string, reason: string): void {
  if (!isTraceEnabled('dnd')) return;
  const line = `checkAccept ${targetId}: REJECT (${reason})`;
  if (seen?.has(line)) return;
  seen?.add(line);
  trace('dnd', line);
}
