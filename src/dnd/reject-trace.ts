import { isTraceEnabled, trace } from '../trace.js';

const logged = new Set<string>();

/** Trace a `checkAccept` refusal on `dnd`, once per drag for each target and
 *  reason. The check runs on every hover sample and for every highlighted
 *  target, so an unfiltered line repeats each frame. */
export function traceReject(targetId: string, reason: string): void {
  if (!isTraceEnabled('dnd')) return;
  const line = `checkAccept ${targetId}: REJECT (${reason})`;
  if (logged.has(line)) return;
  logged.add(line);
  trace('dnd', line);
}

/** Forget the refusals already traced, so the next drag logs its own. */
export function resetRejectTraces(): void {
  logged.clear();
}
