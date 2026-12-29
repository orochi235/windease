import { expect, it, onTestFinished, vi } from 'vitest';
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
