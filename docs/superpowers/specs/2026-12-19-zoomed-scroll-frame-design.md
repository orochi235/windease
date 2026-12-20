# The zoomed scroll frame stops owning the box

**Status: built, without a clipping frame.** Approved by Mike, 2026-12-19: the top-left corner stays put, and nothing clips. It ends two `TODO.md` entries, on percentage sizes and on clipped
shadows (scour react.workspace-focus D101, D104, and D142).

## The problem

Under `view.scale < 1` with a `scrollRef`, the container is drawn smaller than its CSS box, and the scroller must not offer
the difference as empty scroll range. `useZoomedScrollFrame` wraps the box in a frame of the drawn size that clips, and
makes the box absolute inside it. Three things break:

- a percentage size resolves against the frame, not the parent (D101);
- `margin: auto` from a class is lost, and the box snaps to the left edge (D142);
- the frame clips shadows that the host left room for (D104).

## What the browser does

Measured in Chromium 156 with static pages. Firefox and WebKit are not installed here, so they are **not checked**.

- The code comment is right that an in-flow box adds its unscaled bounds: a 1000×800 box at 0.3 still scrolls 1000×800.
- The clip is not what fixes it. A frame of the drawn size with visible overflow gives the same scroll range as the clipping
  one, because past the frame only the transformed bounds count.

So the frame needs the right footprint, and nothing more.

## Simpler than the change below: no frame

Found on 2026-12-19, after Mike approved the mirrored frame. It keeps both things he approved (the corner stays put, nothing
clips), so this is the one that was built. "The change" below stays as the record of what was approved.

The box keeps its own CSS and its place in the parent, and pulls its own margins in by what the zoom takes off:

- `marginBottom`: the drawn height less the CSS height, added to the margin it already has.
- The margin at the inline end, the same way across, but only where the box is wider than its parent or is an item in a flex
  row. Elsewhere it stays, so `margin-inline: auto` goes on centering.
- An item in a flex row also gets `flex: none` and its resolved pixel width. Without them the freed space would grow it back.

A prototype ran twelve cases at scale 0.5: the table below, `max-height`, a shrinking flex item, a flex column, two grids, and
right to left. Chromium 156, Firefox 157, and WebKit 27.2 got all twelve right, and Chromium got all twelve wrong with the
margins left out. It used `transform-origin: 100% 0` for right to left; the library's views use `0 0`, so there the shift has
to come from `marginRight` instead, which is not tested yet.

### As built

`useZoomedFootprint` (`src/react/zoomed-footprint.ts`) does it for `<Container>` and `<Zone>`. What the building settled:

- **Reading the margins.** The hook removes its own declarations, measures, and writes them again in one pass, and discards the
  style mutations that makes. They are `!important`, which React never writes, so one that React has replaced is left alone.
- **`layout.overflow`** needs nothing. The box has the same extent as at scale 1, and panes past an authored size count where
  they are drawn. A view's `x` and `y` are part of the drawn end.
- **Right to left** uses `marginRight` with the `0 0` origin, and the top-right corner holds.
- **Flex and grid items** get both end margins, since the parent places what is drawn. Their start margins are held in pixels,
  or an `auto` one would take the freed room. A size that the margins change is held in pixels too, and measured again when
  the parent or a sibling resizes.
- **Firefox under a block parent** was not foreseen. It drops a block child's negative margins from the scroll range each time
  something inside the child moves, such as a dragged window, until the next full layout. It does not under a flex or grid parent.
  So under a block parent the wrapper the container already renders, `display: contents` otherwise, becomes a one-cell grid
  while zoomed out. It clips nothing, and takes the box's block margins so they still collapse with what is around them. A
  height that was a percentage of the parent's is held in pixels. Chromium and WebKit need none of this.
- **The last child of a plain wrapper** would have its negative margin collapse out through the wrapper, which then kept the
  full CSS height. The grid stops that too.
- **`transition: all` on the box** would have its margins read half way through. Only the transform goes on transitioning.
  Firefox and WebKit keep a scroll range from part way through it, so the hook measures again when it ends.

`e2e/zoom-frame.spec.ts` and the `Zoom frame` story hold the cases for `<Container>`, `<Zone>`, a scaled page, and a shadow root.

## The change

The frame mirrors the parent, and the box stays in flow inside it with its own CSS:

```ts
frame: { display: 'flow-root', width: '100%', height: '100%',
         marginRight: drawnRight - frameWidth, marginBottom: drawnBottom - frameHeight }
```

Percentages resolve against the frame, which is the same size as the parent's content box. The negative margins then pull
the footprint in to where the box is drawn, so the next sibling and the scroll range land correctly. Nothing clips.

A prototype compared this with today's structure. The parent is 400 px wide and the scale is 0.5:

| Authored box | Parent | Box at scale 1 | Today | Mirrored frame |
| --- | --- | --- | --- | --- |
| `width: 150%` | block | 600 | 450 | 600 |
| `height: 150%` | block, 300 high | 450 | 338 | 450 |
| `100%` × `100%` | block | 400×300 | 200×150 | 400×300 |
| `margin-inline: auto`, 200 wide | block | at x 100 | at x 0 | at x 100 |
| 1000×800 | block | scrolls 1000×810 | 500×410 | 500×410 |

Today's column sets only the scale and the absolute position. The real hook also writes pixel sizes for a box with no
authored size, so the `100%` row is a fault only for an authored `100%`.

Two cases need more than the snippet, and the prototype got both wrong:

- **A scroller with no definite height** (`max-height` alone). `height: 100%` falls back to the content, and the frame's
  own unscaled height then counts: it scrolled 800 instead of 410. There the frame takes the drawn height in pixels, which is
  safe because percentage heights mean nothing in such a parent. A zero-width probe with `height: 100%` tells the two apart.
- **A flex or grid parent.** The box's `flex`, `order`, alignment, and grid placement belong to the frame, as they do now.
  An item that would have shrunk does not: `width: 150%` measured 390 at scale 1 and 600 in the prototype. The frame must
  take the item's resolved size, so the hook measures the item at scale 1 before it applies margins.

- **A right-to-left scroller.** Found while building, and not in what Mike approved. Holding the top-left corner there would
  open a 1000 px box at 0.5 in a 400 px scroller on blank space, since its left edge starts 600 px out of view. The top-right
  corner holds instead, as it does today.

`splitFrameStyles` and the measured item styles stay for flex and grid parents only. The forced `position: absolute`, the
pixel width and height, and the copied `direction` and `writingMode` go.

## Build order

1. Browser tests for the table and both hard cases, in `e2e/`, failing on today's frame. They must cover nested zoom, a
   right-to-left scroller, and a shadow root.
2. The block-parent frame, in `<Container>` and `<Zone>` together, since both call the hook.
3. The probe, then flex and grid parents.
4. The scroll compensation in `useOverflowOrigin`, checked while a window is dragged past the left edge.
5. Run the tests in Firefox and WebKit on a machine that has them before this merges.

The existing `Container.view.test.tsx` cases assert the frame's inline style, so they get rewritten to assert measured
boxes in the browser.
