import { expect, it, vi } from 'vitest';
import { asNodeId } from '../../node.js';
import { Store } from '../../store/index.js';
import { captureTrialInputs, recordTrialInput, trialInputsCurrent } from '../../store/trial.js';
import { AcceptVerdicts } from './verdicts.js';

it('settles all dependencies before trimming kept answers, including nested answers', () => {
  const store = new Store();
  const trays = Array.from({ length: 34 }, (_, i) => asNodeId(`tray-${i}`));
  let inOperation = false;
  const ask = vi.fn(() => true);
  const verdicts = new AcceptVerdicts(
    store,
    () => inOperation,
    (id) => {
      verdicts.answer(id, () => {
        if (id === trays[0]) return read([trays[33]!]);
        return ask();
      });
    },
  );
  function read(ids: typeof trays) {
    inOperation = true;
    try {
      return ids.map((id) => verdicts.answer(id, () => true)).every(Boolean);
    } finally {
      inOperation = false;
    }
  }

  expect(verdicts.settle(() => read(trays.slice(0, 33)))).toBe(true);
  ask.mockClear();
  expect(verdicts.settle(() => read(trays.slice(0, 33)))).toBe(true);
  expect(ask).not.toHaveBeenCalled();
});

it('stops after an unanswered target makes no progress', () => {
  const store = new Store();
  const target = asNodeId('vanished');
  let inOperation = false;
  const fill = vi.fn();
  const verdicts = new AcceptVerdicts(store, () => inOperation, fill);
  const answer = verdicts.settle(() => {
    inOperation = true;
    try {
      return verdicts.answer(target, () => true);
    } finally {
      inOperation = false;
    }
  });
  expect(answer).toBe(false);
  expect(fill).toHaveBeenCalledOnce();
});

it('checks a shared answer once during capture and once during reuse', () => {
  const store = new Store();
  const target = asNodeId('target');
  let inOperation = false;
  const current = vi.fn(() => true);
  const verdicts = new AcceptVerdicts(
    store,
    () => inOperation,
    () => {},
  );
  verdicts.answer(target, () => {
    recordTrialInput(store, current);
    return true;
  });
  inOperation = true;
  const { inputs } = captureTrialInputs(store, () => {
    for (let i = 0; i < 34; i++) expect(verdicts.answer(target, () => false)).toBe(true);
  });
  expect(current).toHaveBeenCalledOnce();
  current.mockClear();
  expect(trialInputsCurrent(store, inputs)).toBe(true);
  expect(current).toHaveBeenCalledOnce();
});

it('checks only current inputs for mutually dependent answers', () => {
  const store = new Store();
  const a = asNodeId('a');
  const b = asNodeId('b');
  let inOperation = false;
  const verdicts = new AcceptVerdicts(
    store,
    () => inOperation,
    () => {},
  );
  const current = vi.fn(() => true);
  for (const target of [a, b]) verdicts.answer(target, () => true);
  for (let i = 0; i < 20; i++) {
    for (const [target, other] of [
      [a, b],
      [b, a],
    ] as const) {
      verdicts.answer(target, () => {
        recordTrialInput(store, () => current());
        inOperation = true;
        try {
          return verdicts.answer(other, () => false);
        } finally {
          inOperation = false;
        }
      });
    }
  }
  current.mockClear();
  inOperation = true;
  expect(verdicts.answer(a, () => false)).toBe(true);
  expect(current).toHaveBeenCalledTimes(2);
});

it('asks a target again once the answer it assumed in a cycle turns out otherwise', () => {
  const store = new Store();
  const [first, second] = [asNodeId('first'), asNodeId('second')];
  let inOperation = false;
  const read = (id: typeof first) => {
    inOperation = true;
    try {
      return verdicts.answer(id, () => false);
    } finally {
      inOperation = false;
    }
  };
  const asks = {
    // Reads the other tray, and accepts whatever it says.
    [first]: vi.fn(() => {
      read(second);
      return true;
    }),
    [second]: vi.fn(() => read(first)),
  };
  const verdicts: AcceptVerdicts = new AcceptVerdicts(
    store,
    () => inOperation,
    (id) => {
      verdicts.answer(id, asks[id]!);
    },
  );

  expect(verdicts.answer(first, asks[first]!)).toBe(true);
  expect(verdicts.settle(() => read(second))).toBe(true);
  // Each is then asked about the other's final answer, and both are kept.
  verdicts.settle(() => read(second) && read(first));
  for (const ask of Object.values(asks)) ask.mockClear();
  expect(verdicts.settle(() => read(second) && read(first))).toBe(true);
  for (const ask of Object.values(asks)) expect(ask).not.toHaveBeenCalled();
});

it.each([false, true])('settles an alternating cycle to refusal (reverse order: %s)', (reverse) => {
  const store = new Store();
  const a = asNodeId('a');
  const b = asNodeId('b');
  const ids = reverse ? [b, a] : [a, b];
  let inOperation = false;
  const read = (id: typeof a) => {
    inOperation = true;
    try {
      return verdicts.answer(id, () => false);
    } finally {
      inOperation = false;
    }
  };
  const ask = vi.fn((id: typeof a) => !read(id === a ? b : a));
  const verdicts: AcceptVerdicts = new AcceptVerdicts(
    store,
    () => inOperation,
    (id) => verdicts.answer(id, () => ask(id)),
  );
  const sample = () => verdicts.settle(() => ids.map(read));
  expect(sample()).toEqual([false, false]);
  expect(ask).toHaveBeenCalledTimes(4);
  ask.mockClear();
  expect(sample()).toEqual([false, false]);
  expect(ask).not.toHaveBeenCalled();
});

it('keeps acceptance answers across independent layout and trial readers', () => {
  const store = new Store();
  const a = asNodeId('tray-a');
  const b = asNodeId('tray-b');
  const onKept = vi.fn();
  const verdicts = new AcceptVerdicts(
    store,
    () => false,
    () => {},
    onKept,
  );
  expect(verdicts.answer(a, () => true)).toBe(true);
  expect(verdicts.answer(b, () => true)).toBe(true);
  expect(onKept).toHaveBeenCalledTimes(2);
  verdicts.settle(() => undefined);
  expect(verdicts.answer(a, () => true)).toBe(true);
  expect(verdicts.answer(b, () => true)).toBe(true);
  expect(onKept).toHaveBeenCalledTimes(2);
});
