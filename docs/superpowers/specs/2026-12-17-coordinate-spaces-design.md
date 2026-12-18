# A point says which space it is in

**Status: built** 2026-12-17, for 3.0.0, under Mike's go-ahead for all seven scour optimizations. It ends
the `[scour]` entry in `TODO.md` about coordinate spaces (about 215 defects, 10 open when it was filed).

## The problem

A position here is in one of four spaces, and they all have the same type:

| Space | Origin and unit | Where it comes from |
| --- | --- | --- |
| screen | viewport, client pixels | pointer events, `getBoundingClientRect` |
| page | document, client pixels | screen plus the window's scroll; what focus geometry is published in |
| scroller | a scrolling element's content, its own pixels | `scrollLeft`, `scrollTop` |
| layout | a container's content, before its pan and zoom | strategies, placements, affordances |

`Rect` is `{x, y, z, w, h}` in all of them, and `Point` is declared in six files. The names don't help either:
`ContainerLayout.scroll` is in scroller pixels, and `LayoutInfo.scroll`, which every shell fills from it, is in layout
pixels. Whoever calls `stuckRect` has to know which one they hold.

The conversions are written out where they are used. Eight files outside `view-dom.ts` combine a transform, a border
inset, and a scroll offset by hand. Four walk the ancestors with their own copy of the rule for which of them a
`fixed` or `absolute` box escapes: `DragController`, `Workspace`, `placement-scroll`, and `DragProvider`.

## The change

### 1. Branded spaces

```ts
declare const space: unique symbol;
type Rect        = { x; y; z; w; h; readonly [space]?: 'layout' };   // what strategies return, as now
type LayoutPoint = { x; y; readonly [space]?: 'layout' };
type ScreenPoint = { x; y; readonly [space]: 'screen' };             // likewise ScreenRect
type PagePoint   = { x; y; readonly [space]: 'page' };               // likewise PageRect
type ScrollOffset = { x; y; readonly [space]: 'scroller' };
```

The brand exists only in the types. Layout's is optional, so a strategy still returns a plain literal and no app's
strategy changes. The others are required, so a plain literal is not a screen point, and a screen point is not a layout
point. Only the converters make one.

Where an app or a headless host supplies a point (`DragEngine`'s cursor, `DropTarget.bounds`), the parameter takes a
plain literal or a screen point, and still refuses a layout value that came from a converter.

### 2. One mapper from the DOM

`elementFrame(el)` measures an element once and answers every question about it:

```ts
interface ElementFrame {
  readonly box: ScreenRect;                      // the border box
  readonly client: ScreenRect;                   // inside the border and scrollbars
  readonly scale: AxisScale;
  readonly scroll: ScrollOffset;
  toLayout(point: ScreenPoint): LayoutPoint;     // in the element's scrolled content
  toLayoutDelta(delta: ScreenDelta): LayoutDelta;
  rectOf(child: Element): Rect;                  // a child's untransformed box in this content
  toScreen(rect: Rect | PlacedRect): ScreenRect; // bounds of the drawn box, turn included
}
```

It replaces `layoutPointIn`, `layoutContentPointIn`, `contentRectMapper`, `layoutOrigin`, `clientInsets`,
`elementTransform`, `transformedBounds`, and `transformedPlacementBounds` outside `view-dom.ts`. `screenPoint(event)`
reads a pointer event, and `toPage` / `fromPage` add and take off the window's scroll.

`clippingAncestors(el)` yields the composed ancestors that scroll or clip `el`, with the containing-block rule applied
once, for the four walks above.

### 3. One answer to where a pane shows

- `ContainerLayout.scroll` becomes `visible`, the rectangle of layout space in view: the scroll, converted through the
  view, with the viewport's size. `LayoutInfo` carries the same field. `stuckRect(rect, inset, visible)` takes it, in
  place of a scroll and a viewport that could come from different spaces. The raw offset stays on the host, as a
  `ScrollOffset`.
- `shownRect(layout, id)` is a placement with its sticky inset applied. `restingPoint(layout, point, id)` goes the other way.
- `drawnSize(placed)` is the size a pane is drawn at, as opposed to the box reserved for its turn.

### 4. What keeps it from coming back

A lint rule refuses `getBoundingClientRect`, `clientX`, `clientY`, `scrollLeft`, `scrollTop`, and `DOMMatrix` in library
code outside `view-dom.ts` and the few files that write a scroll position or compare two presses. The type alone is not
enough: `{ x: e.clientX, y: e.clientY }` is a plain literal, so it would pass as a layout point.

## What it breaks

`ContainerLayout.scroll`, `LayoutInfo.scroll`, `stuckRect`'s last two parameters (and the same two in `frozenPaneRects`
and `frozenBands`), and the exported `toLocalPoint`, `toLayoutDelta`, and `toLayoutScroll`, which an `ElementFrame`
answers instead. The canvas-host example in the README uses some of these and moves with it.

## What it does not cover

- Defects about shadow roots that are not geometry: focus, press recognition, popover order. The filter counts them
  ("shadow root"), and this does nothing for them.
- A strategy that gets its own arithmetic wrong, such as a band that clips the wrong seam. Everything in a strategy is
  already in layout space.

## Build order

1. The brands, `elementFrame`, `screenPoint`, and `clippingAncestors`, with tests: scaled, reflected, rotated, bordered,
   scrolled, right-to-left, and SVG. Existing functions become wrappers over it.
2. `visible`, `shownRect`, `restingPoint`, and `drawnSize`; `stuckRect` takes the visible rectangle.
3. Pointer paths: `DragController`, `DragEngine`, `AffordanceHandle`, `RevealHandle`, and `container-host/dom.ts`.
4. Measured paths: `useDropIntentTarget`, `usePublishGeometry`, `useFlowGeometry`, `placement-scroll`, and `Workspace`.
5. Delete the old functions, add the lint rule, and update the README, the guide, and `concepts.md`.

Each step leaves the suite passing. The existing Playwright runs under scale, scroll, and rotation are the check that
nothing moved.

## Decided while building

- `toLocalPoint`, `toLayoutDelta`, and `elementScale` stay exported. A canvas host pans and zooms its own drawing, which
  no element's transform shows. `toLayoutScroll` is internal.
- `clippingAncestors` became `holdingAncestors`: it yields every ancestor with `holds`, because a caller also has to see
  the hidden ones a positioned box escapes.
- `ElementFrame` also has `within` (a point from the border box's corner), `origin`, and `matrix`.
- `clientInsets` stays in use for the zoomed scroll frame in `useContainerLayout`, which needs the inset itself.
- `GeometrySource.rectOf` takes a `PagePane` or a placement, since a headless app with one container can compare
  placements directly.
- The lint rule is `scripts/one-space-mapper.grit`. It does not see a property named by a string (`el['scrollLeft']`),
  which the edge scroller in `DragController` uses to write an offset.
