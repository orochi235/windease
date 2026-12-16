function formattedShare(value: number): string {
  const rounded = value.toFixed(3);
  return value > 0 && rounded === '0.000' ? '<0.001' : rounded;
}

/** `placement.share` as a story readout: a bare number, or its axes. */
export function shareLabel(share: unknown): string | undefined {
  if (typeof share === 'number') return formattedShare(share);
  if (typeof share !== 'object' || share === null) return undefined;
  const parts = Object.entries(share as Record<string, unknown>)
    .filter((e): e is [string, number] => typeof e[1] === 'number')
    .map(([axis, v]) => `${axis} ${formattedShare(v)}`);
  return parts.length > 0 ? parts.join(', ') : undefined;
}
