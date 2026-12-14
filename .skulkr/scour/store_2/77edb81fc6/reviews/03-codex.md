## A batch move can throw after lifting the survivor of a pinned group
- where: src/store/move/settle.ts:42 (settle)
- scenario: Parent P has order [A, X, G], where G is pinned at 2 and is an autoUnsplit group with children [B, C]. Move A and B together to another container. G dissolves before P's pins are clamped, so unsplit captures G's stale pin 2, lifts C, deletes G, and throws when it tries to pin C at 2 in the two-child P. A and B have already moved. The move should finish and give C the clamped slot.
- evidence: read
- severity: high
- fix: src/split.ts
- size: function
- cause: automatic unsplit inherits a pin before source orders settle
- confidence: sure

## Replacing activity compares values without checking own key presence
- where: src/store/patches.ts:113 (setActivity)
- scenario: Set activity to `{ constructor: 'finish' }`, then clear it with the documented `setActivity(id, {})`. The inherited `constructor` on the empty object hides the removal and the activity stays visible. An activity bag carrying an optional unread count also loses an added own `unread: undefined` entry when that is the only change. The replacement should compare own keys as well as their values.
- evidence: read
- severity: low
- size: function
- cause: value equality used as a test for key presence
- confidence: sure

## Wrapping jumps ahead of a sibling whose group dissolved during the move
- where: src/store/wrap.ts:274 (restoreWrappedSlot)
- scenario: Parent P has `[G, target, other]`, with autoUnsplit group G holding `[source, survivor]`. Stack source onto target, or split source into target. The source move dissolves G and lifts survivor into its old slot. The wrapper then jumps in front of survivor because G is gone and its replacement did not occur in the original order. P should finish with `[survivor, wrapper, other]` so each operation preserves the target's slot.
- evidence: read
- severity: medium
- size: function
- cause: slot restoration drops replaced siblings from the saved prefix
- confidence: sure

## A safe wrap is refused when an inner group can dissolve
- where: src/store/wrap.ts:244 (assertWrapKeepsTarget)
- scenario: A non-stack parent contains target, and target contains an autoUnsplit group with source and survivor. Stack source onto target. Moving source would lift survivor one level into target and leave target in the new stack. Preflight refuses the whole operation because it treats dissolution anywhere inside target as dissolution of target itself. The same refusal applies to splitInto.
- evidence: read
- severity: medium
- size: function
- cause: preflight tests ancestry without distinguishing a surviving ancestor from the group being removed
- confidence: sure

## An explicit turn hint is overwritten by an older animation
- where: src/store/turn.ts:56 (tick)
- scenario: Begin a 100 ms turn to 90 degrees and advance it to the halfway frame. Set `hints.turn` explicitly to 180 with `setHints`, for example when a host applies a saved angle. The next tick overwrites 180 with the old interpolation, the completed turn restores 90, and a settled-turn snapshot between the explicit write and completion still reads the pre-animation angle. The explicit update should persist in both rendering and settled snapshots.
- evidence: read
- severity: medium
- fix: src/store/patches.ts
- size: function
- cause: animated and explicit writes to the same hint have independent state
- confidence: sure

## An immediate turn skips the documented history transaction
- where: src/store/turn.ts:28 (turnTo)
- scenario: Use the documented transaction event pairing to capture undo entries, then call `turnTo(id, 90)` with no running turn. The hints event fires, but no transaction ends and no undo entry is captured. Supplying a duration, or making the same call during a running turn, brackets the update as documented.
- evidence: read
- severity: medium
- size: line
- cause: the idle immediate path bypasses the turn commit transaction
- confidence: sure

## A batch reorder can split a run even when consecutive slots are available
- where: src/store/store.ts:227 (moveNodes)
- scenario: In one container, use order `[A, B, pin1, C, pin2, D]` with pins at 2 and 4. Call `moveNodes([A, B], parent, 3)`. The result puts A and B at 3 and 5 on opposite sides of pin2, even though slots 0 and 1 can hold them together. The advertised consecutive run can be preserved here without moving either pin.
- evidence: read
- severity: medium
- fix: src/pinning.ts
- size: function
- cause: placement falls back to separated slots before searching earlier consecutive slots
- confidence: sure

## Files read
src/store/move/settle.ts
src/store/options.ts
src/store/patches.ts
src/store/pins.ts
src/store/reads.ts
src/store/store.ts
src/store/turn.ts
src/store/wrap.ts

<!-- done: 7 findings, files read: 8 -->
