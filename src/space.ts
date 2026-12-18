/**
 * Which coordinate space a position is in. The brand is only in the types.
 *
 * Layout space is the default and its brand is optional, so a strategy returns
 * a plain literal. The others are made only by a converter: `screenPoint`,
 * `toPage`, or an `ElementFrame`.
 */
export declare const space: unique symbol;

/** A position in a container's content, in layout pixels. */
export interface LayoutPoint {
  readonly x: number;
  readonly y: number;
  readonly [space]?: 'layout';
}

/** A movement in layout pixels. */
export interface LayoutDelta {
  readonly dx: number;
  readonly dy: number;
  readonly [space]?: 'layout';
}

/** A position in the viewport, in client pixels, as a pointer event reports it. */
export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
  readonly [space]: 'screen';
}

/** A movement in client pixels. */
export interface ScreenDelta {
  readonly dx: number;
  readonly dy: number;
  readonly [space]: 'screen';
}

/** A box in the viewport, in client pixels. */
export interface ScreenRect extends ScreenPoint {
  readonly z: number;
  readonly w: number;
  readonly h: number;
}

/** A box in the document, in client pixels: a screen box plus the window's scroll. */
export interface PageRect {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly w: number;
  readonly h: number;
  readonly [space]: 'page';
}

/** A pane's box in the document, as focus navigation compares panes. */
export interface PagePane extends PageRect {
  /** The layout holds this pane collapsed. */
  readonly collapsed?: true;
}

/** How far an element's content is scrolled, in the element's own pixels. A
 *  container's pan and zoom is inside the scroller, so this is not yet layout space. */
export interface ScrollOffset {
  readonly x: number;
  readonly y: number;
  readonly [space]: 'scroller';
}

/** A screen point from an app or a headless host, which has no converter to
 *  make one with. Takes a plain literal, and refuses a point known to be in another space. */
export interface ScreenPointInput {
  readonly x: number;
  readonly y: number;
  readonly [space]?: 'screen';
}

/** The box counterpart of {@link ScreenPointInput}. */
export interface ScreenRectInput extends ScreenPointInput {
  readonly z: number;
  readonly w: number;
  readonly h: number;
}

/** State that a position is in client pixels. For a host that samples its own input. */
export function onScreen<T extends ScreenPointInput>(at: T): T & { readonly [space]: 'screen' } {
  return at as T & { readonly [space]: 'screen' };
}

/** Anything with a place on screen: a pointer or mouse event, or one `Touch`. */
export type ClientPoint = Pick<MouseEvent, 'clientX' | 'clientY'>;

/** Where an event happened. */
export function screenPoint(event: ClientPoint): ScreenPoint {
  return onScreen({ x: event.clientX, y: event.clientY });
}

/** State that a movement is in client pixels. */
export function onScreenDelta(dx: number, dy: number): ScreenDelta {
  return { dx, dy } as ScreenDelta;
}

/** The movement from one screen point to another. */
export function screenDelta(from: ScreenPoint, to: ScreenPoint): ScreenDelta {
  return onScreenDelta(to.x - from.x, to.y - from.y);
}

/** How far apart two events happened, in client pixels. */
export function screenDistance(a: ClientPoint, b: ClientPoint): number {
  const { dx, dy } = screenDelta(screenPoint(a), screenPoint(b));
  return Math.hypot(dx, dy);
}

export type WindowScroll = Pick<Window, 'scrollX' | 'scrollY'>;

/** A screen box in the document, so it stays put while the window scrolls. A
 *  box already known in the document can stand in for the window: `scrollX` and
 *  `scrollY` are whatever separates the two spaces. */
export function toPage(rect: ScreenRect, window: WindowScroll | null | undefined): PageRect {
  const { x, y, z, w, h } = rect;
  return {
    x: x + (window?.scrollX ?? 0),
    y: y + (window?.scrollY ?? 0),
    z,
    w,
    h,
  } as PageRect;
}
