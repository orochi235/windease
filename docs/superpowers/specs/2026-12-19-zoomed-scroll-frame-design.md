# The zoomed scroll frame stops owning the box

**Status: proposed, 2026-12-19.** Waiting for Mike. It ends two `TODO.md` entries, on percentage sizes and on clipped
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

## For Mike

1. **Should a centered box stay centered as it zooms out?** In this design its top-left corner stays put, as the README says
   (`view` scales "about its top-left"), so a centered 200 px box at 0.5 draws from x 100 to x 200 in a 400 px parent. D142's
   report expects x 150 to x 250. I recommend the top-left rule: zooming moves nothing, and an app can center through
   `view.x`.
2. **Is it fine that a pane drawn past the box is no longer cut off?** The README already says clipping is the host's job. An
   app that relied on the frame's clip would need `overflow: clip` of its own. I recommend yes, with a changelog note.
