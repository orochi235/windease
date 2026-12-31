import {
  type CSSProperties,
  type RefObject,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { isIdentityView, type View } from '../../view.js';
import { replaceDimensions } from '../../css-length.js';
import { canTransition } from '../css-transitions.js';
import { watchComputedStyle } from '../stylesheet-watch.js';
import { useElementBinding } from './binding.js';
import { hasLogicalEdges } from './logical.js';
import { type ComposedStyle, movesToFrame, transformValue } from './styles.js';

const SUBSTITUTION = /\b(?:var|env)\(/i;
const COMPOSED_STYLES = new Set(['transform', 'transformOrigin', 'rotate', 'scale']);

const FONT_UNITS = ['em', 'ex', 'ch', 'cap', 'ic', 'lh'] as const;
const FONT_LENGTH = /(?:em|ex|ch|cap|ic|lh)\b/i;
const fontProperties = new WeakMap<Document, ReadonlyMap<string, string>>();

function fontLengths(doc: Document): ReadonlyMap<string, string> {
  const known = fontProperties.get(doc);
  if (known) return known;
  const css = doc.defaultView?.CSS;
  const properties = new Map<string, string>();
  if (css?.registerProperty) {
    for (const unit of FONT_UNITS) {
      if (!css.supports('width', `1${unit}`)) continue;
      const name = `--windease-font-${unit}`;
      try {
        css.registerProperty({ name, syntax: '<length>', initialValue: '0px', inherits: false });
      } catch (error) {
        // More than one copy of the library can register the same lengths.
        if (!(error instanceof DOMException) || error.name !== 'InvalidModificationError')
          throw error;
      }
      properties.set(unit, name);
    }
  }
  fontProperties.set(doc, properties);
  return properties;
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
    transition && canTransition(css, (property) => property === 'all' || property === 'transform')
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
      if (typeof value !== 'string' || value === '') return [];
      const moved = fitted && movesToFrame(key, value);
      const substitute =
        SUBSTITUTION.test(value) &&
        (moved || (logical && key.startsWith('margin')) || (composed && COMPOSED_STYLES.has(key)));
      if (!substitute && !(moved && FONT_LENGTH.test(value))) return [];
      return [{ key, value, moved, carrier: substitute ? `--windease-scope-${key}` : undefined }];
    });
    if (carriers.length === 0 && !composed) return null;
    return function attach(element: Element) {
      const el = element as HTMLElement;
      const fontLengthsUsed = carriers.some(({ moved }) => moved)
        ? fontLengths(el.ownerDocument)
        : undefined;
      for (const [unit, property] of fontLengthsUsed ?? [])
        el.style.setProperty(property, `1${unit}`);
      for (const { carrier, value } of carriers) if (carrier) el.style.setProperty(carrier, value);
      const read = () => {
        const css = el.ownerDocument.defaultView?.getComputedStyle(el);
        const font = css?.fontSize;
        const pixels = font?.endsWith('px') ? Number.parseFloat(font) : undefined;
        const values = carriers.map(({ carrier, value, moved }) => {
          const scoped = carrier ? (css?.getPropertyValue(carrier).trim() ?? '') : value;
          if (!moved) return scoped;
          return replaceDimensions(scoped, (amount, unit, token) => {
            const property = fontLengthsUsed?.get(unit);
            const length = property && css?.getPropertyValue(property).trim();
            const factor = length?.endsWith('px')
              ? Number.parseFloat(length)
              : unit === 'em'
                ? pixels
                : undefined;
            return factor === undefined ? token : `${amount * factor}px`;
          });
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
      const fonts = fontLengthsUsed?.size ? el.ownerDocument.fonts : undefined;
      fonts?.addEventListener('loadingdone', read);
      read();
      return () => {
        fonts?.removeEventListener('loadingdone', read);
        for (const property of fontLengthsUsed?.values() ?? []) el.style.removeProperty(property);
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
