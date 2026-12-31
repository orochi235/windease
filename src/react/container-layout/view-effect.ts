import {
  type CSSProperties,
  type RefObject,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { listItems } from '../../css-length.js';
import { isIdentityView, type View, viewTransform } from '../../view.js';
import { milliseconds } from '../css-transitions.js';
import { watchComputedStyle } from '../stylesheet-watch.js';
import { useElementBinding } from './binding.js';
import { originOffsets, transformValue } from './styles.js';

export function supportsViewEffect(): boolean {
  return typeof Element !== 'undefined' && typeof Element.prototype.animate === 'function';
}

const sameView = (a: View, b: View) => a.x === b.x && a.y === b.y && a.scale === b.scale;

function localTransform(view: View, origin: string): string {
  const transform = viewTransform(view);
  if (!transform) return 'translate(0px, 0px) scale(1)';
  const [x, y] = originOffsets(origin);
  return `translate(calc(-1 * ${x}), calc(-1 * ${y})) ${transform} translate(${x}, ${y})`;
}

function transformTiming(css: CSSStyleDeclaration): {
  duration: number;
  delay: number;
  easing: string;
} {
  const properties = listItems(css.transitionProperty || 'all');
  let index = -1;
  for (const [i, property] of properties.entries()) {
    if (property === 'transform' || property === 'all') index = i;
  }
  const durations = listItems(css.transitionDuration);
  const delays = listItems(css.transitionDelay);
  const easings = listItems(css.transitionTimingFunction);
  return index < 0
    ? { duration: 0, delay: 0, easing: 'linear' }
    : {
        duration: milliseconds(durations[index % durations.length]),
        delay: milliseconds(delays[index % delays.length]),
        easing: easings[index % easings.length] || 'ease',
      };
}

/** Compose generated pan and zoom after the browser's authored transform. */
export function useViewEffect(
  ref: RefObject<Element | null>,
  view: View,
  authoredStyle: CSSProperties | undefined,
): void {
  const [retained, setRetained] = useState(false);
  const desired = useRef(view);
  const update = useRef<((view: View, styleChanged: boolean) => void) | null>(null);
  useLayoutEffect(() => {
    desired.current = view;
  }, [view]);
  const attach = useCallback((element: Element) => {
    const el = element as HTMLElement;
    const win = el.ownerDocument.defaultView!;
    const style = el.style;
    let from = desired.current;
    let target = from;
    let origin = win.getComputedStyle(el).transformOrigin;
    let important: string | undefined;
    let saved: { value: string; priority: string; written: string } | undefined;
    const animation = el.animate([], { duration: 1, fill: 'both', composite: 'add' });
    animation.pause();
    animation.currentTime = 0;
    const effect = animation.effect as KeyframeEffect;
    const rewrite = () =>
      effect.setKeyframes([
        { transform: localTransform(from, origin) },
        { transform: localTransform(target, origin) },
      ]);
    const restore = () => {
      if (
        saved &&
        style.getPropertyValue('transform') === saved.written &&
        style.getPropertyPriority('transform') === 'important'
      ) {
        if (saved.value) style.setProperty('transform', saved.value, saved.priority);
        else style.removeProperty('transform');
      }
      saved = undefined;
    };
    const writeImportant = () => {
      if (important === undefined || isIdentityView(target)) return;
      const value = style.getPropertyValue('transform');
      const priority = style.getPropertyPriority('transform');
      style.setProperty(
        'transform',
        `${transformValue(important) ?? ''} ${localTransform(target, origin)}`.trim(),
        'important',
      );
      saved = { value, priority, written: style.getPropertyValue('transform') };
    };
    const refresh = () => {
      restore();
      const css = win.getComputedStyle(el);
      origin = css.transformOrigin;
      // Probe the generated effect without changing the authored cascade.
      effect.setKeyframes([{ transform: 'none' }, { transform: 'none' }]);
      const underlying = css.transform;
      effect.setKeyframes([{ transform: 'translateX(1px)' }, { transform: 'translateX(1px)' }]);
      important = css.transform === underlying ? underlying : undefined;
      rewrite();
      writeImportant();
    };
    const watch = watchComputedStyle(el, refresh, { ownStyle: false });
    const resize = win.ResizeObserver && new win.ResizeObserver(refresh);
    resize?.observe(el, { box: 'border-box' });
    refresh();
    setRetained(true);
    animation.onfinish = () => {
      if (animation.playState === 'finished' && isIdentityView(target)) setRetained(false);
    };
    const change = (next: View, styleChanged: boolean) => {
      if (styleChanged) refresh();
      if (sameView(target, next)) return;
      const progress = effect.getComputedTiming().progress ?? 1;
      const previous = target;
      from = {
        x: from.x + (previous.x - from.x) * progress,
        y: from.y + (previous.y - from.y) * progress,
        scale: from.scale + (previous.scale - from.scale) * progress,
      };
      target = next;
      if (important !== undefined) {
        restore();
        writeImportant();
        if (isIdentityView(next)) setRetained(false);
        return;
      }
      const timing = transformTiming(win.getComputedStyle(el));
      if (timing.duration > 0 && timing.duration + timing.delay > 0) {
        effect.updateTiming(timing);
        rewrite();
        animation.currentTime = 0;
        animation.play();
      } else {
        from = target;
        animation.pause();
        effect.updateTiming({ duration: 1, delay: 0, easing: 'linear' });
        rewrite();
        animation.currentTime = 0;
        if (isIdentityView(next)) setRetained(false);
      }
    };
    update.current = change;
    return () => {
      update.current = null;
      watch.stop();
      resize?.disconnect();
      animation.onfinish = null;
      animation.cancel();
      restore();
    };
  }, []);
  useElementBinding(
    ref,
    supportsViewEffect() && (retained || !isIdentityView(view)) ? attach : null,
  );
  const previousStyle = useRef(authoredStyle);
  useLayoutEffect(() => {
    update.current?.(view, previousStyle.current !== authoredStyle);
    previousStyle.current = authoredStyle;
  }, [view, authoredStyle]);
}
