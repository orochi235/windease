import type { LayoutResult, Rect, RectChannelKeys } from '../layout-types.js';
import { trace } from '../trace.js';

export function readChannelRect(
  values: Record<string, number>,
  keys: RectChannelKeys,
): Rect | undefined {
  if (![keys.x, keys.y, keys.w, keys.h].every((key) => Object.hasOwn(values, key)))
    return undefined;
  const { [keys.x]: x, [keys.y]: y, [keys.w]: w, [keys.h]: h } = values;
  if (x === undefined || y === undefined || w === undefined || h === undefined) return undefined;
  return { x, y, w, h, z: 0 };
}

/** An enclosing channel rectangle, before and after the transform. */
interface MappedFrame {
  from: Rect;
  to: Rect;
}

interface ChannelRect {
  keys: RectChannelKeys;
  from: Rect;
  to?: Rect;
  resolving?: boolean;
}

type ChannelRectMap = (
  rect: Rect,
  id: string,
  enclosing: MappedFrame | undefined,
  keys: RectChannelKeys,
) => Rect;

/** `entry` transformed, once the rectangle enclosing it has been. */
function resolveRect(
  entry: ChannelRect,
  frames: ReadonlyMap<string, ChannelRect>,
  id: string,
  map: ChannelRectMap,
): Rect {
  if (entry.to) return entry.to;
  const { keys, from } = entry;
  const frame =
    typeof keys.enclosing === 'string' && keys.enclosing !== keys.x
      ? frames.get(keys.enclosing)
      : undefined;
  entry.resolving = true;
  // Entries that enclose each other have no outermost one to start from.
  const enclosing =
    frame && !frame.resolving
      ? { from: frame.from, to: resolveRect(frame, frames, id, map) }
      : undefined;
  entry.to = map(from, id, enclosing, keys);
  entry.resolving = false;
  return entry.to;
}

/** Transform explicit geometry channels alongside placements, keeping other
 *  numeric channels and any entries without a complete rectangle intact. An
 *  entry is mapped after the rectangle enclosing it, which `map` receives. */
export function mapChannelRects(
  result: LayoutResult<string>,
  map: ChannelRectMap,
): LayoutResult<string>['channels'] {
  const { channelRects, channels } = result;
  if (!channels || !channelRects?.length) return channels;
  const seen = new Set<string>();
  const reused = new Set<string>();
  for (const { x, y, w, h } of channelRects) {
    for (const key of [x, y, w, h]) {
      if (seen.has(key)) reused.add(key);
      seen.add(key);
    }
  }
  if (reused.size > 0) {
    trace('layout', `channelRects reuse keys: ${[...reused].join(', ')}`);
  }
  const output = new Map<string, Record<string, number>>();
  for (const [id, values] of channels) {
    let next = values;
    const rects: ChannelRect[] = [];
    for (const keys of channelRects) {
      const from = readChannelRect(values, keys);
      if (from) rects.push({ keys, from });
    }
    const frames = new Map(rects.map((entry) => [entry.keys.x, entry]));
    for (const entry of rects) {
      const { keys } = entry;
      const rect = resolveRect(entry, frames, id, map);
      if (next === values) next = { ...values };
      next[keys.x] = rect.x;
      next[keys.y] = rect.y;
      next[keys.w] = rect.w;
      next[keys.h] = rect.h;
    }
    output.set(id, next);
  }
  return output;
}
