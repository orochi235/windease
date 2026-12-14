import { describe, expect, it, vi } from 'vitest';
import { TypedEmitter } from './events.js';

type E = { ping: { n: number }; pong: { s: string } };

describe('TypedEmitter', () => {
  it('delivers event to matching listener with payload', () => {
    const em = new TypedEmitter<E>();
    const fn = vi.fn();
    em.on('ping', fn);
    em.emit('ping', { n: 7 });
    expect(fn).toHaveBeenCalledWith({ n: 7 });
  });

  it('does not deliver to listeners of other events', () => {
    const em = new TypedEmitter<E>();
    const fn = vi.fn();
    em.on('pong', fn);
    em.emit('ping', { n: 1 });
    expect(fn).not.toHaveBeenCalled();
  });

  it('off() stops delivery', () => {
    const em = new TypedEmitter<E>();
    const fn = vi.fn();
    const off = em.on('ping', fn);
    off();
    em.emit('ping', { n: 1 });
    expect(fn).not.toHaveBeenCalled();
  });

  it('tracks overlapping subscriptions to the same function independently', () => {
    const em = new TypedEmitter<E>();
    const fn = vi.fn();
    const offOne = em.on('ping', fn);
    const offTwo = em.on('ping', fn);
    em.emit('ping', { n: 1 });
    expect(fn).toHaveBeenCalledTimes(2);
    offOne();
    offOne();
    em.emit('ping', { n: 2 });
    expect(fn).toHaveBeenCalledTimes(3);
    offTwo();
    em.on('ping', fn);
    offTwo();
    em.emit('ping', { n: 3 });
    expect(fn).toHaveBeenCalledTimes(4);
  });

  it('does not run a subscription added during the current emission', () => {
    const em = new TypedEmitter<E>();
    const seen: number[] = [];
    const callback = ({ n }: E['ping']) => {
      seen.push(n);
      if (n === 1) {
        off();
        em.on('ping', callback);
      }
    };
    const off = em.on('ping', callback);
    em.emit('ping', { n: 1 });
    expect(seen).toEqual([1]);
    em.emit('ping', { n: 2 });
    expect(seen).toEqual([1, 2]);
  });

  it('listener errors do not break other listeners', () => {
    const em = new TypedEmitter<E>();
    const good = vi.fn();
    em.on('ping', () => {
      throw new Error('boom');
    });
    em.on('ping', good);
    expect(() => em.emit('ping', { n: 1 })).not.toThrow();
    expect(good).toHaveBeenCalled();
  });
});
