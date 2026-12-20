import { type RefObject, useLayoutEffect, useMemo, useRef } from 'react';
import { trace, type View } from '../index.js';
import { borderBoxSize, composedParent } from '../view-dom.js';
import { useElementBinding } from './useContainerLayout.js';

/**
 * The end margin that makes a box take up only what `view` draws of it.
 * A transformed box still takes up its CSS size in its parent.
 */
export function pulledMargin(margin: number, size: number, offset: number, scale: number): number {
  return margin + Math.max(0, offset + size * scale) - size;
}

const SIZE_PROPERTY = /^(all|margin.*|(min-|max-)?(width|height|inline-size|block-size)|flex.*)$/;

/**
 * Inline declarations laid over the ones React writes. Each is `!important`,
 * which React never writes, so a declaration React has since replaced is
 * recognized and left alone.
 */
class StyleOverlay {
  private readonly written: {
    property: string;
    value: string;
    under: { property: string; value: string; priority: string };
  }[] = [];

  constructor(private readonly style: CSSStyleDeclaration) {}

  put(property: string, value: string): void {
    const { style } = this;
    let under = property;
    // A shorthand holding var() reads as empty through its longhands.
    if (!style.getPropertyValue(property)) {
      const shorthand = property.split('-')[0]!;
      if (style.getPropertyValue(shorthand)) under = shorthand;
    }
    const prior = {
      property: under,
      value: style.getPropertyValue(under),
      priority: style.getPropertyPriority(under),
    };
    style.setProperty(property, value, 'important');
    this.written.push({ property, value: style.getPropertyValue(property), under: prior });
  }

  strip(): void {
    const { style } = this;
    for (let entry = this.written.pop(); entry; entry = this.written.pop()) {
      const { property, value, under } = entry;
      if (style.getPropertyPriority(property) !== 'important') continue;
      if (style.getPropertyValue(property) !== value) continue;
      style.removeProperty(property);
      if (under.value) style.setProperty(under.property, under.value, under.priority);
    }
  }
}

/** The element whose layout places `el`, past wrappers that generate no box. */
function layoutParent(el: Element, css: (el: Element) => CSSStyleDeclaration): Element | null {
  let parent = composedParent(el);
  while (parent && css(parent).display === 'contents') parent = composedParent(parent);
  return parent;
}

const px = (value: string) => Number.parseFloat(value) || 0;

class Footprint {
  private readonly overlay: StyleOverlay;
  private readonly transitions: StyleOverlay;
  private readonly css: (el: Element) => CSSStyleDeclaration;
  private readonly sizes: ResizeObserver | undefined;
  private readonly styles: MutationObserver | undefined;
  private readonly children: MutationObserver | undefined;
  private parent: Element | null = null;
  private guard: HTMLElement | undefined;
  private settled = '';

  constructor(
    private readonly el: HTMLElement,
    private readonly view: { readonly current: View },
  ) {
    const win = el.ownerDocument.defaultView!;
    this.css = (target) => win.getComputedStyle(target);
    this.overlay = new StyleOverlay(el.style);
    this.transitions = new StyleOverlay(el.style);
    this.sizes = win.ResizeObserver && new win.ResizeObserver(this.remeasure);
    this.styles = win.MutationObserver && new win.MutationObserver(this.remeasure);
    this.children =
      win.MutationObserver &&
      new win.MutationObserver(() => {
        this.parent = null;
        this.remeasure();
      });
    for (let node: Element | null = el; node; node = composedParent(node)) {
      this.styles?.observe(node, { attributes: true });
    }
    win.addEventListener('resize', this.remeasure);
    el.addEventListener('transitionend', this.transitioned);
    this.settle();
  }

  private readonly remeasure = () => {
    this.settled = '';
    this.settle();
  };

  /**
   * Firefox and WebKit keep the scroll range they worked out while the
   * transform was still on its way. Writing the margins again refreshes it.
   */
  private readonly transitioned = (event: TransitionEvent) => {
    if (event.target === this.el) this.remeasure();
  };

  private key(): string {
    const { x, y, scale } = this.view.current;
    return `${x},${y},${scale}|${this.el.className}|${this.el.style.cssText}`;
  }

