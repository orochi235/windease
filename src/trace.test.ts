import { expect, it, onTestFinished, vi } from 'vitest';
import { captureTrace } from './test-utils/capture-trace.js';

import { configureTrace, traceChanges } from './trace.js';

it('says the current answer again once tracing was off, even if nobody asked meanwhile', () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  onTestFinished(() => {
    configureTrace(null);
    log.mockRestore();
  });
  configureTrace('dnd');
  const say = traceChanges('dnd');
  say('over a');
  say('over a');
  configureTrace('dnd,layout');
  say('over a');
  expect(log).toHaveBeenCalledTimes(1);

  configureTrace(null);
  configureTrace('dnd');
  say('over a');
  expect(log).toHaveBeenCalledTimes(2);
});

it('repeats the current answer only when the active collector changes', () => {
  const lower = captureTrace('dnd');
  const first = captureTrace('dnd');
  const say = traceChanges('dnd');
  say('over a');

  const second = captureTrace('dnd');
  say('over a');
  expect(second.lines).toEqual(['[windease:dnd] over a']);
  lower.stop();
  say('over a');
  expect(second.lines).toHaveLength(1);

  second.stop();
  say('over a');
  expect(first.lines).toEqual(['[windease:dnd] over a', '[windease:dnd] over a']);
});
