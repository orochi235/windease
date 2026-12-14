import type { Size } from '../../layout-types.js';
import type { Preset, PresetNode } from '../preset.js';
import type { PackStrategyId } from './strategies.js';

/** `[w, h]`, `[w, h, title]`, or `null` for an item not measured yet. */
export type Box = readonly [number, number] | readonly [number, number, string] | null;

export interface PackPresetInput {
  id: string;
  source: string;
  stress: string;
  description: string;
  viewport: Size;
  strategy: PackStrategyId;
  config?: Record<string, unknown>;
  boxes: readonly Box[];
  /** Per box, the shape the content reports as `hints.aspect`. */
  aspects?: readonly number[];
  /** The product look, as `data.css`. */
  css?: string;
}

export function packPreset({
  id,
  source,
  stress,
  description,
  viewport,
  strategy,
  config,
  boxes,
  aspects,
  css,
}: PackPresetInput): Preset {
  const children: PresetNode[] = boxes.map((box, i) => {
    const node: PresetNode = { id: `${id}#${i}` };
    const aspect = aspects?.[i];
    if (box) {
      node.hints = { preferredSize: { w: box[0], h: box[1] } };
      if (box[2] !== undefined) node.meta = { title: box[2] };
    }
    if (aspect !== undefined) node.hints = { ...node.hints, aspect };
    return node;
  });
  return {
    id,
    source,
    stress,
    description,
    viewport,
    mechanics: { id: `${id}:root`, kind: 'zone', strategy, config: config ?? {} },
    data: { children: { [`${id}:root`]: children }, ...(css === undefined ? {} : { css }) },
  };
}

export const repeat = (n: number, box: Box): Box[] => Array.from({ length: n }, () => box);
