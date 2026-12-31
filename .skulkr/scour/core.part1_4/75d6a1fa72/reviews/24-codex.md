## History drops changes to the order of keys in plain record snapshots
- where: src/history.ts:218 (sameSnapshotProperties)
- scenario: An editor stores sections in a Record and displays them with Object.keys. A transaction rebuilds { intro: "Intro", body: "Body" } as { body: "Body", intro: "Intro" } to put Body first. The end snapshot is discarded as unchanged because every key still has the same descriptor and value. Undo cannot restore the original display order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: own-key comparison ignores enumeration order
- confidence: sure

## History treats arrays of plain objects from an iframe as opaque
- where: src/history.ts:65 (sameSnapshotData)
- scenario: A browser app captures immutable snapshots with an editor running in a same-origin iframe. The iframe returns fresh arrays of ordinary section records on each capture. Ending a transaction with unchanged sections still appends an undo entry and clears any redo tail because the iframe's plain objects do not inherit the parent realm's Object.prototype.
- evidence: read
- severity: low
- fix:
- size: function
- cause: plain-object detection uses the importing realm's prototype
- confidence: sure

## History ignores changes to whether Error fields can be enumerated
- where: src/history.ts:199 (sameErrorValue)
- scenario: A history client adds an explicit name to errors for an error panel that spreads own enumerable fields. A transaction replaces new Error("missing") with an equivalent error carrying its copied stack and an own enumerable name of "Error". The error panel now receives a name from the spread, but history discards the change because both property reads return "Error".
- evidence: read
- severity: low
- fix:
- size: function
- cause: special Error field comparison discards descriptor enumerability
- confidence: sure

## An unflushed row config can leave a resize seam active that dispatch refuses
- where: src/layout-node-adapter.ts:344 (stripOver)
- scenario: Use a throttled store with a horizontal outer strip, an aspect-ratio group, and a vertical inner strip whose overflow withholds a locked pane. With the outer strip's default cross alignment, the seam is usable because the seam cannot bring that pane into the inner strip's fixed height. Set the outer config to crossAlign: 'center'. Before publication, rendering still projects locks with the old stretch options even though it reads the live subtree. Dispatch uses the new centered options, sees that the seam can change the inner height, and refuses a seam that still advertises travel.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the live lock projection uses the published outer strategy options
- confidence: sure

## Swell can resize a nested box along an axis the resize-lock walk treats as fixed
- where: src/layout-node-adapter.ts:572 (hasLockedStripDescendant)
- scenario: In a horizontal warp(stripStrategy, [swell({ gain: 2 })]) row, give one pane a vertical inner strip with overflowMode: 'unplaced'. The locked second inner pane fits only when the group is magnified. Start with the measured height below that threshold and a stationary layout pointer near the group. Moving the outer seam shifts the group's center toward the pointer, so swell increases its height enough to place the locked pane. The lock walk uses the pre-drag height to exclude the pane because the ordinary strip has no turn or cross-axis shaping, leaving the seam usable.
- evidence: read
- severity: medium
- fix: src/layout/warp/swell.ts
- size: design
- cause: resize-lock coupling ignores geometry changes from warp passes
- confidence: likely

## Files read

src/history.ts
src/index.ts
src/internal-snapshot-registration.ts
src/layout-node-adapter.ts

<!-- done: 5 findings, files read: 4 -->
