## A free floating window misses a sticky pane that has scrolled into view
- where: src/layout/floating.ts:251 (dragFill)
- scenario: With fill snapping over a scrolling grid, scroll a sticky header from layout y=0 to displayed content y=100. Drag an unfilled window over the header at y=120. The hit test still uses the header's original rectangle because only the currently filled pane can receive a sticky offset. The window fills the scrolling row underneath or stays free instead of filling the visible header.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts, src/layout-types.ts, src/react/affordances.tsx
- size: design
- cause: hit testing uses unscrolled target geometry
- confidence: sure

## A pane anchor loses its position when the pane disappears
- where: src/layout/floating.ts:183 (resolveOrigin)
- scenario: With pane snapping enabled and threshold 12, release at x=105 near a pane corner whose resting origin is x=112. The window appears at x=112. Hide the pane and the window jumps back to x=105. If the pane moved while the window was anchored, the jump can span the entire viewport. The documented fallback is the window's last displayed position.
- evidence: read
- severity: low
- fix: src/layout/floating.ts
- size: design
- cause: fallback stores drag coordinates instead of the displayed anchor
- confidence: sure

## Float drop admission depends on whether the wrapped tiler implements admission
- where: src/layout/floating.ts:500 (floatingStrategy)
- scenario: Drag an explicitly floating child without measured or preferred size into a wrapper around a custom tiler that has no canAccept hook. Admission defaults to true and layout withholds the child. Adding an accept-all canAccept to the same tiler now rejects the identical floating drop, even though the tiler never lays out that child.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts, src/layout/floating.test.ts
- size: function
- cause: own admission is installed only with a forwarded hook
- confidence: sure

## Grid cell-fit refusal also refuses floating children
- where: src/layout/floating.ts:519 (floatingStrategy)
- scenario: Wrap a grid in floatingStrategy and enable drop: { cell: true, fit: 'refuse' }, as the paged-grid story does for a grid. Drag in a sized child marked floating. The wrapper deliberately returns undefined from cellAt because the child needs no grid cell. The React target treats that response as a rejected drop under fit: 'refuse', so the floating admission branch never gets to accept it.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts, src/layout-types.ts, src/react/dnd/useDropIntentTarget.ts
- size: design
- cause: inapplicable cell hit testing is indistinguishable from a refused cell
- confidence: sure

## Forwarded affordance dispatch receives hidden slots from the wrong frame
- where: src/layout/forward.ts:226 (forwardInner)
- scenario: Wrap a strategy in floatingStrategy. In outer child order put a visible floating pane, a hidden tiled pane, and a visible tiled pane. The inner layout receives the hidden pane at before=0, but dispatch receives before=1 with only the tiled child in items. A custom click affordance that uses the documented hidden slot to identify the pane beside a visible child acts on the wrong edge or finds no target. Hidden floating panes also reach that dispatch even though the inner layout excludes them.
- evidence: read
- severity: medium
- fix: src/layout/forward.ts, src/layout/floating.ts, src/layout/desktop/strategy.ts, src/layout/page.ts
- size: design
- cause: dispatch filters visible items and passes hidden items through unchanged
- confidence: sure

## Fast previews keep hidden slots indexed against the pre-drop order
- where: src/layout/forward.ts:392 (forwardPreview)
- scenario: Give a wrapped tiler a reveal handle that follows its hidden child's slot, as strip does. Start with visible A followed by hidden H and insert visible B before A. The fast wrapper composes with [B, A] and H still has before=1, placing the handle between B and A. The host's canonical preview projects H after A at before=2. This also affects fast hooks that return null for the specific drop and let the forwarded wrapper call layout.
- evidence: read
- severity: low
- fix: src/layout/forward.ts, src/container-host/compute.ts
- size: design
- cause: preview splice does not project hidden child slots
- confidence: sure

## A forwarded fast preview replaces a valid null strategy state
- where: src/layout/forward.ts:353 (forwardPreview)
- scenario: A custom strategy declares a state union in which null means cleared and its initialState selects a default. After a command clears the state, wrap it with Warp and start a drop preview. Layout uses the persisted null, but the fast preview reseeds it and lays out under the default, so the preview can show a different arrangement or admission decision.
- evidence: read
- severity: low
- fix: src/layout/forward.ts
- size: line
- cause: nullish fallback conflates persisted null and absent state
- confidence: sure

## A tiled grid seam intercepts clicks inside the first floating window
- where: src/layout/floating.ts:409 (compose)
- scenario: Wrap a resizable grid with floatingStrategy and drag the only normal floating window across a grid seam. Use a title-band handle so the body can receive clicks. The grid panes have z=0 and the window gets z=1, but the React resize seam also has a minimum z-index of 1 and renders after the window. Its hit area intercepts clicks in the part of the window body crossing the seam.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts
- size: function
- cause: floating depth ignores wrapped affordance hit layers
- confidence: sure

## Files read

src/layout/empty-rect.ts
src/layout/float-size-record.ts
src/layout/floating.ts
src/layout/forward.ts

<!-- done: 8 findings, files read: 4 -->
