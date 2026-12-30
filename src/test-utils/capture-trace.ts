import { onTestFinished } from 'vitest';
import { saveTraceSink, setTraceSink, type TraceCategory } from '../trace.js';

export interface TraceCapture {
  /** Rendered trace lines, in emission order: `"[windease:cat] message"`,
   *  with any `data` argument JSON-appended. */
  readonly lines: readonly string[];
  /** The subset of `lines` hitting `pattern`. */
  matching(pattern: RegExp): string[];
  /** Restore the previous trace configuration. Idempotent, and
   *  run automatically when the current test ends. */
  stop(): void;
}

interface ActiveCapture {
  categories: TraceCategory[];
  write: NonNullable<Parameters<typeof setTraceSink>[0]>;
}

const captures: ActiveCapture[] = [];
let restore: (() => void) | undefined;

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

/** The latest active capture owns the trace filter and collector. */
function refreshCapture(): void {
  const active = captures.at(-1);
  if (active) {
    setTraceSink(active.write, active.categories);
  } else {
    restore?.();
    restore = undefined;
  }
}

/** Capture trace logs until the test finishes or the capture is stopped. */
export function captureTrace(...categories: TraceCategory[]): TraceCapture {
  const lines: string[] = [];
  const capture: ActiveCapture = {
    categories,
    write(tag, message, data) {
      lines.push(
        data === undefined ? `${tag} ${message}` : `${tag} ${message} ${renderData(data)}`,
      );
    },
  };
  const stop = (): void => {
    const index = captures.indexOf(capture);
    if (index < 0) return;
    captures.splice(index, 1);
    refreshCapture();
  };
  onTestFinished(stop);
  restore ??= saveTraceSink();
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
