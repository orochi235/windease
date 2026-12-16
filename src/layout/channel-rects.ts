import type { LayoutResult, Rect, RectChannelKeys } from '../layout-types.js';
import { trace } from '../trace.js';

/** Transform explicit geometry channels alongside placements, keeping other
 *  numeric channels and any entries without a complete rectangle intact. */
export function mapChannelRects(
  result: LayoutResult<string>,
  map: (rect: Rect, id: string, enclosing?: Rect) => Rect,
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
    const rects: Array<{ keys: RectChannelKeys; rect: Rect }> = [];
    for (const keys of channelRects) {
      const { [keys.x]: x, [keys.y]: y, [keys.w]: w, [keys.h]: h } = values;
      if (x === undefined || y === undefined || w === undefined || h === undefined) continue;
      rects.push({ keys, rect: { x, y, w, h, z: 0 } });
    }
    for (const { keys, rect: inner } of rects) {
      let enclosing: Rect | undefined;
      for (const { rect: outer } of rects) {
        if (
          outer.x <= inner.x &&
          outer.y <= inner.y &&
          outer.x + outer.w >= inner.x + inner.w &&
          outer.y + outer.h >= inner.y + inner.h &&
          (outer.w > inner.w || outer.h > inner.h) &&
          (!enclosing || outer.w * outer.h > enclosing.w * enclosing.h)
        ) {
          enclosing = outer;
        }
      }
      const rect = map(inner, id, enclosing);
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
