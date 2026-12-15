import { beforeAll, describe, expect, it, vi } from 'vitest';
import { configureTrace, isTraceEnabled, setTraceSink, trace } from '../trace.js';
import { captureTrace } from './capture-trace.js';

describe('captureTrace', () => {
  it('collects lines for the requested category', () => {
    const cap = captureTrace('throttle');
    trace('throttle', 'published: p held 12ms');
    expect(cap.lines).toEqual(['[windease:throttle] published: p held 12ms']);
  });

  it('appends the data argument so payload fields are matchable', () => {
    const cap = captureTrace('layout');
    trace('layout', 'grid: 2 items', { unplaced: 1 });
    expect(cap.lines[0]).toBe('[windease:layout] grid: 2 items {"unplaced":1}');
  });

  it('keeps its filter when code changes the runtime trace configuration', () => {
    configureTrace('history');
    try {
      const cap = captureTrace('store');
      trace('store', 'before');
      configureTrace('layout');
      expect(isTraceEnabled('store')).toBe(true);
      expect(isTraceEnabled('layout')).toBe(false);
      trace('layout', 'runtime only');
      trace('store', 'after');
      expect(cap.lines).toEqual(['[windease:store] before', '[windease:store] after']);

      cap.stop();
      expect(isTraceEnabled('store')).toBe(false);
      expect(isTraceEnabled('layout')).toBe(true);
    } finally {
      configureTrace(null);
    }
  });

  it('ignores categories it was not asked for', () => {
    const cap = captureTrace('throttle');
    trace('layout', 'grid: 2 items');
    expect(cap.lines).toEqual([]);
  });

  it('keeps ordinary console calls separate even when they resemble trace calls', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      const cap = captureTrace('store');
      console.log('[windease:store] application diagnostic');
      console.log('[windease:store]', 'application event', { id: 'a' });
      trace('store', 'library trace');
      expect(log.mock.calls).toEqual([
        ['[windease:store] application diagnostic'],
        ['[windease:store]', 'application event', { id: 'a' }],
      ]);
      expect(cap.lines).toEqual(['[windease:store] library trace']);
    } finally {
      log.mockRestore();
    }
  });

  it('matching() filters to lines hitting a pattern', () => {
    const cap = captureTrace('throttle');
    trace('throttle', 'published: a held 0ms (removed)');
    trace('throttle', 'published: b held 0ms');
    expect(cap.matching(/\(removed\)/)).toEqual([
      '[windease:throttle] published: a held 0ms (removed)',
    ]);
  });

  it('keeps the inner capture alive when the outer capture stops first', () => {
    const original = console.log;
    configureTrace('history');
    const outer = captureTrace('store');
    const inner = captureTrace('layout');
    outer.stop();
    trace('layout', 'inner active');
    expect(inner.lines).toEqual(['[windease:layout] inner active']);
    expect(outer.lines).toEqual([]);
    inner.stop();
    expect(console.log).toBe(original);
    expect(isTraceEnabled('history')).toBe(true);
    configureTrace(null);
  });

  it('checks every line independently with reused stateful patterns', () => {
    const cap = captureTrace('store');
    trace('store', 'first removed');
    trace('store', 'second removed');
    const re = /removed$/g;
    re.lastIndex = 5;
    expect(cap.matching(re)).toEqual(cap.lines);
    expect(cap.matching(re)).toEqual(cap.lines);
    expect(re.lastIndex).toBe(5);
  });

  it('restores the previous trace configuration on stop()', () => {
    configureTrace('history');
    const cap = captureTrace('throttle');
    expect(isTraceEnabled('throttle')).toBe(true);

    cap.stop();

    expect(isTraceEnabled('throttle')).toBe(false);
    expect(isTraceEnabled('history')).toBe(true);
    configureTrace(null);
  });

  // These two run in order: the first deliberately leaks, the second
  // proves the leak was cleaned up when its test ended.
  const pristineLog = console.log;
  it('leaves a capture unstopped', () => {
    const cap = captureTrace('throttle');
    trace('throttle', 'published: p held 12ms');
    expect(cap.lines).toHaveLength(1);
  });

  it('restores itself when the test that made it ends', () => {
    expect(console.log).toBe(pristineLog);
    expect(isTraceEnabled('throttle')).toBe(false);
  });

  it('returns output to the previously installed sink after the last capture', () => {
    const sink = vi.fn();
    setTraceSink(sink);
    configureTrace('history');
    try {
      const outer = captureTrace('dnd');
      const inner = captureTrace('layout');
      inner.stop();
      trace('dnd', 'outer capture');
      expect(outer.lines).toEqual(['[windease:dnd] outer capture']);
      outer.stop();
      trace('history', 'original sink', { id: 'a' });
      expect(sink.mock.calls).toEqual([['[windease:history]', 'original sink', { id: 'a' }]]);
    } finally {
      setTraceSink();
      configureTrace(null);
    }
  });

  it('stops collecting after stop()', () => {
    const cap = captureTrace('throttle');
    cap.stop();
    trace('throttle', 'published: p held 12ms');
    expect(cap.lines).toEqual([]);
  });
});

it('honors a renderer override when Node integration provides a process object', async () => {
  vi.stubEnv('WINDEASE_TRACE', undefined);
  vi.stubGlobal('window', {});
  vi.stubGlobal('WINDEASE_TRACE', 'dnd');
  vi.resetModules();
  try {
    const renderer = await import('../trace.js');
    expect(renderer.isTraceEnabled('dnd')).toBe(true);
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.resetModules();
  }
});

describe('captureTrace setup', () => {
  const original = console.log;
  beforeAll(() => {
    expect(() => captureTrace('store')).toThrow();
  });

  it('leaves logging unchanged if automatic cleanup cannot be registered', () => {
    expect(console.log).toBe(original);
  });

  it('collects BigInt data and tolerates circular payloads', () => {
    const cap = captureTrace('store');
    trace('store', 'timestamp', { t: 42n });
    const data: { self?: object } = {};
    data.self = data;
    trace('store', 'cycle', data);
    expect(cap.lines).toEqual([
      '[windease:store] timestamp {"t":"42n"}',
      '[windease:store] cycle [unserializable trace data]',
    ]);
  });
});
