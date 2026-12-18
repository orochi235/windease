## Hiding from a horizontal seam can undo a later vertical size edit
- where: src/layout/seam-bury.ts:226 (commitBury)
- scenario: Start dragging a horizontal strip seam configured with `overshoot: 'hide'` and resize a surviving pane. Before release, a host updates that pane’s `placement.size.h` while retaining the current width. Release to hide the victim. The restore replaces the surviving pane’s full size object with the pointer-down snapshot, losing the host's height edit even though the gesture wrote only width. It also restores the entire share key for panes whose gesture wrote only size.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts, src/react/AffordanceHandle.tsx
- size: design
- cause: restoration tracks pane IDs instead of the fields the gesture changed
- confidence: sure

## A legacy seam restoration callback can write an old pane's size to its replacement
- where: src/layout/seam-bury.ts:255 (commitBury)
- scenario: Use the supported custom writer to route restoration for two resized panes. While handling the first pane, the owner unregisters the second and registers a fresh pane with the same ID in the same strip. The next restoration callback sends the fresh pane the old pane's captured placement. The membership check passes because the ID and parent match, even though the replacement was never resized by this gesture.
- evidence: read
- severity: low
- fix:
- size: function
- cause: deferred restoration checks parent membership without checking node identity
- confidence: sure

## Bounded skyline can permanently withhold a content-sized pane that fits beside another
- where: src/layout/skyline.ts:139 (skylineStrategy.layout)
- scenario: Render a 300×100 bounded skyline with a 200×100 block followed by a never-placed text pane with content height and a preferred size of 100×110. The estimate withholds the text initially. Without an unplaced measurement width, the renderer measures it at the full 300px viewport width. Even if its text needs only 80px of height at the intended 100px width, the resulting 300px-wide natural size sends it below the block, where it remains withheld. Shelf supplies the preferred wrapping width to the same renderer and can place the pane after measuring.
- evidence: read
- severity: medium
- fix: src/layout/shelf.ts
- size: function
- cause: missing wrapping width on withheld items
- confidence: sure

## Replacing a fallback tab overwrites the stack's explicit selection
- where: src/layout/stack.ts:146 (renameChild)
- scenario: A host hides tab B and then sets the stack's `activeId` to B in preparation for showing it later. The layout falls back to visible tab A. Split A so a wrapper replaces it in the same slot. The rename treats the fallback as an explicitly selected tab and overwrites `activeId` with the wrapper ID. When the host shows B, the wrapper stays active instead of honoring the selection already in config.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fallback resolution is used to decide which explicit ID to rename
- confidence: sure

## Files read

src/layout/seam-bury.ts
src/layout/shelf.ts
src/layout/skyline.ts
src/layout/stack.ts
src/layout/sticky.ts

<!-- done: 4 findings, files read: 5 -->
