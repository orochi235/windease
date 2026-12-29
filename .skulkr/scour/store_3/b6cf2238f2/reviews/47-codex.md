## Closing the implicit active tab on the last assigned page skips its fallback
- where: src/store/move/settle.ts:222 (departureSelection)
- scenario: Mount pageStrategy(stackStrategy) with childOrder [a, b, c], a and b on page 0, c alone on page 1, current page 1, and inner config { fallback: 'prev' } with no activeId. Unregister c. The surviving-candidate calculation clamps to page 0, then the old-selection calculation mixes a and b into c's former page and picks a as the old active tab. The stack displays a after the close instead of applying prev from c and selecting b.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts, src/store/focus/succession.ts
- size: function
- cause: post-departure page membership used for the pre-departure selection
- confidence: sure

## Replacing a child ignores a strategy's explicit state reset
- where: src/store/replace-slot.ts:193 (renamedChild)
- scenario: A custom strategy stores a selected child ID as string | undefined and returns { state: undefined } from renameChild when the selected child is replaced, so the new row can use its default selection. Split the selected child into a wrapper. The replacement treats the explicit reset as an omitted field and leaves the old child ID stored. The strategy still tries to select a child that has left the row.
- evidence: read
- severity: low
- fix: src/tear/wrap.ts, src/showing.ts
- size: function
- cause: undefined used for both an explicit state reset and an absent result
- confidence: sure

## A filtered second host can move a split desktop window to the wrong cascade slot
- where: src/store/replace-slot.ts:210 (captureRow)
- scenario: Attach a measured desktop host showing two unpositioned windows a and b with preferred sizes, then attach a second host using the same strategy but with no viewport and a filter that only includes b. Split b in place. Slot capture uses the first host's viewport and the second host's filtered row, so it reads b's position as the first cascade slot. The second host's filter also excludes the new wrapper. Restore sees no wrapper placement and persists the incorrect first position, overlapping a in the measured view instead of keeping b's original position.
- evidence: read
- severity: medium
- fix: src/tear/hosts.ts
- size: function
- cause: viewport and row filter read from different hosts
- confidence: sure

## Files read

src/store/move/settle.ts
src/store/move/transit.ts
src/store/options.ts
src/store/participants.ts
src/store/patches.ts
src/store/pins.ts
src/store/reads.ts
src/store/replace-slot.ts

<!-- done: 3 findings, files read: 8 -->
