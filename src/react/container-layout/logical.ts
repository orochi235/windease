import type { CSSProperties } from 'react';
import { components } from '../../css-length.js';

/** The computed CSS that decides which physical side a logical one is. */
export interface WritingAxes {
  direction: string;
  writingMode: string;
}

const SIDES = ['Top', 'Right', 'Bottom', 'Left'] as const;
type Side = (typeof SIDES)[number];
type Edge = CSSProperties['marginTop'];

const LOGICAL = /^(margin|inset|scrollMargin)(Inline|Block)(Start|End)?$/;

/** Whether `style` sets an edge that a writing direction resolves. */
export function hasLogicalEdges(style: CSSProperties | undefined): boolean {
  for (const key in style) if (LOGICAL.test(key)) return true;
  return false;
}

/** The physical side each axis starts at. */
function startSides({ direction, writingMode }: WritingAxes): { Inline: Side; Block: Side } {
  const rtl = direction === 'rtl';
  if (!/^(vertical|sideways)-/.test(writingMode)) {
    return { Inline: rtl ? 'Right' : 'Left', Block: 'Top' };
  }
  return {
    Inline: rtl === (writingMode === 'sideways-lr') ? 'Top' : 'Bottom',
    Block: writingMode.endsWith('-lr') ? 'Left' : 'Right',
  };
}

const SELF_ALIGNMENT = /\bself-(start|end)\b/i;

export function resolvesSelfAlignment(style: CSSProperties | undefined): boolean {
  return SELF_ALIGNMENT.test(`${style?.alignSelf} ${style?.justifySelf} ${style?.placeSelf}`);
}

/** Resolve self-alignment on the frame's physical axis using the box's start side. */
export function physicalSelfAlignment(
  key: string,
  value: unknown,
  axes: WritingAxes | null,
  parentAxes: WritingAxes | null,
): unknown {
  if (
    (key !== 'alignSelf' && key !== 'justifySelf' && key !== 'placeSelf') ||
    typeof value !== 'string' ||
    !SELF_ALIGNMENT.test(value) ||
    !axes ||
    !parentAxes
  )
    return value;
  const box = startSides(axes);
  const parent = startSides(parentAxes);
  const horizontal = (side: Side) => side === 'Left' || side === 'Right';
  const resolve = (keyword: string, start: Side) => {
    const own = horizontal(start) === horizontal(box.Inline) ? box.Inline : box.Block;
    return keyword.replace(SELF_ALIGNMENT, (_match, edge: string) =>
      (edge.toLowerCase() === 'start') === (own === start) ? 'start' : 'end',
    );
  };
  if (key === 'alignSelf') return resolve(value, parent.Block);
  if (key === 'justifySelf') return resolve(value, parent.Inline);
  const [first = value, second = first] =
    value.match(/(?:(?:safe|unsafe|first|last)\s+)?\S+/gi) ?? [];
  return `${resolve(first, parent.Block)} ${resolve(second, parent.Inline)}`;
}

const longhand = (family: string, side: Side) =>
  family === 'inset' ? side.toLowerCase() : `${family}${side}`;

/**
 * `style` with its logical margins, insets and scroll margins as the physical sides they
 * land on, later entries winning as they do in CSS. A family with a logical edge comes
 * back as longhands only, so no shorthand is left to clear one when the direction turns.
 * With no axes read yet, logical edges are left out.
 */
export function physicalEdges(style: CSSProperties, axes: WritingAxes | null): CSSProperties {
  if (!hasLogicalEdges(style)) return style;
  const entries = Object.entries(style) as [string, Edge][];
  if (!axes) return Object.fromEntries(entries.filter(([key]) => !LOGICAL.test(key)));
  const start = startSides(axes);
  const families = new Set(entries.flatMap(([key]) => LOGICAL.exec(key)?.[1] ?? []));
  const owner = new Map<string, { family: string; side?: Side }>();
  for (const family of families) {
    owner.set(family, { family });
    for (const side of SIDES) owner.set(longhand(family, side), { family, side });
  }
  const out: Record<string, Edge> = {};
  for (const [key, value] of entries) {
    if (value === '' || value === undefined) continue;
    const logical = LOGICAL.exec(key);
    const physical = owner.get(key);
    if (!logical && (!physical || physical.side)) {
      out[key] = value;
      continue;
    }
    const parts: Edge[] = typeof value === 'string' ? components(value) : [value];
    const [first, second = first, third = first, fourth = second] = parts;
    if (first === undefined) continue;
    if (logical) {
      const [, family, axis, edge] = logical as unknown as [
        string,
        string,
        'Inline' | 'Block',
        'Start' | 'End' | undefined,
      ];
      const near = start[axis];
      const far = SIDES[(SIDES.indexOf(near) + 2) % 4]!;
      if (edge !== 'End') out[longhand(family, near)] = first;
      if (edge !== 'Start') out[longhand(family, far)] = edge ? first : second;
    } else if (physical) {
      for (const [i, side] of SIDES.entries()) {
        out[longhand(physical.family, side)] = [first, second, third, fourth][i];
      }
    }
  }
  return out;
}
