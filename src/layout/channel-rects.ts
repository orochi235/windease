import type { LayoutResult, Rect } from '../layout-types.js';

/** Transform explicit geometry channels alongside placements, keeping other
 *  numeric channels and any entries without a complete rectangle intact. */
export function mapChannelRects(
  result: LayoutResult<string>,
  map: (rect: Rect, id: string) => Rect,
): LayoutResult<string>['channels'] {
  const { channelRects, channels } = result;
  if (!channels || !channelRects?.length) return channels;
  const output = new Map<string, Record<string, number>>();
  for (const [id, values] of channels) {
    let next = values;
    for (const keys of channelRects) {
      const x = values[keys.x];
      const y = values[keys.y];
      const w = values[keys.w];
      const h = values[keys.h];
      if (x === undefined || y === undefined || w === undefined || h === undefined) continue;
      const rect = map({ x, y, w, h, z: 0 }, id);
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
