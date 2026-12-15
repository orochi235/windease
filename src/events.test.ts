import { describe, expect, it, vi } from 'vitest';
import { type EventEmission, TypedEmitter } from './events.js';
import { asNodeId, Store } from './index.js';

type E = { ping: { n: number }; pong: { s: string } };

function checkEmissions(choosePing: boolean) {
  const em = new TypedEmitter<E>();
  const event = choosePing ? 'ping' : 'pong';
  const emission: EventEmission<E, keyof E> = choosePing
    ? ['ping', { n: 7 }]
    : ['pong', { s: 'ok' }];
  em.emit(...emission);
  // @ts-expect-error The payload only matches one of the possible event names.
  em.emit(event, { n: 7 });
  // @ts-expect-error Selecting a literal event requires its corresponding payload.
  em.emit('pong', { n: 7 });

  const eventName = choosePing ? 'node.registered' : 'node.hintsChanged';
  const id = asNodeId('pane');
  const { events } = new Store();
  events.emit('node.registered', { id });
  // @ts-expect-error The Store emitter preserves the same key/payload correlation.
  events.emit(eventName, { id });
}
void checkEmissions;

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
