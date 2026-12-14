## A saved state cannot initialize a container with an arrangement lock
- where: src/nuts/preset.ts:218 (presetToStore)
- scenario: A preset declares a container with a saved strategy state and `lock: { arrange: true }` → registration succeeds, then the guarded state setter throws and leaves the node mounted in a supplied store. Loading should establish both the saved state and the lock, as snapshot restoration does.
- evidence: read
- severity: medium
- size: line
- cause: initialization uses the lock-guarded state setter after installing locks
- confidence: sure

## A hide lock prevents a preset from loading a pane already hidden
- where: src/nuts/preset.ts:220 (presetToStore)
- scenario: A tool pane declares `hidden: true` and `lock: { hide: true }` → loading shows it and then throws from `hideNode`, leaving it visible in a supplied store. The preset should load it hidden and retain the lock for later operations.
- evidence: read
- severity: medium
- size: line
- cause: initial visibility uses the lock-guarded hide operation
- confidence: sure

## A duplicate ID leaves part of a rejected preset in the destination store
- where: src/nuts/preset.ts:194 (presetToStore)
- scenario: Load a preset whose second pane repeats the first pane's ID, or whose final pane's ID already belongs to a node in the supplied store → earlier nodes remain registered when loading throws, and retrying with the corrected preset collides with its leftover root. Validate the full set of IDs against the preset and destination before writing.
- evidence: read
- severity: medium
- size: function
- cause: duplicate checks interleaved with registration
- confidence: sure

## Pinning-disabled preset containers still load with pinned children
- where: src/nuts/preset.ts:212 (presetToStore)
- scenario: Reuse the Acme fixture with its root set to `allowsPinning: false` → its `main.c` still reports a pin at 4 and reorder routes other children around that slot. The container policy should prevent a child from holding a pin. Loading writes pin metadata directly through `createNode` and `registerNode`, bypassing the policy checked by `setPinned`.
- evidence: read
- severity: medium
- size: function
- cause: initial pin metadata bypasses the container pin policy
- confidence: sure

## A declared pin can start at a different slot from the child it holds
- where: src/nuts/preset.ts:212 (presetToStore)
- scenario: The template test in `src/nuts/preset.test.ts` builds the order `fixed, a, b` while declaring `b` pinned at 0. Loading that preset registers `b` last while `getPinnedIndex(b)` returns 0. The pin and initial child order should agree before the first reorder.
- evidence: read
- severity: medium
- size: function
- cause: raw pin metadata is installed while child order is built by appending
- confidence: sure

## Reusing a container ID in its own data children makes the preset builder recurse indefinitely
- where: src/nuts/preset.ts:140 (presetTree)
- scenario: A preset template for container `dock` supplies `strategy: 'strip'`, and a content record mistakenly adds `{ id: 'dock' }` to `data.children.dock`. The record is valid JSON. Every nested `dock` is a container through the template, so it appends the same data child until the stack overflows. Loading should surface the duplicate ID without re-expanding it.
- evidence: read
- severity: medium
- size: function
- cause: data expansion revisits an ID before duplicate detection runs
- confidence: sure

## A mechanics child under a pane can leave a partially loaded store
- where: src/nuts/preset.ts:159 (presetTree)
- scenario: Remove the strategy from an existing group but leave its nested panes in `mechanics.children`. The merged tree accepts the branch and `presetToStore` registers the root and group before the store rejects the first nested pane with `parent-not-container`. The equivalent `data.children` error is caught before registration. Validate both sources of children while building the tree.
- evidence: read
- severity: medium
- size: function
- cause: container check covers appended children only
- confidence: sure

## A child's partial lock record discards the template's other lock axes
- where: src/nuts/preset.ts:46 (withTemplate)
- scenario: Set `item.lock: { move: true, resize: true }` on a strip and add a data child with `lock: { resize: false }` so it can resize. The merge drops `move: true` as well, allowing that pane to be dragged. The documented per-key override should preserve the template's move lock.
- evidence: read
- severity: medium
- size: line
- cause: lock objects are replaced wholesale during template merge
- confidence: sure

## Styling drops a pane class when the pane ID is __proto__
- where: src/nuts/preset.ts:106 (styled)
- scenario: A preset uses a filename as a pane ID, as the Acme preset does, and supplies `{ ['__proto__']: 'special' }` to `styled` without an existing data entry for that pane. Assignment invokes the inherited prototype setter, so the class is absent from the merged tree. The ID should create an own data entry like any other filename.
- evidence: read
- severity: low
- size: line
- cause: inherited prototype setter on the node record
- confidence: sure

## Preset properties omit the features exercised by the Emacs and Firefox fixtures
- where: src/nuts/preset.ts:260 (presetProperties)
- scenario: Open the properties of `emacs-balanced-past-min` or `firefox-100-tabs` in the preset picker → the generated rows list minimum sizes and config but omit every proportional share in Emacs and every sticky tab in Firefox. The generated feature summary should list those placement settings, which drive the fixtures' tested behavior.
- evidence: read
- severity: low
- size: line
- cause: placement summary uses a fixed list missing share and sticky
- confidence: sure

## Ordinary Firefox tabs can be reordered ahead of the pinned tabs
- where: src/nuts/strip-scenarios.ts:59 (firefoxPinned)
- scenario: In the reorderable Firefox 100-tab story, move an ordinary tab to insertion index 0. The three pinned-looking tabs only have scroll stickiness, so the ordinary tab can occupy slot 0 and appear before them at scroll offset 0. The pinned prefix should hold its slots when ordinary tabs move.
- evidence: read
- severity: medium
- size: line
- cause: fixture declares sticky positioning without held child-order slots
- confidence: sure

## The tmux status line keeps showing the zoom marker after unzooming
- where: src/nuts/strip-scenarios.ts:178 (TMUX_ZOOMED_CSS)
- scenario: Open the tmux zoomed story and choose “(none)” in the Zoomed selector. The three panes return, but the status still reads `[0] 0:dev*Z`. Its Z should follow the live zoom state, as the preset description promises.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticStrip.stories.tsx
- size: function
- cause: zoom indicator is hard-coded in CSS
- confidence: sure

## The property summary counts explicitly unlocked panes as locked
- where: src/nuts/preset.ts:315 (presetProperties)
- scenario: Give a pane the lock override `{ resize: false }` → the preset summary counts it as a locked node even though `createNode` resolves that record to no locked axes and the store lets the pane resize. An all-false lock record should produce the same summary as `lock: false`.
- evidence: read
- severity: low
- size: line
- cause: summary tests for a lock record instead of effective locked axes
- confidence: sure

## Files read

src/nuts/preset.ts
src/nuts/strip-scenarios.ts

<!-- done: 13 findings, files read: 2 -->
