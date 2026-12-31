import { listItems } from '../css-length.js';

export function milliseconds(time: string | undefined): number {
  return time ? (Number.parseFloat(time) || 0) * (time.endsWith('ms') ? 1 : 1000) : 0;
}

export function canTransition(
  css: CSSStyleDeclaration,
  matches: (property: string) => boolean,
): boolean {
  const properties = listItems(css.transitionProperty || 'all');
  const durations = listItems(css.transitionDuration ?? '');
  const delays = listItems(css.transitionDelay ?? '');
  return properties.some(
    (property, index) =>
      matches(property) &&
      Math.max(0, milliseconds(durations[index % durations.length])) +
        milliseconds(delays[index % delays.length]) >
        0,
  );
}
