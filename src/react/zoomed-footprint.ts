import { type RefObject, useLayoutEffect, useMemo, useRef } from 'react';
import { listItems } from '../css-length.js';
import { elementFrame } from '../element-frame.js';
import { trace, type View } from '../index.js';
import { screenDelta } from '../space.js';
import { borderBoxSize, composedParent, renderedChildren } from '../view-dom.js';
import { canTransition } from './css-transitions.js';
import { watchComputedStyle } from './stylesheet-watch.js';
import { useElementBinding } from './useContainerLayout.js';

/** A bottom-edge baseline when no rendered in-flow content can supply one. */
function bottomBaseline(
  element: Element,
  style: CSSStyleDeclaration,
  css: (element: Element) => CSSStyleDeclaration,
): boolean {
  if (style.display !== 'inline-block') return false;
  if (style.overflowX !== 'visible' || style.overflowY !== 'visible') return true;
  const hasContent = (parent: Element): boolean => {
    for (const node of renderedChildren(parent)) {
      if (node.nodeType === 3 && node.textContent?.trim()) return true;
      if (node.nodeType !== 1) continue;
      const child = node as Element;
      const own = css(child);
      if (own.display === 'contents') {
        if (hasContent(child)) return true;
      } else if (
        own.display !== 'none' &&
        own.position !== 'absolute' &&
        own.position !== 'fixed' &&
        (!own.cssFloat || own.cssFloat === 'none')
      )
        return true;
    }
    return false;
  };
  return !hasContent(element);
}

/**
 * The end margin that makes a box take up only what `view` draws of it.
 * A transformed box still takes up its CSS size in its parent.
 */
export function pulledMargin(margin: number, size: number, offset: number, scale: number): number {
  return margin + Math.max(0, offset + size * scale) - size;
}

const FOOTPRINT_PROPERTIES = [
  'margin-top',
  'margin-right',
  'margin-bottom',
  'margin-left',
  'width',
  'height',
  'flex-grow',
  'flex-shrink',
  'flex-basis',
];
const FOOTPRINT_TRANSITION =
  /^(?:all|margin(?:-.+)?|flex(?:-(?:grow|shrink|basis))?|width|height|inline-size|block-size)$/;
const HELD_PROPERTIES = FOOTPRINT_PROPERTIES.join(', ');

