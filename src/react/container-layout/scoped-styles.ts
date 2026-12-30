import { type CSSProperties, type RefObject, useMemo, useState } from 'react';
import { isIdentityView, type View } from '../../view.js';
import { watchComputedStyle } from '../stylesheet-watch.js';
import { useElementBinding } from './binding.js';
import { hasLogicalEdges } from './logical.js';
import { FRAME_ITEM_STYLES } from './styles.js';

const SUBSTITUTION = /\b(?:var|env)\(/i;
const COMPOSED_STYLES = new Set(['transform', 'transformOrigin', 'rotate', 'scale']);

/** Resolve values that leave the box's scope or need parsing by the layout. A
 * custom property lets the browser substitute tokens while preserving such
 * values as percentages, multi-part shorthands and auto. */
export function useScopedStyles(
  ref: RefObject<Element | null>,
  style: CSSProperties | undefined,
  fitted: boolean,
  view: View,
): CSSProperties | undefined {
  const composed = !isIdentityView(view);
  const bind = useMemo(() => {
    if (!style) return null;
    const logical = hasLogicalEdges(style);
    const carriers = Object.entries(style).flatMap(([key, value]) =>
      typeof value === 'string' &&
      SUBSTITUTION.test(value) &&
      ((fitted && (FRAME_ITEM_STYLES.has(key) || key.startsWith('transition'))) ||
        (logical && key.startsWith('margin')) ||
        (composed && COMPOSED_STYLES.has(key)))
        ? [{ key, value, carrier: `--windease-scope-${key}` }]
        : [],
    );
    if (carriers.length === 0) return null;
    return function attach(element: Element) {
      const el = element as HTMLElement;
      for (const { carrier, value } of carriers) el.style.setProperty(carrier, value);
      const read = () => {
        const css = el.ownerDocument.defaultView?.getComputedStyle(el);
        const values = carriers.map(({ carrier }) => css?.getPropertyValue(carrier).trim() ?? '');
        setResolved((previous) => {
          if (previous?.bind === attach && values.every((value, i) => value === previous.values[i]))
            return previous;
          const authored: Record<string, unknown> = { ...style };
          for (const [i, { key }] of carriers.entries()) {
            if (values[i]) authored[key] = values[i];
            else delete authored[key];
          }
          return { bind: attach, values, style: authored };
        });
      };
      const watch = watchComputedStyle(el, read);
      read();
      return () => {
        watch.stop();
        for (const { carrier } of carriers) el.style.removeProperty(carrier);
      };
    };
  }, [style, fitted, composed]);
  const [resolved, setResolved] = useState<{
    bind: ((element: Element) => () => void) | null;
    values: string[];
    style: CSSProperties;
  } | null>(null);
  useElementBinding(ref, bind);
  return bind && resolved?.bind === bind ? resolved.style : style;
}
