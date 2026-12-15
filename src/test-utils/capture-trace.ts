import { onTestFinished } from 'vitest';
import { configureTrace, isTraceEnabled, TRACE_CATEGORIES, type TraceCategory } from '../trace.js';

export interface TraceCapture {
  /** Rendered trace lines, in emission order: `"[windease:cat] message"`,
   *  with any `data` argument JSON-appended. */
  readonly lines: readonly string[];
  /** The subset of `lines` hitting `pattern`. */
  matching(pattern: RegExp): string[];
  /** Restore the previous trace config and `console.log`. Idempotent, and
   *  run automatically when the current test ends. */
  stop(): void;
}

interface ActiveCapture {
  categories: TraceCategory[];
  lines: string[];
}

const captures: ActiveCapture[] = [];
let saved: { log: typeof console.log; categories: TraceCategory[] } | undefined;

function renderData(data: unknown): string {
  try {
    return (
      JSON.stringify(data, (_key, value) => (typeof value === 'bigint' ? `${value}n` : value)) ??
      '[unserializable trace data]'
    );
  } catch {
    return '[unserializable trace data]';
  }
}

function captureLog(...args: unknown[]): void {
  const [tag, message, data] = args;
  const capture = captures.at(-1);
  if (capture && typeof tag === 'string' && tag.startsWith('[windease:')) {
    capture.lines.push(
      data === undefined ? `${tag} ${message}` : `${tag} ${message} ${renderData(data)}`,
    );
  } else {
    saved?.log(...args);
  }
}

/** The latest active capture owns the trace filter and collector. */
function refreshCapture(): void {
  const active = captures.at(-1);
  if (active) {
    console.log = captureLog;
    configureTrace(active.categories);
  } else if (saved) {
    console.log = saved.log;
    configureTrace(saved.categories);
    saved = undefined;
  }
}

/** Capture trace logs until the test finishes or the capture is stopped. */
export function captureTrace(...categories: TraceCategory[]): TraceCapture {
  const lines: string[] = [];
  const capture = { categories, lines };
  const stop = (): void => {
    const index = captures.indexOf(capture);
    if (index < 0) return;
    captures.splice(index, 1);
    refreshCapture();
  };
  onTestFinished(stop);
  saved ??= { log: console.log, categories: TRACE_CATEGORIES.filter(isTraceEnabled) };
  captures.push(capture);
  refreshCapture();

  return {
    lines,
    matching(pattern) {
      const probe = new RegExp(pattern.source, pattern.flags);
      return lines.filter((line) => {
        probe.lastIndex = 0;
        return probe.test(line);
      });
    },
    stop,
  };
}
