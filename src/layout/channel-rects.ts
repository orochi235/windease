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

/** Transform explicit geometry channels alongside placements, keeping other
 *  numeric channels and any entries without a complete rectangle intact. */
export function mapChannelRects(
  result: LayoutResult<string>,
  map: (rect: Rect, id: string, enclosing: Rect | undefined, keys: RectChannelKeys) => Rect,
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
    const rects: { keys: RectChannelKeys; rect: Rect }[] = [];
    for (const keys of channelRects) {
      const rect = readChannelRect(values, keys);
      if (rect) rects.push({ keys, rect });
    }
    const frames = new Map(rects.map(({ keys, rect }) => [keys.x, rect]));
    for (const { keys, rect: inner } of rects) {
      const enclosing =
        typeof keys.enclosing === 'string' && keys.enclosing !== keys.x
          ? frames.get(keys.enclosing)
          : undefined;
      const rect = map(inner, id, enclosing, keys);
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
