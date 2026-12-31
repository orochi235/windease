import {
  type CSSProperties,
  type RefObject,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { replaceDimensions } from '../../css-length.js';
import { isIdentityView, type View } from '../../view.js';
import { composedParent } from '../../view-dom.js';
import { canTransition } from '../css-transitions.js';
import { watchComputedStyle } from '../stylesheet-watch.js';
import { useElementBinding } from './binding.js';
import { hasLogicalEdges } from './logical.js';
import { type ComposedStyle, movesToFrame, transformValue } from './styles.js';
import { supportsViewEffect } from './view-effect.js';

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

const px = (value: string | undefined): number | undefined =>
  value?.endsWith('px') ? Number.parseFloat(value) : undefined;

/**
 * One font-relative `unit` in pixels, at the size the font is drawn now. During a font
 * transition WebKit resolves a registered length against the font it is heading for, while
 * `font-size` says where it has got to, so the lengths are scaled by the one over the other.
 */
export function fontUnitPixels(
  css: CSSStyleDeclaration | undefined,
  unit: string,
  properties: ReadonlyMap<string, string> | undefined,
): number | undefined {
  const registered = (name: string) => {
    const property = properties?.get(name);
    return property ? px(css?.getPropertyValue(property).trim()) : undefined;
  };
  const font = px(css?.fontSize);
  if (unit === 'em') return font ?? registered('em');
  // A line height in pixels need not follow the font.
  const line = unit === 'lh' ? px(css?.lineHeight) : undefined;
  if (line !== undefined) return line;
  const length = registered(unit);
  const em = registered('em');
  return length !== undefined && font !== undefined && em ? (length * font) / em : length;
}

const FONT_EFFECT = /^(?:font|line-?height|--)/i;
const running = (animation: Animation) => animation.pending || animation.playState === 'running';

function fontEffects(el: Element): Animation[] {
  const effects: Animation[] = [];
  for (let node: Element | null = el; node; node = composedParent(node)) {
    for (const animation of node.getAnimations?.() ?? []) {
      if (!running(animation)) continue;
      const changesFont =
        'transitionProperty' in animation
          ? FONT_EFFECT.test(String(animation.transitionProperty))
          : (animation.effect as KeyframeEffect | null)
              ?.getKeyframes?.()
              .some((keyframe) => Object.keys(keyframe).some((key) => FONT_EFFECT.test(key)));
      if (changesFont) effects.push(animation);
    }
  }
  return effects;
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
  const native = supportsViewEffect();
  const composed = !native && !isIdentityView(view);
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
      let usesFont = false;
      let individual = false;
      let origin: string | undefined;
      let transform: string | undefined;
      const read = (fontOnly = false) => {
        const css = el.ownerDocument.defaultView?.getComputedStyle(el);
        usesFont = false;
        const values = carriers.map(({ carrier, value, moved }) => {
          const scoped = carrier ? (css?.getPropertyValue(carrier).trim() ?? '') : value;
          if (!moved) return scoped;
          usesFont ||= FONT_LENGTH.test(scoped);
          return replaceDimensions(scoped, (amount, unit, token) => {
            const factor = fontUnitPixels(css, unit, fontLengthsUsed);
            return factor === undefined ? token : `${amount * factor}px`;
          });
        });
        if (!fontOnly) {
          individual = !!(transformValue(css?.rotate) || transformValue(css?.scale));
          origin = composed ? css?.transformOrigin : undefined;
          transform = composed && !style?.transform ? stylesheetTransform(el, css) : undefined;
        }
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
      const win = el.ownerDocument.defaultView;
      let effects: Animation[] = [];
      let frame: number | undefined;
      const tick = () => {
        frame = undefined;
        read(true);
        if (usesFont && effects.some(running)) frame = win?.requestAnimationFrame(tick);
        else effects = [];
      };
      const refresh = () => {
        read();
        if (!usesFont) return;
        effects = fontEffects(el);
        if (frame === undefined && effects.length) frame = win?.requestAnimationFrame(tick);
      };
      readStyle.current = refresh;
      const Resize = el.ownerDocument.defaultView?.ResizeObserver;
      const resize = composed && Resize ? new Resize(refresh) : undefined;
      resize?.observe(el, { box: 'border-box' });
      const watch = watchComputedStyle(el, refresh, { ownStyle: false });
      const fonts = fontLengthsUsed?.size ? el.ownerDocument.fonts : undefined;
      fonts?.addEventListener('loadingdone', refresh);
      refresh();
      return () => {
        if (frame !== undefined) win?.cancelAnimationFrame(frame);
        fonts?.removeEventListener('loadingdone', refresh);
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
    composedStyle: native
      ? null
      : composed
        ? matching
          ? { origin: matching.origin, transform, individual }
          : null
        : undefined,
  };
}
