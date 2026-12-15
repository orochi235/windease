import type { Preset, PresetNode } from '../../preset.js';

/** The two halves of a preset a builder returns, spread into the preset literal. */
export type Halves = Pick<Preset, 'mechanics' | 'data'>;

/** A cell covering `cols × rows` cells, untitled. */
export const span = (id: string, cols = 1, rows = 1): PresetNode => ({
  id,
  placement: cols === 1 && rows === 1 ? {} : { span: { cols, rows } },
});

/** A titled child covering `cols × rows` cells. */
export const tile = (id: string, cols = 1, rows = 1, title = id): PresetNode => ({
  ...span(id, cols, rows),
  meta: { title },
});

/** `node` with its top-left corner at `col, row`. */
export const at = (node: PresetNode, col: number, row: number): PresetNode => ({
  ...node,
  placement: { ...node.placement, cell: { col, row } },
});

/** A content container's children are apps unless a child says otherwise. */
export const APP: NonNullable<PresetNode['item']> = { kind: 'app' };

export const icons = (prefix: string, n: number, names: readonly string[] = []): PresetNode[] =>
  Array.from({ length: n }, (_, i) => tile(`${prefix}-${i + 1}`, 1, 1, names[i] ?? `App ${i + 1}`));

/** Give each icon a color once, so the color follows the app when it moves. */
export function iconColors(nodes: PresetNode[], classes: readonly string[]): PresetNode[] {
  return nodes.map((node, i) => ({
    ...node,
    meta: { ...node.meta, className: classes[i % classes.length] },
  }));
}
