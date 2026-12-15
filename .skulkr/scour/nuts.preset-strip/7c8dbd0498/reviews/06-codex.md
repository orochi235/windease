## Two numeric pins requesting the same slot silently acquire different slots
- where: src/nuts/preset.ts:265 (presetToStore)
- scenario: A root strip with children A and B both declaring placement.pinned: 0 passes the range checks. A holds slot 0 when B is processed, so the store routes B to slot 1 and the loader silently pins it there. A declaration of two exclusive saved slots at index 0 should be rejected before mutating the supplied store.
- evidence: read
- severity: medium
- fix: src/nuts/preset.test.ts
- size: function
- cause: explicit pin validation checks bounds without checking sibling slot conflicts
- confidence: sure

## A partial child lock override drops a template's boolean locks
- where: src/nuts/preset.ts:62 (withTemplate)
- scenario: Give a strip item template lock: true and one data child lock: { resize: false } so that child can be resized. The child loses its inherited move, destroy, and arrange locks as well, since the merge only combines two object locks. The documented key-by-key override should preserve the other supported locks.
- evidence: read
- severity: medium
- fix: src/nuts/preset.test.ts
- size: function
- cause: boolean locks are replaced before their supported axes can be resolved
- confidence: sure

## The preset properties omit floating and minimized placement
- where: src/nuts/preset.ts:354 (presetProperties)
- scenario: The shipped Photoshop overlap preset marks panes with placement.floating and the Windows 3.1 preset declares a minimized pane. Their Properties tab lists strategies and some placement mechanics, but it never shows that the presets exercise per-pane floating or minimization because neither key is in the placement list.
- evidence: read
- severity: low
- fix: src/nuts/preset.test.ts
- size: line
- cause: incomplete placement property list
- confidence: sure

## Registration listeners can interrupt loading and leave a partial preset in the supplied store
- where: src/nuts/preset.ts:298 (presetToStore)
- scenario: Load a strip root containing a nested group and its pane into a store whose synchronous node.registered listener unregisters that group when it is announced. The registration callback can remove the group before its pane is registered. Registering the pane then throws NodeNotFoundError and leaves the newly registered root behind. The store's split and stack operations reject this same structural interference while their wrappers are being populated.
- evidence: read
- severity: medium
- fix: src/store/store.ts, src/nuts/preset.test.ts
- size: design
- cause: preflight assumptions are unprotected across synchronous registration callbacks
- confidence: sure

The listed path `src/nuts/strip-scenarios.ts` is absent from frozen commit `061ccebb2d82e574e711767a220c25326c2011ed`. The commit has a `src/nuts/strip-scenarios/` directory. The review scope named the single file, so the directory contributes no findings or files read.

## Files read

src/nuts/preset.ts

<!-- done: 4 findings, files read: 1 -->
