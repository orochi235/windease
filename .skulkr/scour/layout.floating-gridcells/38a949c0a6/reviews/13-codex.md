## A float dragged onto a scrolled sticky pane can fill the row beneath it
- where: src/layout/floating.ts:252 (dragFill)
- scenario: Wrap a scrolling grid with a sticky 50px header and scroll down 100px. Drag a free float over the visible header at layout y=120. Because the float is still free, its handle provides no sticky displacement and the hit test uses the header's original y=0–50. The float fills the scrolling row under the header instead of the header the pointer is over. The same problem affects a drag between distinct displaced sticky targets because only the current fill is shifted.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx, src/layout-types.ts
- size: design
- cause: hit testing uses unscrolled rectangles except for the current fill
- confidence: sure

## Repeated arrow presses past a filled pane at the container edge alternate between full and free size
- where: src/layout/floating.ts:263 (dragFill)
- scenario: Use a 400px-wide container with its right pane spanning x=200–400 and a 100px-wide float filled into that pane. Press Right in 10px steps. The virtual center reaches x=400, misses the pane, and shrinks the float to its free size clamped at x=300. The next Right press cannot move that free rectangle, so its center at x=350 immediately fills the same pane again. Continued presses repeat the cycle instead of stopping at the boundary.
- evidence: read
- severity: medium
- size: function
- cause: filled and free keyboard motion hit test different clamped positions
- confidence: sure

## Nested floating and desktop grids lose the drop policy during cell hit testing
- where: src/layout/forward.ts:298 (forwardInner cellAt)
- scenario: Configure a floating grid with `inner: { cols: 3 }` and outer `drop: { cell: true, fit: 'refuse' }`. Drag a tiled item with a two-column span onto an empty cell in the last column. The wrapper replaces the options with the nested bag, so grid cell hit testing never sees `fit: 'refuse'` and returns a one-column fit. The same loss makes an occupied compacted cell reject an outer `cell: 'displace'` policy.
- evidence: read
- severity: medium
- size: line
- cause: option projection discards the host's cell drop policy
- confidence: sure

## Forwarded fast previews index hidden children against the pre-splice order
- where: src/layout/forward.ts:392 (forwardPreview)
- scenario: Preview an incoming child inserted before A in an order A, hidden B, C. The wrapper receives draft items incoming, A, C but B still has before=1. For an assigned pager the hidden slot reaches the wrapped layout before A, whereas the canonical adapter projects B to before=2, after A. A custom strategy that draws a reveal control at the supplied slot shows it on the wrong side of A during the fast preview.
- evidence: read
- severity: low
- size: function
- cause: draft item splice does not project hidden slots
- confidence: sure

## A wrapped fast preview can reject a reorder that its fallback layout visibly performs
- where: src/layout/forward.ts:395 (forwardPreview)
- scenario: Wrap a custom strategy that returns null from its optional fast hook for same-parent reorders and whose layout assigns x positions solely by item order. Reorder the second item to the front. The forwarded path draws the swapped positions but returns accepted=false, because layout never sets isPreview and the fallback checks only arrivals. Without the wrapper the null delegates to the canonical host path, which compares the new positions with the baseline and marks the same reorder as a preview.
- evidence: read
- severity: low
- size: function
- cause: local fast-hook fallback bypasses canonical reorder detection
- confidence: sure

## Floating passes tiled previews an insertion index that still counts floats
- where: src/layout/floating.ts:393 (compose)
- scenario: Wrap a strategy that draws its drop marker from the documented `preview.insertIndex`. With child order float, A, B, insert a tiled child between A and B. The floating wrapper hands the inner layout items A, incoming, B and index 2, which names the slot after incoming in that list. The marker appears one slot late. The forwarded fast hook derives index 1 by looking up the child in the filtered list.
- evidence: read
- severity: low
- size: function
- cause: preview index is carried across item filtering
- confidence: sure

## A forwarded affordance receives hidden slots from the outer layout
- where: src/layout/forward.ts:233 (forwardInner dispatchAffordance)
- scenario: Inside a floating wrapper, use a custom tiler whose seam dispatch keeps a hidden child's reserved slot. Given float, hidden H, visible A, inner layout receives H at before=0 and draws its seam accordingly. Dispatch of that seam receives only A in items but spills through the outer H at before=1, so the tiler applies the gesture to a slot after A instead of the one it drew. Hidden floats can also reach the tiler's dispatch even though its layout never sees them.
- evidence: read
- severity: low
- fix: src/layout/floating.ts, src/layout/page.ts, src/layout/desktop/strategy.ts
- size: design
- cause: dispatch remaps visible items but passes hidden items unchanged
- confidence: sure

## Forwarded previews reseed a valid null strategy state
- where: src/layout/forward.ts:353 (forwardPreview)
- scenario: Wrap a custom strategy with Warp. It seeds a selected pane and uses null to represent clearing that selection. After a host command persists null, ordinary layout receives null and leaves the selection clear. The next drag preview reseeds the state and the wrapped fast hook sees the original selected pane, so the selection reappears only during preview. The host seeds only for undefined state.
- evidence: read
- severity: low
- size: line
- cause: nullish state fallback treats persisted null as uninitialized
- confidence: sure

## A second forwarded config write can erase a synchronous listener's update
- where: src/layout/forward.ts:216 (forwardInner dispatchAffordance)
- scenario: A wrapped custom affordance writes its nested config twice, first to change a track and then to update a label. A synchronous container.configChanged listener updates another field in the nested bag in response to the first write. The proxy reconstructs its next options from its original patch and never sees the listener's change. Its second write replaces the whole inner bag and silently restores the listener's field to its old value.
- evidence: read
- severity: low
- size: function
- cause: forwarded merge patches are composed against cached options after reentrant writes
- confidence: sure

## Files read

src/layout/empty-rect.ts
src/layout/float-size-record.ts
src/layout/floating.ts
src/layout/forward.ts

<!-- done: 9 findings, files read: 4 -->
