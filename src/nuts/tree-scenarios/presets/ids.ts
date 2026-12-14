import type { PresetData } from '../../preset.js';

export type PresetNodeData = NonNullable<PresetData['nodes']>;

export const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'node';

/** Hands out ids unique within one translation, suffixing a repeat. */
export function idMint(
  reserved: Iterable<string> = [],
  normalize: (want: string) => string = slug,
): (want: string) => string {
  const used = new Set(reserved);
  const nextSuffix = new Map<string, number>();
  return (want) => {
    const base = normalize(want);
    let n = nextSuffix.get(base) ?? 1;
    let id = n === 1 ? base : `${base}-${n}`;
    while (used.has(id)) id = `${base}-${++n}`;
    used.add(id);
    nextSuffix.set(base, n + 1);
    return id;
  };
}
