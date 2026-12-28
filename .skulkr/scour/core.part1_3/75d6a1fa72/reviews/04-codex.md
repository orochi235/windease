## An outer strip can miss resize locks behind a nested registry
- where: src/layout-node-adapter.ts:327 (hasLockedStripDescendant)
- scenario: Mount a root strip with one registry and a child strip with a different registry that names a deeper strip under a custom ID. Leave the deeper strip's host unattached and put a visible resize-locked pane inside it. The walk recognizes the mounted child strip but keeps looking up the deeper strip in the root registry. The outer seam stays enabled and can resize the locked pane through its ancestors. The lookup should carry the child strip's registry into its subtree.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: descendant lookups keep the outer registry
- confidence: sure

## Nested size limits can omit a strip named by an intermediate host
- where: src/layout-node-adapter.ts:286 (derivedLimits)
- scenario: An outer strip and its child strip use separate host registries. The child host knows a custom strategy ID for an unattached grandchild strip. Put a pane with a 200px minimum in that grandchild. The child host includes the minimum in its own layout, but the outer host computes the child strip's limits using its own registry again at the grandchild. It can size the child strip below the floor that its own layout enforces.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: recursive limit calculation loses the current host's registry
- confidence: sure

## Outer layout keeps an old floor after the nested host filters out a pane
- where: src/layout-node-adapter.ts:280 (derivedLimits)
- scenario: Cache an outer strip's layout while a nested strip contains two visible panes with minimum widths. Then attach a host to the nested strip with `includeChild` excluding one pane, without changing the store. A fresh call to the adapter would compute the smaller floor from the new filter, but the outer host keeps its cached seam bound. Host attachment only asks the parent to recheck collapse, which does nothing when no collapse policy is installed.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/container-host/wire.ts
- size: design
- cause: nested filter inputs do not invalidate the outer layout
- confidence: sure

## An inner pane opening during drag leaves the outer seam bound stale
- where: src/layout-node-adapter.ts:287 (derivedLimits)
- scenario: Use `collapse({ to: 0, dragTo: 40 })` in a strip containing a nested strip. In the nested strip, one child has a 100px minimum width and another is an empty drop target. When an accepted drag opens the target, a fresh projection increases the outer pane's floor from 100px to 140px. The outer host's drag update compares a key built only from direct collapse extents and resize locks. Its direct child is still open and unlocked, so the cached bound stays at 100px.
- evidence: read
- severity: medium
- fix: src/container-host/inputs.ts
- size: function
- cause: drag invalidation omits derived limits
- confidence: sure

## A nested custom limits hook receives no measured content size
- where: src/layout-node-adapter.ts:286 (derivedLimits)
- scenario: A custom strategy's pure `limits` hook uses `item.natural?.w` to keep a content-sized child from being clipped. Give the nested host a 180px measurement for that child. The strategy's layout sees 180px, but its limits hook always receives the child without `natural`, so the outer seam can shrink the slot below the measured width.
- evidence: read
- severity: low
- fix: src/container-host/wire.ts, src/tear/hosts.ts
- size: design
- cause: recursive limits use bare items without host measurements
- confidence: sure

## Files read

src/guide/Draft.tsx
src/guide/demos.css
src/guide/demos.tsx
src/guide/draft.css
src/history.ts
src/index.ts
src/internal-snapshot-registration.ts
src/layout-node-adapter.ts

<!-- done: 5 findings, files read: 8 -->
