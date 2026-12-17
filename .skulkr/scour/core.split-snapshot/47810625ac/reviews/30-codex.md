## Wrapping a pane changes its aspect even when its parent ignores turns
- where: src/split-fit.ts:34 (replacementSizingHints)
- scenario: Place a pane with preferred size 200×100, aspect 2, and turn 90° in a justified container, then split it. Justified originally uses aspect 2 because it ignores turns. The replacement gets aspect 0.5 and the same justified row now lays out a portrait slot. Preserve the parent's sizing interpretation when transferring the slot.
- evidence: read
- severity: medium
- fix: src/split.ts, src/store/wrap.ts
- size: design
- cause: slot hints always use strip rotation semantics
- confidence: sure

## The seam benchmark starts with two zero-width panes and cannot drag their boundary
- where: src/store.bench.ts:33 (build)
- scenario: Run the seam-drag benchmark with its hintless panes. The seeded strip defaults to fill off and a zero item size, and neighbor resize has no combined width to transfer across the first seam. Alternating −1 and +1 measures rejected movement and cached layout instead of the resize writes and layout the baseline is meant to cover.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: benchmark strip never enables fill
- confidence: sure

## A strict strip split accepts a zero-width target despite a positive requested floor
- where: src/split.ts:442 (stripFloor)
- scenario: With the built-in `collapse()` policy, wrap a visible empty container with an x split in a 200×100 slot and request `strict.minSize: { w: 80, h: 0 }`. The target gets a zero-width placement and the new pane gets the row. Strict admission checks neither the requested width nor the rendered zero against it. A policy set to collapse the same target to 24 px rejects the split for being below the requested 80 px.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: zero collapse bypasses the explicit split floor
- confidence: sure

## Strict split checks a rotated pane's drawing minimum against a slot maximum
- where: src/split.ts:377 (checkedFloor)
- scenario: Wrap a pane with turn 90°, preferred size and minimum 120×60, and maximum width 70 in an x strip split with 200×150 available. The strip can cap its reserved width at 70 and still draw a full 120×60 pane because the rotated drawing needs only 60×120 of that slot. Preflight throws because it compares the drawing minimum width of 120 to the strip's unrotated slot-width cap of 70 before checking the drawing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: early max comparison mixes slot and drawing axes
- confidence: sure

## Strict wrap gives collapse policies an unreadable prospective parent
- where: src/split.ts:413 (proposedPane)
- scenario: Use the documented collapse-policy `getNode(parentId)` to check whether an empty pane has a visible sibling in its new container. Strict x wrap of an empty pane beside a new panel supplies the new group ID but the lookup returns undefined. A policy that collapses only when the sibling exists lets a requested 80px floor pass admission, then collapses the pane to 24px after the split when the same lookup sees the sibling.
- evidence: read
- severity: medium
- fix: src/collapse.ts
- size: design
- cause: prospective parent descriptor supplied without projecting its node and children
- confidence: sure

## Strict splitInto misses a target collapse after a descendant group unsplits
- where: src/split.ts:817 (assertSplitIntoFits)
- scenario: A visible target container has one visible autoUnsplit group containing a visible source and a hidden sibling. Split the source onto the target with a 200×100 slot, an 80px width floor, and `collapse({ to: 24 })`. Preflight removes the source from its projection but still sees the visible group inside the target. Moving the source dissolves that group, leaving the target with only the hidden child. The committed target collapses to 24px despite passing the 80px check.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: departure projection discards the promoted replacement
- confidence: sure

## Wrapping a turned pane loses the strip's cross-axis alignment
- where: src/split-fit.ts:40 (replacementSizingHints)
- scenario: In a 500×300 horizontal strip with centered cross alignment, split a pane whose preferred size is 200×100 and whose turn is 90°, with no aspect hint. Its original reserved rect is 100×200 and centered vertically. The replacement keeps the rotated preferred size but carries neither a turn nor an aspect. The same strip gives it the full 300px height, changing the slot's bounds and alignment.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rotated preferred size transferred without its cross-axis sizing rule
- confidence: sure

## Files read

src/split-fit.ts
src/split-types.ts
src/split.ts
src/store-structure.ts
src/store.bench.ts

<!-- done: 7 findings, files read: 5 -->