  settle(): void {
    if (this.key() === this.settled) return;
    const { el, overlay } = this;
    const { x, y, scale } = this.view.current;
    this.holdTransitions(this.css(el));
    overlay.strip();
    const own = this.css(el);
    const parent = layoutParent(el, this.css);
    const outer = parent ? this.css(parent) : undefined;
    const item = /flex|grid/.test(outer?.display ?? '');
    this.watch(parent, item);
    // Only an in-flow box adds its untransformed bounds to the scroll range.
    if (parent && outer && own.position !== 'absolute' && own.position !== 'fixed') {
      const writing = outer.writingMode ?? '';
      const vertical = /^(vertical|sideways)-/.test(writing);
      const rtl = outer.direction === 'rtl';
      // The transform holds the top-left corner. Where a line or the blocks
      // start at the other side, the same end margin holds that side instead.
      const fromRight = vertical ? writing.endsWith('-rl') : rtl;
      const fromBottom = vertical && rtl !== (writing === 'sideways-lr');
      const room = {
        w: parent.clientWidth - px(outer.paddingLeft) - px(outer.paddingRight),
        h: parent.clientHeight - px(outer.paddingTop) - px(outer.paddingBottom),
      };
      const margin = {
        top: px(own.marginTop),
        right: px(own.marginRight),
        bottom: px(own.marginBottom),
        left: px(own.marginLeft),
      };
      const natural = borderBoxSize(el);
      const css = { w: own.width, h: own.height };
      if (item) {
        // An `auto` start margin would take up the room the end margin frees.
        overlay.put('margin-top', `${margin.top}px`);
        overlay.put('margin-left', `${margin.left}px`);
      }
      // Elsewhere an end margin would undo `margin: auto` centering.
      const pullY = !vertical || item || fromBottom || margin.top + natural.h > room.h + 0.5;
      if (pullY) {
        overlay.put('margin-bottom', `${pulledMargin(margin.bottom, natural.h, y, scale)}px`);
        // With less to scroll, a scrollbar may have gone and left more width.
        natural.w = borderBoxSize(el).w;
        css.w = this.css(el).width;
      }
      const pullX = vertical || item || fromRight || margin.left + natural.w > room.w + 0.5;
      if (pullX) {
        overlay.put('margin-right', `${pulledMargin(margin.right, natural.w, x, scale)}px`);
      }
      const now = borderBoxSize(el);
      const grewX = pullX && Math.abs(now.w - natural.w) > 0.01;
      const grewY = Math.abs(now.h - natural.h) > 0.01;
      if (grewX) overlay.put('width', css.w);
      if (grewY && (item || vertical)) overlay.put('height', css.h);
      if ((grewX || grewY) && outer.display.includes('flex')) {
        overlay.put('flex-grow', '0');
        overlay.put('flex-shrink', '0');
        overlay.put('flex-basis', 'auto');
      } else if (grewY && pullY && !item && !vertical) {
        // A height that follows the parent's, which lost a scrollbar.
        overlay.put('margin-bottom', `${pulledMargin(margin.bottom, now.h, y, scale)}px`);
      }
      this.guardMargin(!item && !vertical);
      trace(
        'layout',
        `zoomed footprint: ${natural.w}×${natural.h} at ${scale} → margin-right ${el.style.marginRight}, margin-bottom ${el.style.marginBottom}`,
      );
    } else this.guardMargin(false);
    this.settled = this.key();
    // Everything these would report has just been read.
    this.styles?.takeRecords();
  }

  /** A transition on what is written here would be read half way through. */
  private holdTransitions(own: CSSStyleDeclaration): void {
    const running = (own.transitionDuration ?? '').split(',').some((time) => px(time) > 0);
    const properties = (own.transitionProperty ?? '').split(',').map((name) => name.trim());
    if (!running || !properties.some((name) => SIZE_PROPERTY.test(name))) return;
    const held = properties.map((name) =>
      name === 'all' ? 'transform' : SIZE_PROPERTY.test(name) ? '-windease-held' : name,
    );
    this.transitions.put('transition-property', held.join(', '));
  }

  /**
   * The margin of a last child collapses through a plain parent, which then
   * keeps the box's CSS height. An empty box after it stops that.
   */
  private guardMargin(wanted: boolean): void {
    let next: Element | null = null;
    if (wanted) {
      let node: Element = this.el;
      while (node !== this.parent && !next) {
        next = node.nextElementSibling;
        while (next && (next === this.guard || this.leavesFlow(next))) {
          next = next.nextElementSibling;
        }
        const up = composedParent(node);
        if (!up) break;
        node = up;
      }
    }
    if (!wanted || next) {
      this.guard?.remove();
      this.guard = undefined;
    } else if (!this.guard?.isConnected) {
      this.guard = this.el.ownerDocument.createElement('div');
      this.guard.setAttribute('aria-hidden', 'true');
      this.guard.style.display = 'flow-root';
      this.el.after(this.guard);
    }
  }

  private leavesFlow(el: Element): boolean {
    const { display, position } = this.css(el);
    return display === 'none' || position === 'absolute' || position === 'fixed';
  }

  private watch(parent: Element | null, item: boolean): void {
    if (parent === this.parent) return;
    this.parent = parent;
    this.sizes?.disconnect();
    this.children?.disconnect();
    this.sizes?.observe(this.el, { box: 'border-box' });
    if (!parent) return;
    this.sizes?.observe(parent);
    this.children?.observe(parent, { childList: true });
    // An item's share of the line depends on its siblings.
    if (item) for (const child of parent.children) this.sizes?.observe(child);
  }

  release(): void {
    this.sizes?.disconnect();
    this.styles?.disconnect();
    this.children?.disconnect();
    this.el.ownerDocument.defaultView?.removeEventListener('resize', this.remeasure);
    this.el.removeEventListener('transitionend', this.transitioned);
    this.overlay.strip();
    // Read once before transitions come back, so the strip does not run one.
    void borderBoxSize(this.el);
    this.transitions.strip();
    this.guard?.remove();
    this.guard = undefined;
  }
}

/**
 * While a container is drawn smaller than its box, give the box the footprint
 * of what is drawn, so nothing around it leaves room for the rest. The box
 * keeps its own CSS size and its place in the parent, and nothing is clipped.
 */
export function useZoomedFootprint(
  ref: RefObject<Element | null>,
  view: View,
  enabled: boolean,
): void {
  const current = useRef(view);
  const footprint = useRef<Footprint | null>(null);
  useLayoutEffect(() => {
    current.current = view;
  }, [view]);
  const zoomedOut = enabled && view.scale < 1;
  const bind = useMemo(() => {
    if (!zoomedOut) return null;
    return (el: Element) => {
      const next = new Footprint(el as HTMLElement, current);
      footprint.current = next;
      return () => {
        next.release();
        if (footprint.current === next) footprint.current = null;
      };
    };
  }, [zoomedOut]);
  useElementBinding(ref, bind);
  useLayoutEffect(() => footprint.current?.settle());
}
