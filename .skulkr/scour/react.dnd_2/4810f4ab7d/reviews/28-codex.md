## The tab model hides tabs on other assigned pages and refuses to activate them
- where: src/react/dnd/useStack.ts:65 (useStack)
- scenario: Wrap a stack in an assigned pager, with tab A on page 0 and tab B on page 1. On page 0, the tab model omits B because members applies the current page filter. Even if the host already knows B's ID and calls activate(B), the includes guard applies the same filter and returns before setActiveChild can switch pages. The README documents selecting a tab on another assigned page through activate.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: current-page membership used as tab eligibility
- confidence: sure

## A stationary drag misses a target connected inside a new shadow root
- where: src/react/dnd/useDropTarget.ts:137 (useDropRegistration)
- scenario: During a drag, mount a target in a detached portal mount point. Insert the mount point under an existing descendant of a connected host's open ShadowRoot while the pointer stays over the future target. The disconnected watcher observes the document and previously known roots, but document subtree observation stops at a shadow boundary and the detached target has no path to the new root. The hook never refreshes the stationary hover when the target connects.
- evidence: read
- severity: low
- fix: 
- size: design
- cause: disconnected observation cannot discover a new shadow root
- confidence: likely

## A zero-sized explicit CSS grid row shifts the inferred drop lanes
- where: src/react/dnd/useDropIntentTarget.ts:354 (cssGridTracks)
- scenario: Use a flow Zone on a CSS grid with two 100px columns, rows of 100px, 0px and 100px, and a 20px row gap. Put A across row 1 and B across row 3. CSS puts row 3 at y=140 because the explicit zero-height row still has gaps on both sides. The resolver removes that row and starts row 3 at y=120. At x=170, y=130 it uses B's trailing half and inserts after B. The point is in the gap before row 3 and should resolve to the seam before B.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: explicit zero tracks treated as collapsed auto-fit tracks
- confidence: sure

## A reorder handle moved into a shadow tree keeps its old style registration
- where: src/react/dnd/useReorderSources.ts:312 (bindHandlePolicy)
- scenario: In a handle-only pane, a widget moves its existing marked block grip from light DOM into an open shadow root of a descendant host. The pane still owns that grip through composed ancestry, so the watcher finds it but skips rebinding because it is already marked. The retained document styles do not apply in the new shadow tree. The grip continues working with a mouse but no longer claims touches for dragging.
- evidence: read
- severity: low
- fix: 
- size: design
- cause: style retention keyed by element without its styling root
- confidence: likely

## An external tab strip keeps a stale active ID after the layout resizes
- where: src/react/dnd/useStack.ts:55 (useStack)
- scenario: Render a separate tab strip beside a stack Container with a 28px header and an initially tall viewport. Resize the Container down to 28px so the body disappears. The hook's shownChildren query would now return no active ID, but only the host publishes the viewport change. The external tab strip still highlights its old active ID until an unrelated render.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: no subscription to measured layout inputs
- confidence: sure

## An element-only preview can resize a nested split destination
- where: src/react/dnd/useDropPreview.ts:95 (useDropPreview)
- scenario: Set splitPreview="element" on an outer Container and use its dropIntent callback to split onto a pane inside a nested Container with the default preview mode. The nested destination chooses its own layout mode and applies the trial, shrinking the pane before release. The outer Container's element mode promises a shade with the pane staying put.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts, src/dnd/dropIntent.ts
- size: design
- cause: element preview mode missing from the resolved split
- confidence: sure

## Index-based grid drops lose a spanning pane on its second row
- where: src/react/dnd/useDropIntentTarget.ts:538 (flowDropResolver)
- scenario: In a two-column placed grid with index-based drops, give the first pane A a two-row span on the left. Place B and C in the top and bottom cells on the right. The inferred first track includes A and B, then intersects its vertical bounds down to B's row. The next track contains C alone. Dropping on the left half of A in row 2 therefore inserts before C rather than before A, even though the pointer is inside A and on its leading side.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: spanning pane assigned to one inferred lane
- confidence: sure

## A live preview can restore a concealed pane to the drop geometry
- where: src/react/dnd/useDropIntentTarget.ts:773 (useDropIntentTarget)
- scenario: Render a placed child that remains visible in store and in the layout placements but whose chrome carries aria-hidden="true", as in the concealed-wrapper hit-test test. Before preview the DOM path excludes it. Once an insert opens a live preview, the base-layout path reads all member placements and the final hidden filter only checks CSS visibility. The concealed pane appears in the custom resolver's rects and can become a midpoint or structural drop target on the next sample.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: base-layout hit test bypasses DOM concealment filter
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 8 findings, files read: 5 -->
