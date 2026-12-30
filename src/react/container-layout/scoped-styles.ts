import {
  type CSSProperties,
  type RefObject,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { isIdentityView, type View } from '../../view.js';
import { listItems } from '../css-length.js';
import { watchComputedStyle } from '../stylesheet-watch.js';
import { useElementBinding } from './binding.js';
import { hasLogicalEdges } from './logical.js';
import { type ComposedStyle, FRAME_ITEM_STYLES, transformValue } from './styles.js';

const SUBSTITUTION = /\b(?:var|env)\(/i;
const COMPOSED_STYLES = new Set(['transform', 'transformOrigin', 'rotate', 'scale']);

// Skip string, URL and identifier tokens when finding em dimensions in moved CSS.
const FONT_TOKENS =
  /url\((?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\\.|[^)"'\\])*\)|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\*[\s\S]*?\*\/|([-+]?(?:\d*\.\d+|\d+)(?:e[-+]?\d+)?)em(?![\w-])|[a-z_-][\w-]*/gi;

function resolveFontUnits(value: string, pixels: number): string {
  return value.replace(FONT_TOKENS, (token, em) =>
    em === undefined ? token : `${Number(em) * pixels}px`,
  );
}

/** Sample a class transform without the generated inline view in its cascade. */
function stylesheetTransform(
  el: HTMLElement,
  css: CSSStyleDeclaration | undefined,
): string | undefined {
  const { style } = el;
  if (!style.transform) return transformValue(css?.transform);
  const view = el.ownerDocument.defaultView;
  const inline = style.cssText;
  const transition = css?.transition;
  const held =
    transition && listItems(css.transitionDuration).some((time) => Number.parseFloat(time) > 0)
      ? `${transition}, transform 0s`
      : undefined;
  if (held) style.setProperty('transition', held, 'important');
  style.removeProperty('transform');
  const authored = view?.getComputedStyle(el).transform;
  style.cssText = inline;
  if (held) {
    style.setProperty('transition', held, 'important');
    void view?.getComputedStyle(el).transform;
    style.cssText = inline;
  }
  return transformValue(authored);
}

/** Resolve values that leave the box's scope or need parsing by the layout. A
 * custom property lets the browser substitute tokens while preserving such
 * values as percentages, multi-part shorthands and auto. */
export function useScopedStyles(
  ref: RefObject<Element | null>,
  style: CSSProperties | undefined,
  fitted: boolean,
  view: View,
): { style: CSSProperties | undefined; composedStyle: ComposedStyle | null | undefined } {
  const composed = !isIdentityView(view);
  const readStyle = useRef<(() => void) | undefined>(undefined);
  const bind = useMemo(() => {
    if (!style && !composed) return null;
    const logical = hasLogicalEdges(style);
    if (!fitted && !composed && !logical) return null;
    const carriers = Object.entries(style ?? {}).flatMap(([key, value]) => {
      if (typeof value !== 'string') return [];
      const moved = fitted && (FRAME_ITEM_STYLES.has(key) || key.startsWith('transition'));
      const substitute =
        SUBSTITUTION.test(value) &&
        (moved || (logical && key.startsWith('margin')) || (composed && COMPOSED_STYLES.has(key)));
      if (!substitute && !(moved && /em\b/i.test(value))) return [];
      return [{ key, value, moved, carrier: substitute ? `--windease-scope-${key}` : undefined }];
    });
    if (carriers.length === 0 && !composed) return null;
    return function attach(element: Element) {
      const el = element as HTMLElement;
      for (const { carrier, value } of carriers) if (carrier) el.style.setProperty(carrier, value);
      const read = () => {
        const css = el.ownerDocument.defaultView?.getComputedStyle(el);
        const font = css?.fontSize;
        const pixels = font?.endsWith('px') ? Number.parseFloat(font) : undefined;
        const values = carriers.map(({ carrier, value, moved }) => {
          const scoped = carrier ? (css?.getPropertyValue(carrier).trim() ?? '') : value;
          return moved && pixels !== undefined ? resolveFontUnits(scoped, pixels) : scoped;
        });
        const individual = !!(transformValue(css?.rotate) || transformValue(css?.scale));
        const origin = composed ? css?.transformOrigin : undefined;
        const transform =
          composed && (!style?.transform || fitted) ? stylesheetTransform(el, css) : undefined;
        setResolved((previous) => {
          if (
            previous?.bind === attach &&
            previous.origin === origin &&
            previous.transform === transform &&
            previous.individual === individual &&
            values.every((value, i) => value === previous.values[i])
          )
            return previous;
          const authored: Record<string, unknown> = { ...style };
          for (const [i, { key }] of carriers.entries()) {
            if (values[i]) authored[key] = values[i];
            else delete authored[key];
          }
          return { bind: attach, values, style: authored, origin, transform, individual };
        });
      };
      readStyle.current = read;
      const Resize = el.ownerDocument.defaultView?.ResizeObserver;
      const resize = composed && Resize ? new Resize(read) : undefined;
      resize?.observe(el, { box: 'border-box' });
      const watch = watchComputedStyle(el, read, { ownStyle: false });
      read();
      return () => {
        readStyle.current = undefined;
        resize?.disconnect();
        watch.stop();
        for (const { carrier } of carriers) if (carrier) el.style.removeProperty(carrier);
      };
    };
  }, [style, fitted, composed]);
  const [resolved, setResolved] = useState<{
    bind: ((element: Element) => () => void) | null;
    values: string[];
    style: CSSProperties;
    origin: string | undefined;
    transform: string | undefined;
    individual: boolean;
  } | null>(null);
  useElementBinding(ref, bind);
  const matching = bind && resolved?.bind === bind ? resolved : undefined;
  const individual = matching?.individual ?? false;
  const transform = matching?.transform;
  // A class can add a transform while the view supplies a top-left
  // origin. Read again after that generated origin has left the cascade.
  useLayoutEffect(() => {
    if (individual || transform) readStyle.current?.();
  }, [individual, transform]);
  return {
    style: matching?.style ?? style,
    composedStyle: composed
      ? matching
        ? { origin: matching.origin, transform, individual }
        : null
      : undefined,
  };
}
