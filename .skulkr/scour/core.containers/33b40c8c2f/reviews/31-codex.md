## Projected collapse reads retain pin indices that the move changes
- where: src/collapse.ts:193 (projectCollapseNodes)
- scenario: A source strip holds a departing pane at index 0 and a pinned pane at index 1. A collapse policy reads that pinned pane through getNode to choose its rail extent. Projection removes the departing pane and puts the pin at index 0 in childOrder, but getNode still reports placement.pinned as 1. The committed move clamps the pin to 0, so the same policy can choose a different extent during strict split admission and after the move.
- evidence: read
- severity: medium
- size: function
- cause: projected order lacks matching placement updates
- confidence: sure

## Projected collapse omits stack fallback after a tab leaves
- where: src/collapse.ts:200 (projectCollapseNodes)
- scenario: An active tab in a stack configured with fallback: 'next' is moved out during a strict split. An empty container's collapse policy reads that stack's activeId through getNode. Projection removes the tab from childOrder while leaving activeId pointing at it. The committed move selects the next visible tab, so a policy using that selection can give the admission check a different extent from the resulting layout.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts, src/store/fallback.ts
- size: function
- cause: projection skips departure selection fallback
- confidence: sure

## Drop configuration accepts fit without cell targeting
- where: src/container-config.ts:34 (DropConfig)
- scenario: A typed DropConfig with only fit: 'refuse' still permits ordinary insert drops because the binding consults fit only with cell: true or 'displace'. The type accepts an inert fit constraint even though the property promises to require a valid cell with enough room for the pane.
- evidence: read
- severity: low
- size: design
- cause: fit is independent of cell mode
- confidence: sure

## Projected collapse misses implicit active-tab transfer on unsplit
- where: src/collapse.ts:205 (projectCollapseNodes)
- scenario: A stack has no activeId and its first visible tab is a two-child autoUnsplit group. Moving one child out lifts its sibling. The real unsplit writes the promoted sibling's ID as activeId because the group was the effective active tab. The projection only transfers an explicitly stored activeId. A collapse policy that uses the stack's activeId to keep the active tray open can choose zero during strict split admission and a positive extent in the committed tree.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: explicit selection check omits effective stack selection
- confidence: sure

## A projected split leaves the old target in its outer parent's child order
- where: src/collapse.ts:187 (projectCollapseNodes)
- scenario: Strict splitInto places an empty tray beside an existing pane in a new strip wrapper. A collapse policy reads the prospective wrapper's parent through getNode to tell whether the wrapper occupies its first slot. The wrapper appears in the projected records and names that parent, but the parent's childOrder still names the old pane, which now claims the wrapper as its own parent. The policy can choose a different extent at admission from the extent it chooses once the wrapper occupies the slot.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: synthetic wrapper lacks an outer slot replacement
- confidence: sure

## Departure projection omits the preferred size inherited from a floating group
- where: src/drop-departure.ts:72 (projectPromotion)
- scenario: Float an autoUnsplit group with a supplied size under a mounted floating strategy, then use strict splitInto to move one of its two children into a different group. A collapse policy inspecting the remaining child's preferred size sees its old hint in the departure projection. Actual unsplit gives the promoted child the floating group's size when it carries a float size record, so strict admission can size an empty tray differently from the committed layout.
- evidence: read
- severity: low
- fix: src/split.ts, src/tear.ts
- size: function
- cause: promotion projection copies placement only
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drop-departure.ts

<!-- done: 6 findings, files read: 6 -->