function declarationGroup(property: string): RegExp | null {
  return /^(width|height|inline-size|block-size)$/.test(property)
    ? /^(width|height|inline-size|block-size)$/
    : property.startsWith('margin-')
      ? /^margin(?:-|$)/
      : null;
}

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
    followers: string[];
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
    const group = declarationGroup(property);
    const followers: string[] = [];
    if (group && prior.value) {
      let follows = false;
      for (let index = 0; index < style.length; index++) {
        const name = style.item(index);
        if (follows && group.test(name)) followers.push(name);
        if (name === under) follows = true;
      }
    }
    style.setProperty(property, value, 'important');
    this.written.push({
      property,
      value: style.getPropertyValue(property),
      under: prior,
      followers,
    });
  }

  intact(): boolean {
    return this.written.every(
      ({ property, value }) =>
        this.style.getPropertyPriority(property) === 'important' &&
        this.style.getPropertyValue(property) === value,
    );
  }

  strip(): void {
    const { style } = this;
    for (let entry = this.written.pop(); entry; entry = this.written.pop()) {
      const { property, value, under, followers } = entry;
      if (style.getPropertyPriority(property) !== 'important') continue;
      if (style.getPropertyValue(property) !== value) continue;
      const group = under.value && declarationGroup(property);
      const liveFollowers: string[] = [];
      if (group) {
        let follows = false;
        for (let index = 0; index < style.length; index++) {
          const name = style.item(index);
          if (name === property) follows = true;
          else if (group.test(name) && (follows || followers.includes(name)))
            liveFollowers.push(name);
        }
      }
      style.removeProperty(property);
      if (!under.value) continue;
      if (under.property === property) {
        style.setProperty(property, under.value, under.priority);
      } else {
        // A saved variable shorthand expands over its longhands. Keep the
        // authored declarations around that expansion, while the other held
        // longhands keep their overlays until their own entries are stripped.
        const prefix = `${under.property}-`;
        const preserved: { property: string; value: string; priority: string }[] = [];
        for (let index = 0; index < style.length; index++) {
          const name = style.item(index);
          if (!name.startsWith(prefix)) continue;
          const value = style.getPropertyValue(name);
          if (!value) continue;
          preserved.push({
            property: name,
            value,
            priority: style.getPropertyPriority(name),
          });
        }
        style.setProperty(under.property, under.value, under.priority);
        for (const entry of preserved)
          style.setProperty(entry.property, entry.value, entry.priority);
      }
      for (const name of liveFollowers) {
        const value = style.getPropertyValue(name);
        if (!value) continue;
        const priority = style.getPropertyPriority(name);
        style.removeProperty(name);
        style.setProperty(name, value, priority);
      }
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

const SIBLING_FOOTPRINT = [
  'marginTop',
  'marginRight',
  'marginBottom',
  'marginLeft',
  'position',
] as const;

const footprintsByParent = new WeakMap<Element, Set<Footprint>>();

class Footprint {
  private readonly overlay: StyleOverlay;
  /** The wrapper the container renders around its box, `display: contents` until this needs it. */
  private readonly frame: HTMLElement;
  private readonly frameOverlay: StyleOverlay;
  private readonly transitions: StyleOverlay;
  private readonly css: (el: Element) => CSSStyleDeclaration;
  private readonly sizes: ResizeObserver | undefined;
  private readonly styles: ReturnType<typeof watchComputedStyle>;
  private readonly children: MutationObserver | undefined;
  private readonly siblingStyles: MutationObserver | undefined;
  private readonly siblingFootprints = new Map<Element, readonly string[]>();
  private parent: Element | null = null;
  private groupParent: Element | null = null;
  private item = false;
  private topologyDirty = true;
  private readonly observedBoxes = new Set<Element>();
  private readonly observedSlots = new Set<Element>();
  private settled = '';
  private transitionsDirty = true;
  private heldTransitions = false;

  constructor(
    private readonly el: HTMLElement,
    private readonly view: { readonly current: View },
  ) {
    const win = el.ownerDocument.defaultView!;
    this.css = (target) => win.getComputedStyle(target);
    this.overlay = new StyleOverlay(el.style);
    this.frame = el.parentElement!;
    this.frameOverlay = new StyleOverlay(this.frame.style);
    this.transitions = new StyleOverlay(el.style);
    this.sizes = win.ResizeObserver && new win.ResizeObserver(this.remeasure);
    this.children = win.MutationObserver && new win.MutationObserver(this.layoutChanged);
    this.siblingStyles =
      win.MutationObserver &&
      new win.MutationObserver((records) => {
        for (const { target } of records) {
          const sibling = target as Element;
          const previous = this.siblingFootprints.get(sibling);
          const current = this.css(sibling);
          let changed = !previous;
          for (let index = 0; previous && index < SIBLING_FOOTPRINT.length; index++) {
            if (current[SIBLING_FOOTPRINT[index]!] === previous[index]) continue;
            changed = true;
            break;
          }
          if (changed) {
            this.remeasure();
            break;
          }
        }
      });
    this.styles = watchComputedStyle(el, () => {
      this.transitionsDirty = true;
      this.topologyDirty = true;
      this.remeasure();
    });
    el.addEventListener('transitionend', this.transitioned);
    this.settle();
  }

  private readonly remeasure = () => {
    this.settled = '';
    this.settle();
  };

  private readonly layoutChanged = () => {
    this.topologyDirty = true;
    this.remeasure();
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
    return `${x},${y},${scale}|${this.el.className}|${this.el.style.cssText}|${this.frame.style.cssText}`;
  }

  private acceptStyleChanges(): boolean {
    if (!this.styles.takePending()) return false;
    this.topologyDirty = true;
    this.transitionsDirty = true;
    return true;
  }

  private strip(): void {
    this.overlay.strip();
    this.frameOverlay.strip();
  }

  private leaveGroup(): Footprint | undefined {
    const parent = this.groupParent;
    if (!parent) return;
    this.groupParent = null;
    const group = footprintsByParent.get(parent)!;
    group.delete(this);
    if (group.size === 0) footprintsByParent.delete(parent);
    return group.values().next().value;
  }

  settle(): void {
    if (!this.acceptStyleChanges() && this.key() === this.settled) return;
    this.strip();
    const parent = layoutParent(this.el, this.css);
    const outer = parent ? this.css(parent) : undefined;
    const item = /flex|grid/.test(outer?.display ?? '');
    const groupParent = item && parent !== this.frame ? parent : null;
    let previous: Footprint | undefined;
    if (groupParent !== this.groupParent) {
      previous = this.leaveGroup();
      if (groupParent) {
        let group = footprintsByParent.get(groupParent);
        if (!group) {
          group = new Set();
          footprintsByParent.set(groupParent, group);
        }
        group.add(this);
        this.groupParent = groupParent;
      }
    }
    const group = groupParent ? footprintsByParent.get(groupParent) : undefined;
    if (!group || group.size === 1) {
      this.measure(parent, outer, item)?.(false);
      this.finish();
    } else {
      for (const peer of group) {
        if (peer !== this) {
          peer.acceptStyleChanges();
          peer.strip();
        }
      }
      const writes: ((coupled: boolean) => void)[] = [];
      for (const peer of group) {
        const peerParent = layoutParent(peer.el, peer.css);
        const peerStyle =
          peerParent === parent ? outer : peerParent ? peer.css(peerParent) : undefined;
        const write = peer.measure(
          peerParent,
          peerStyle,
          /flex|grid/.test(peerStyle?.display ?? ''),
        );
        if (write) writes.push(write);
      }
      for (const write of writes) write(writes.length > 1);
      for (const peer of group) peer.finish();
    }
    previous?.remeasure();
  }

  /** Take the natural measurements before any sibling in the group reserves less space. */
  private measure(
    parent: Element | null,
    outer: CSSStyleDeclaration | undefined,
    item: boolean,
  ): ((coupled: boolean) => void) | undefined {
    const { el, overlay, frame } = this;
    const { x, y, scale } = this.view.current;
    const own = this.css(el);
    this.watch(parent, item);
    // Only an in-flow box adds its untransformed bounds to the scroll range.
    // A frame with a box of its own is a hidden container's.
    if (
      parent &&
      outer &&
      parent !== frame &&
      own.display !== 'none' &&
      own.display !== 'contents' &&
      own.position !== 'absolute' &&
      own.position !== 'fixed'
    ) {
      this.holdTransitions();
      const inline = !item && own.display.startsWith('inline');
      const ownBaseline =
        inline &&
        (!own.verticalAlign || own.verticalAlign === 'baseline') &&
        bottomBaseline(el, own, (element) => this.css(element));
      const float = item ? 'none' : own.cssFloat || 'none';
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
      const flex = outer.display.includes('flex');
      const mainIsInline = (outer.flexDirection || 'row').startsWith('row');
      const mainIsX = mainIsInline !== vertical;
      const needsAnchor = (value: string) => /(?:center|end|baseline|right|left)/.test(value);
      const alignment =
        !own.alignSelf || own.alignSelf === 'auto' ? outer.alignItems : own.alignSelf;
      // The browser must keep flex baseline participants aligned with their peers.
      const anchorAlign =
        item && needsAnchor(alignment) && !(flex && alignment.includes('baseline'));
      const anchorJustify =
        item &&
        !flex &&
        needsAnchor(
          !own.justifySelf || own.justifySelf === 'auto' ? outer.justifyItems : own.justifySelf,
        );
      const corner = anchorAlign || anchorJustify ? elementFrame(el).origin : undefined;
      const natural = borderBoxSize(el);
      const css = { w: own.width, h: own.height };
      return (coupled) => {
        if (item) {
          // An `auto` start margin would take up the room the end margin frees.
          overlay.put('margin-top', `${margin.top}px`);
          overlay.put('margin-left', `${margin.left}px`);
        } else {
          // Firefox counts a block's child at its full size, negative margin or
          // not, each time something inside the child moves. A grid's it does not.
          this.frameOverlay.put('display', inline ? 'inline-grid' : 'grid');
          this.frameOverlay.put(
            'grid-template-columns',
            inline || float !== 'none' ? 'max-content' : '100%',
          );
          if (float !== 'none') {
            this.frameOverlay.put('float', float);
            overlay.put('float', 'none');
          }
          if (own.clear && own.clear !== 'none') {
            this.frameOverlay.put('clear', own.clear);
            overlay.put('clear', 'none');
          }
          if (own.position === 'sticky') {
            this.frameOverlay.put('position', 'sticky');
            for (const side of ['top', 'right', 'bottom', 'left'] as const) {
              this.frameOverlay.put(side, own[side] || 'auto');
              overlay.put(side, 'auto');
            }
            this.frameOverlay.put('z-index', own.zIndex || 'auto');
            overlay.put('position', 'relative');
            overlay.put('z-index', 'auto');
          }
          if (inline) this.frameOverlay.put('vertical-align', own.verticalAlign || 'baseline');
          if (ownBaseline) this.frameOverlay.put('contain', 'layout');
          this.frameOverlay.put('align-items', 'start');
          // On the frame these still collapse with the margins around it.
          for (const side of vertical
            ? (['left', 'right'] as const)
            : (['top', 'bottom'] as const)) {
            this.frameOverlay.put(`margin-${side}`, `${margin[side]}px`);
            overlay.put(`margin-${side}`, '0px');
            margin[side] = 0;
          }
        }
        // Elsewhere an end margin would undo `margin: auto` centering.
        const pullY =
          inline ||
          float !== 'none' ||
          !vertical ||
          item ||
          fromBottom ||
          margin.top + natural.h > room.h + 0.5;
        if (pullY) {
          overlay.put('margin-bottom', `${pulledMargin(margin.bottom, natural.h, y, scale)}px`);
          // An inline or floated frame shrink-wraps its track. Keep the width read before
          // a percentage switched from the containing block to that track.
          if (!coupled && !inline && float === 'none') {
            // With less to scroll, a scrollbar may have gone and left more width.
            natural.w = borderBoxSize(el).w;
            css.w = this.css(el).width;
          }
        }
        const pullX =
          inline ||
          float !== 'none' ||
          vertical ||
          item ||
          fromRight ||
          margin.left + natural.w > room.w + 0.5;
        if (pullX) {
          overlay.put('margin-right', `${pulledMargin(margin.right, natural.w, x, scale)}px`);
        }
        // A share of the line, or a percentage of a height the frame does not have.
        // A later sibling write can redistribute a coupled layout again.
        const now = coupled ? undefined : borderBoxSize(el);
        const movedX = now === undefined || Math.abs(now.w - natural.w) > 0.01;
        const movedY = now === undefined || Math.abs(now.h - natural.h) > 0.01;
        const freezeFlex = flex && (mainIsX ? movedX : movedY);
        if (movedX) overlay.put('width', css.w);
        if (movedY) overlay.put('height', css.h);
        if (freezeFlex) {
          overlay.put('flex-grow', '0');
          overlay.put('flex-shrink', '0');
          overlay.put('flex-basis', 'auto');
        }
        if (corner) {
          if (anchorAlign) overlay.put('align-self', 'start');
          if (anchorJustify) overlay.put('justify-self', 'start');
          const moved = elementFrame(el).origin;
          const { dx, dy } = elementFrame(parent).toLayoutDelta(screenDelta(moved, corner));
          // A self-aligned axis can hold its corner independently of the other items.
          const pinX =
            (anchorAlign && (flex ? !mainIsX : vertical)) || (anchorJustify && !vertical);
          const pinY = (anchorAlign && (flex ? mainIsX : !vertical)) || (anchorJustify && vertical);
          const offset = (side: keyof typeof margin, distance: number) => {
            const property = `margin-${side}`;
            const placed = el.style.getPropertyValue(property);
            overlay.put(property, `${(placed ? px(placed) : margin[side]) + distance}px`);
          };
          if (pinX) offset(fromRight ? 'right' : 'left', fromRight ? -dx : dx);
          if (pinY) offset(fromBottom ? 'bottom' : 'top', fromBottom ? -dy : dy);
        }
        trace(
          'layout',
          `zoomed footprint: ${natural.w}×${natural.h} at ${scale} → margin-right ${el.style.marginRight}, margin-bottom ${el.style.marginBottom}`,
        );
      };
    } else if (this.heldTransitions) {
      this.restoreTransitions();
    }
    return undefined;
  }

  private finish(): void {
    for (const sibling of this.siblingFootprints.keys()) {
      const css = this.css(sibling);
      this.siblingFootprints.set(
        sibling,
        SIBLING_FOOTPRINT.map((property) => css[property]),
      );
    }
    this.siblingStyles?.takeRecords();
    this.settled = this.key();
    // Everything these would report has just been read.
    this.styles.settled();
  }

  /** A transition on what is written here would be read half way through. */
  private holdTransitions(): void {
    if (!this.transitionsDirty && this.transitions.intact() && this.heldTransitions) return;
    this.transitionsDirty = false;
    this.transitions.strip();
    this.heldTransitions = false;
    const own = this.css(this.el);
    if (!canTransition(own, (name) => FOOTPRINT_TRANSITION.test(name))) return;
    const duration = listItems(own.transitionDuration ?? '');
    const properties = listItems(own.transitionProperty || 'all');
    const append = (values: string[], fallback: string, held: string) =>
      [
        ...properties.map((_, index) => values[index % values.length] ?? fallback),
        ...FOOTPRINT_PROPERTIES.map(() => held),
      ].join(', ');
    const delays = listItems(own.transitionDelay ?? '');
    const holdStart = properties.length - FOOTPRINT_PROPERTIES.length;
    if (
      holdStart >= 0 &&
      FOOTPRINT_PROPERTIES.every((property, offset) => {
        const index = holdStart + offset;
        return (
          properties[index] === property &&
          px(duration[index % duration.length] ?? '0s') === 0 &&
          px(delays[index % delays.length] ?? '0s') === 0
        );
      })
    )
      return;
    const delay = append(delays, '0s', '0s');
    const timing = append(listItems(own.transitionTimingFunction ?? ''), 'ease', 'ease');
    this.transitions.put('transition-property', `${properties.join(', ')}, ${HELD_PROPERTIES}`);
    this.transitions.put('transition-duration', append(duration, '0s', '0s'));
    this.transitions.put('transition-delay', delay);
    this.transitions.put('transition-timing-function', timing);
    this.heldTransitions = true;
  }

  private watch(parent: Element | null, item: boolean): void {
    if (parent === this.parent && item === this.item && !this.topologyDirty) return;
    const previousParent = this.parent;
    this.parent = parent;
    this.item = item;
    this.topologyDirty = false;
    this.children?.disconnect();
    this.siblingStyles?.disconnect();
    this.siblingFootprints.clear();
    const boxes = new Set<Element>().add(this.el);
    const slots = new Set<Element>();
    const childrenOf = (element: Element) => {
      this.children?.observe(element.shadowRoot ?? element, { childList: true });
      if (element.localName === 'slot') slots.add(element);
      return renderedChildren(element);
    };
    const add = (element: Element) => {
      if (element === this.el) return;
      if (this.css(element).display === 'contents') {
        for (const child of childrenOf(element)) if (child.nodeType === 1) add(child as Element);
      } else boxes.add(element);
    };
    if (parent) {
      boxes.add(parent);
      if (item)
        for (const child of childrenOf(parent)) if (child.nodeType === 1) add(child as Element);
    }
    for (const slot of this.observedSlots) {
      if (slots.has(slot)) continue;
      slot.removeEventListener('slotchange', this.layoutChanged);
      this.observedSlots.delete(slot);
    }
    for (const slot of slots) {
      if (this.observedSlots.has(slot)) continue;
      slot.addEventListener('slotchange', this.layoutChanged);
      this.observedSlots.add(slot);
    }
    for (const box of this.observedBoxes) {
      if (boxes.has(box)) continue;
      this.sizes?.unobserve(box);
      this.observedBoxes.delete(box);
    }
    for (const box of boxes) {
      if (box !== this.el && box !== parent && box !== this.frame && this.siblingStyles) {
        this.siblingStyles.observe(box, { attributeFilter: ['style'] });
        this.siblingFootprints.set(box, []);
      }
      if (this.observedBoxes.has(box) && (box === parent) === (box === previousParent)) continue;
      this.sizes?.observe(box, { box: box === parent ? 'content-box' : 'border-box' });
      this.observedBoxes.add(box);
    }
  }

  release(): void {
    this.sizes?.disconnect();
    this.styles.stop();
    this.siblingStyles?.disconnect();
    this.siblingFootprints.clear();
    this.children?.disconnect();
    for (const slot of this.observedSlots)
      slot.removeEventListener('slotchange', this.layoutChanged);
    this.el.removeEventListener('transitionend', this.transitioned);
    const peer = this.leaveGroup();
    this.strip();
    this.restoreTransitions();
    peer?.remeasure();
  }

  private restoreTransitions(): void {
    // Read once before transitions come back, so the strip does not run one.
    void borderBoxSize(this.el);
    this.transitions.strip();
    this.heldTransitions = false;
    this.transitionsDirty = true;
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
