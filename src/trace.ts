/**
 * Optional debug tracing. Disabled by default; zero cost when off.
 *
 * Enable via one of:
 *  - env (Node):  WINDEASE_TRACE=dnd,history npm test
 *  - browser:     localStorage.setItem('windease.trace', 'dnd,history,*')
 *  - browser:     window.WINDEASE_TRACE = 'dnd'
 *  - runtime:     import { configureTrace } from 'windease'; configureTrace('*');
 *
 * Categories are checked at call time, so toggling at runtime takes effect
 * immediately.
 */

export const TRACE_CATEGORIES = [
  'dnd',
  'history',
  'layout',
  'store',
  'throttle',
  'workspace',
  'container',
] as const;
/** One of the pre-declared trace channels in `TRACE_CATEGORIES`. */
export type TraceCategory = (typeof TRACE_CATEGORIES)[number];

let enabled: Set<TraceCategory> = new Set();

type TraceSink = (tag: string, message: string, data?: unknown) => void;
let traceSink: { write: TraceSink; filter: ReadonlySet<TraceCategory> | undefined } | undefined;

/** Internal test capture with an optional filter independent of runtime tracing. */
export function setTraceSink(sink?: TraceSink, categories?: readonly TraceCategory[]): void {
  traceSink = sink ? { write: sink, filter: categories && new Set(categories) } : undefined;
}

/** @internal Save the current sink without rolling back runtime configuration. */
export function saveTraceSink(): () => void {
  const sink = traceSink;
  return () => {
    traceSink = sink;
  };
}

/**
 * Enable trace categories at runtime, replacing whatever was enabled before.
 * Accepts a comma-separated string, an array, `'*'` for everything, or `null`
 * to silence tracing. Unrecognized category names are dropped silently.
 */
export function configureTrace(spec: string | readonly TraceCategory[] | '*' | null): void {
  if (spec === null || spec === '') {
    enabled = new Set();
    return;
  }
  if (spec === '*') {
    enabled = new Set(TRACE_CATEGORIES);
    return;
  }
  if (Array.isArray(spec)) {
    enabled = new Set(spec);
    return;
  }
  const parts = (spec as string)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.includes('*')) {
    enabled = new Set(TRACE_CATEGORIES);
    return;
  }
  enabled = new Set(
    parts.filter((p): p is TraceCategory => (TRACE_CATEGORIES as readonly string[]).includes(p)),
  );
}

/**
 * Whether a category is currently enabled. Use it to guard building an
 * expensive trace payload; the `trace` call itself is already cheap when off.
 */
export function isTraceEnabled(category: TraceCategory): boolean {
  const filter = traceSink?.filter ?? enabled;
  return filter.has(category);
}

/**
 * Emit a diagnostic line on `category`, if enabled. One `Set` lookup when
 * disabled, so call it freely — this is the intended way to instrument
 * library code, never `console.log`.
 *
 * Diagnostics only: user-visible failures throw a `WindeaseError` instead.
 */
export function trace(category: TraceCategory, message: string, data?: unknown): void {
  if (!isTraceEnabled(category)) return;
  const tag = `[windease:${category}]`;
  if (traceSink) {
    traceSink.write(tag, message, data);
    return;
  }
  // Use console.log (not console.debug) so traces show at the default
  // DevTools level — debug is filtered out unless "Verbose" is enabled.
  // The user explicitly opted in; they want to see these.
  if (data !== undefined) {
    console.log(tag, message, data);
  } else {
    console.log(tag, message);
  }
}

/**
 * @internal A tracer for one question asked over and over, such as on every
 * frame of a drag: it writes a line only when it differs from the last. Call it
 * with nothing when there is nothing to say, so the next line is written.
 */
export function traceChanges(category: TraceCategory): (message?: string) => void {
  let last: string | undefined;
  return (message) => {
    // Forget while off, so turning tracing on mid-drag shows the current answer.
    const next = isTraceEnabled(category) ? message : undefined;
    if (next === last) return;
    last = next;
    if (next !== undefined) trace(category, next);
  };
}

function readInitialConfig(): void {
  let raw: string | undefined | null;
  // Read `process` off globalThis rather than as a bare global: this is a
  // browser-targeted lib (`lib` is DOM-only, no @types/node), and depending on
  // @types/node here would make every Node API typecheck across all of src/.
  const proc = (
    globalThis as {
      process?: { env?: Record<string, string | undefined>; versions?: { node?: string } };
    }
  ).process;
  if (proc?.env) {
    raw = proc.env.WINDEASE_TRACE;
  }
  // Node 25+ defines `localStorage` and warns on every thread that reads it without
  // `--localstorage-file`; under Node the env var is the switch.
  if (!raw && (typeof window !== 'undefined' || !proc?.versions?.node)) {
    const g = globalThis as { localStorage?: Storage; WINDEASE_TRACE?: string };
    if (typeof g.WINDEASE_TRACE === 'string') {
      raw = g.WINDEASE_TRACE;
    } else {
      try {
        raw = g.localStorage?.getItem('windease.trace') ?? undefined;
      } catch {
        // ignore — some sandboxed contexts deny access
      }
    }
  }
  if (raw) configureTrace(raw);
}

readInitialConfig();
