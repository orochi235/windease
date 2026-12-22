## A migrated split can leave most of its row empty when one pane has an explicit size
- where: src/snapshot/migrate/v5.ts:170 (restoreSplitSizing)
- scenario: Save a horizontal v4 split with a 4 px gutter, a first pane fixed at 120 px, and an unfixed second pane with preferred width 200 px. In a 600 px viewport the old split gives the second pane the remaining 476 px. Migration skips writing shares because the first pane has a pixel size. Strip then treats the second pane's preferred width as another pixel request and leaves 276 px empty.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a fixed pane suppresses remainder shares for its siblings
- confidence: sure

## Grafting a mounted tab drops deferred selection under show: 'dropped'
- where: src/snapshot/graft.ts:106 (graft)
- scenario: Use the stack host filter from src/store.policies.test.ts that includes only children whose lifecycle is visible. With an existing active tab, graft a scoped snapshot saved before the incoming tab's first show, then call showNode on the incoming tab. Ordinary registration defers activation until this show. Graft tries activation once while the filter excludes the mounted tab and leaves the old tab active after showNode.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: function
- cause: graft omits the deferred arrival callback
- confidence: sure

## Legacy stack migration shrinks the flexible pane beside a pixel-sized pane
- where: src/snapshot/migrate/v5.ts:199 (migrateToV5)
- scenario: Save a v4 vertical stack with a 100 px fixed-height pane and a second pane with preferred height 150 px. For a 500 px container with no gap or padding, the old stack's explicit-size path gives the second pane 400 px. Migration copies the config and placements to strip, where the second pane's preferred height instead acts as a 150 px request and leaves 250 px unused even with fill enabled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: strategy rename omits the old stack's remainder-sizing rule
- confidence: sure

## Files read

src/snapshot/build-node.ts
src/snapshot/deserialize.ts
src/snapshot/graft.ts
src/snapshot/index.ts
src/snapshot/migrate/renames.ts
src/snapshot/migrate/v4.ts
src/snapshot/migrate/v5.ts
src/snapshot/migrate/v6.ts
src/snapshot/parse.ts
src/snapshot/serialize.ts
src/snapshot/types.ts
src/snapshot/validate.ts

<!-- done: 3 findings, files read: 12 -->
