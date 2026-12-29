## Transaction history loses changes to shared references inside a snapshot

- where: src/history.ts:54 (sameTransactionSnapshot)
- scenario: Serialize a node whose metadata has two fields referencing the same object, then replace one field with a distinct object holding the same values and end a history transaction. Structured cloning preserves the shared reference within each snapshot, but the comparator permits one object to match both distinct objects, skips the undo entry, and keeps the old reference topology.
- evidence: read
- severity: low
- fix: src/history.ts
- size: function
- cause: visited pairs allow one-to-many object matches
- confidence: sure

## Transaction history skips typed-array changes that keep the visible bytes

- where: src/history.ts:43 (sameTransactionSnapshot)
- scenario: A snapshot stores a thumbnail as a Uint8Array subview into a larger backing buffer. Change a byte outside the view, then end a history transaction with a fresh structured clone of the data. The comparator only reads the bytes inside the view and skips the entry, even though the stored thumbnail's buffer has different contents and a restore can access those bytes.
- evidence: read
- severity: low
- fix: src/history.ts
- size: function
- cause: byte views are compared without their backing buffers
- confidence: sure

## Unchanged Error metadata consumes a transaction history entry

- where: src/history.ts:53 (sameTransactionSnapshot)
- scenario: Store a captured Error in a node's metadata with setMeta, push serialize(store), and end a history transaction after an operation that leaves the tree unchanged. Serialization produces a fresh Error object each time. The default comparator rejects the Error prototype, so the unchanged transaction consumes an undo step and can discard an existing redo tail.
- evidence: read
- severity: low
- fix: src/history.ts
- size: function
- cause: structured-cloned Error values lack a comparison branch
- confidence: sure

## The core entry point exposes DOM measurement outside a DOM adapter

- where: src/index.ts:74 (elementFrame export)
- scenario: The public elementFrame helper reads getBoundingClientRect and scroll and client properties in src/element-frame.ts. The implementation sits outside src/react and the *-dom.ts adapters, so this entry point exposes a DOM-reading implementation on the core side of the required boundary.
- evidence: read
- severity: low
- fix: src/element-frame.ts, src/index.ts
- size: design
- cause: DOM measurement is implemented in a core module
- confidence: sure

## A second host can disable a strip seam's descendant resize lock

- where: src/layout-node-adapter.ts:306 (stripOver)
- scenario: Mount a ContainerHost whose registry maps the root's strategy ID to stripStrategy. Give it a nested strip with a visible resize-locked leaf. Mount a second host for the same root whose registry maps that root strategy ID to gridStrategy. The first host still draws and dispatches its strip seam using its own registry, but stripOver resolves the outer strategy through the newest host, sees a grid, and omits the inherited lock. Dragging the first host's seam can then resize the locked leaf through its group.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: outer strip detection prefers the newest host over the current renderer
- confidence: sure

## A redraw in the headless tree can import a mounted host's child filter for resize locking

- where: src/layout-node-adapter.ts:467 (hasLockedStripDescendant)
- scenario: Run layoutTree on a horizontal strip containing a vertical strip with a locked leaf. A ContainerHost for the vertical strip filters the leaf out. layoutTree uses its own registry and draws the leaf without that filter. The descendant-lock walk still selects members through arrangementOf, whose default admission checks the mounted host, so the headless outer seam reports an available resize that would change the width of the locked leaf it draws.
- evidence: read
- severity: low
- fix: src/layout-node-adapter.ts, src/focus/arrangement.ts
- size: function
- cause: row membership consults live filters during an explicit headless pass
- confidence: sure

## An aspect-shaped nested strip can resize a locked pane that was unplaced

- where: src/layout-node-adapter.ts:482 (hasLockedStripDescendant)
- scenario: In a horizontal strip with crossAlign: 'center', place a vertical strip with hints.aspect: 2 and overflowMode: 'unplaced'. Its initial 200px width gives it 100px of height, so only the first of two fixed 60px panes fits. Mark the second pane resize-locked. The outer seam can grow the vertical strip to 260px wide and 130px tall because the lock walk assumes the vertical length stays at 100px and excludes the second pane. The locked pane then appears at the new cross-axis width. A row whose resize can bring the locked pane into the layout should keep its lock in the seam calculation.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: perpendicular strip length is assumed invariant despite aspect sizing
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

<!-- done: 7 findings, files read: 8 -->
