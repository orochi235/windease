import type { PresetData } from '../../preset.js';

export type PresetNodeData = NonNullable<PresetData['nodes']>;

export const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'node';

/** Hands out ids unique within one translation, suffixing a repeat. */
export function idMint(): (want: string) => string {
  const used = new Map<string, number>();
  return (want) => {
    const base = slug(want);
    const n = used.get(base) ?? 0;
    used.set(base, n + 1);
    return n === 0 ? base : `${base}-${n + 1}`;
  };
}
