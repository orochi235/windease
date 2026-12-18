## Collapse projection omits the active tab written when an implicit selection is promoted
- where: src/collapse.ts:206 (projectCollapseNodes)
- scenario: A stack has no explicit activeId and its first visible tab is an autoUnsplit group. Moving one of that group's two children away promotes the survivor. A collapse policy that reads the stack's config through getNode sees activeId unset in the projection, while unsplit's transferReplacementSelection resolves the implicit active tab and writes the survivor's ID. For example, a policy that keeps the explicitly selected empty tab open can return a different extent for prospective layout and the committed tree.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: projection copies only explicit selection
- confidence: sure

## A projected departure reorders pins but leaves their placement indices stale
- where: src/collapse.ts:193 (projectCollapseNodes)
- scenario: A strip contains an autoPrune wrapper at index 0 and a child pinned at index 1. Moving the wrapper's only child away prunes the wrapper, leaving the pinned child at index 0. A collapse policy that opens another empty pane when getNode(pinned).membership.placement.pinned is 0 still reads 1 in the projected tree, even though its projected parent already lists it at 0. After the move, clampPins writes 0 and the policy opens the pane.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: projected child order changes without corresponding pin writes
- confidence: sure

## A collapse policy sees a stale active tab after a projected prune
- where: src/collapse.ts:201 (projectCollapseNodes)
- scenario: A stack has tabs A, G and B, with activeId G and fallback 'next'. G is an autoPrune group with one child. Moving that child out removes G. A collapse policy that reads this stack while sizing another empty container sees G missing from childOrder but still active in the projected config. Unregistering G on commit selects B. A policy whose extent depends on B being selected returns different answers before and after the move.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts, src/store/fallback.ts
- size: function
- cause: projected removal skips stack fallback
- confidence: sure

## Strict split collapse policies can read the target's obsolete slot
- where: src/collapse.ts:172 (projectCollapseNodes)
- scenario: An autoUnsplit group contains exactly two siblings, source S and an empty container T, and the group has a fixed-width placement in its own parent. Call strict splitInto(S, T) with a collapse policy that keeps T at 24 px when its placement has a fixed width and 100 px otherwise. The departure projection predicts that removing S will promote T and supply the group's placement, then uses that record instead of the prepared T record in the new strip. The real split inserts its wrapper before moving S and T and clears both panes' old sizes. The policy can therefore cause strict preflight to refuse a split that fits after commit.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: standalone departure promotion overrides prospective split membership and placement
- confidence: sure

## Constructed nodes retain the caller's mutable placement bag
- where: src/constructors.ts:77 (createNode)
- scenario: Register a pane with a reusable placement object such as { size: { w: 200 } }. Updating that input object later, for example assigning placement.size = { w: 300 } before using the bag for another pane, directly changes the first pane's registered placement. A cached layout receives no invalidation, and a transaction that throws cannot undo the mutation. The same alias exists for container config, metadata and hints.
- evidence: read
- severity: medium
- size: function
- cause: constructor retains mutable caller-owned options in store records
- confidence: sure

## Drop configuration accepts a fit requirement with no cell drop mode
- where: src/container-config.ts:43 (DropConfig)
- scenario: A host sets drop to { fit: 'refuse' } to require a valid grid cell and enough room for its pane. This typechecks, but both React registration paths only forward requireCell when cell is true or 'displace', so the drop can proceed as an ordinary insertion. The type should require a cell mode when fit is present.
- evidence: read
- severity: low
- size: design
- cause: dependent options declared independently
- confidence: sure

## Departure projection loses the floating size transferred by automatic unsplit
- where: src/drop-departure.ts:70 (projectPromotion)
- scenario: A sized autoUnsplit group was floated into a desktop, recording the floating size in its placement. Drag one of the group's two children away. The projection gives the survivor the group's old sizeRecord verbatim and keeps the survivor's original preferredSize. The actual unsplit gives the survivor the floating size and rewrites sizeRecord.prior to the survivor's own previous preferred size. A prospective collapse policy that sizes an empty promoted container from getNode(id).hints.preferredSize therefore reads the inner size where the committed layout reads the floated size.
- evidence: read
- severity: low
- fix: src/split.ts, src/tear.ts
- size: function
- cause: promotion copies slot placement without transferring float size metadata
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drop-departure.ts

<!-- done: 7 findings, files read: 6 -->
