import { describe, expect, it } from 'vitest';
import { FakeClock } from './fake-clock.js';

describe('FakeClock', () => {
  it('starts at 0 and advances', () => {
    const c = new FakeClock();
    expect(c.now()).toBe(0);
    c.advance(100);
    expect(c.now()).toBe(100);
  });

  it('fires timers due within the advance window', () => {
    const c = new FakeClock();
    const fired: string[] = [];
    c.setTimeout(() => fired.push('a'), 50);
    c.setTimeout(() => fired.push('b'), 150);
    c.advance(100);
    expect(fired).toEqual(['a']);
    c.advance(100);
    expect(fired).toEqual(['a', 'b']);
  });

  it('fires timers in due order, ties broken by creation order', () => {
    const c = new FakeClock();
    const fired: string[] = [];
    c.setTimeout(() => fired.push('second'), 10);
    c.setTimeout(() => fired.push('first'), 5);
    c.setTimeout(() => fired.push('tie'), 10);
    c.advance(20);
    expect(fired).toEqual(['first', 'second', 'tie']);
  });

  it('observes now() as the timer due time inside the callback', () => {
    const c = new FakeClock();
    let observed = -1;
    c.setTimeout(() => {
      observed = c.now();
    }, 30);
    c.advance(100);
    expect(observed).toBe(30);
  });

  it('does not fire cleared timers', () => {
    const c = new FakeClock();
    let fired = false;
    const h = c.setTimeout(() => {
      fired = true;
    }, 10);
    c.clearTimeout(h);
    c.advance(100);
    expect(fired).toBe(false);
  });

  it('fires timers scheduled from within a timer callback', () => {
    const c = new FakeClock();
    const fired: string[] = [];
    c.setTimeout(() => {
      fired.push('outer');
      c.setTimeout(() => fired.push('inner'), 10);
    }, 10);
    c.advance(100);
    expect(fired).toEqual(['outer', 'inner']);
  });

  it('now() is the full advance target after a window in which timers fired', () => {
    const c = new FakeClock();
    c.setTimeout(() => {}, 30);
    c.advance(100);
    expect(c.now()).toBe(100);
  });

  it('clearing a timer from within another timer callback prevents it from firing', () => {
    const c = new FakeClock();
    const fired: string[] = [];
    const handleB = c.setTimeout(() => fired.push('b'), 20);
    c.setTimeout(() => {
      fired.push('a');
      c.clearTimeout(handleB);
    }, 10);
    c.advance(100);
    expect(fired).toEqual(['a']);
  });

  it('does not rewind a nested advance when the outer window ends earlier', () => {
    const c = new FakeClock();
    const moments: number[] = [];
    c.setTimeout(() => {
      moments.push(c.now());
      c.advance(20);
      moments.push(c.now());
    }, 10);
    c.setTimeout(() => moments.push(c.now()), 20);
    c.advance(15);
    moments.push(c.now());
    expect(moments).toEqual([10, 20, 30, 30]);
  });

  it('drains timers due at the deadline reached by a nested advance', () => {
    const clock = new FakeClock();
    const observed: number[] = [];
    clock.setTimeout(() => {
      clock.advance(20);
      clock.setTimeout(() => observed.push(clock.now()), 0);
      clock.setTimeout(() => observed.push(clock.now()), 1);
    }, 10);
    clock.advance(15);
    expect(observed).toEqual([30]);
    expect(clock.now()).toBe(30);
    expect(clock.pending).toBe(1);
  });

  it('allows more than ten thousand callbacks when they advance time', () => {
    const c = new FakeClock();
    let count = 0;
    const loop = () => {
      count++;
      c.setTimeout(loop, 1);
    };
    c.setTimeout(loop, 1);
    c.advance(10_020);
    expect(count).toBe(10_020);
    expect(c.now()).toBe(10_020);
  });

  it('drains a large batch of independent timers already due at the same time', () => {
    const c = new FakeClock();
    const ids: number[] = [];
    for (let i = 0; i < 10_001; i++) c.setTimeout(() => ids.push(i), 10);
    c.advance(10);
    expect(ids).toEqual(Array.from({ length: 10_001 }, (_, i) => i));
    expect(c.pending).toBe(0);
  });

  it('diagnoses a timer that recursively advances zero time', () => {
    const clock = new FakeClock();
    const reenter = () => {
      clock.setTimeout(reenter, 0);
      clock.advance(0);
    };
    clock.setTimeout(reenter, 0);
    expect(() => clock.advance(0)).toThrow(/exceeded .* nested advances/);
  });

  it('throws instead of hanging when a timer reschedules itself with a non-advancing delay', () => {
    const c = new FakeClock();
    let fireCount = 0;
    const scheduleSelf = () => {
      fireCount++;
      c.setTimeout(scheduleSelf, 0);
    };
    c.setTimeout(scheduleSelf, 0);
    expect(() => c.advance(100)).toThrow(/exceeded.*timer fires/i);
    // The guard must actually cap iteration count, not just eventually throw.
    expect(fireCount).toBeLessThan(20_000);
  });
});

it.each([0, 100])('bounds a moving deadline during advance(%s)', (ms) => {
  const clock = new FakeClock();
  let calls = 0;
  const repeat = () => {
    clock.advance(1);
    if (++calls < 11_000) clock.setTimeout(repeat, 0);
  };
  clock.setTimeout(repeat, 0);
  expect(() => clock.advance(ms)).toThrow(/timer fires/);
});
