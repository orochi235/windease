# snapshot: saturation

Repeated blind reviews of the area `snapshot` (11 files, 876 lines) at the frozen commit
`77edb81fc6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.32, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.22. `skulkr scour report snapshot` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       11 |   6 |       11 |  11 |   0 |          – |      – |        – | $0.39 |    $0.04 |     2.3 |
|   2 | codex  |       12 |   3 |       14 |   5 |   9 |       14.7 |    0.7 |     4.7% | $0.33 |    $0.05 |     1.9 |
|   3 | codex  |       13 |   6 |       21 |  12 |   3 |       37.0 |   16.0 |    26.7% | $0.44 |    $0.06 |     2.6 |
|   4 | codex  |       12 |   3 |       24 |  13 |   2 |       55.7 |   31.7 |    24.6% | $0.36 |    $0.06 |     2.1 |
|   5 | codex  |       14 |   0 |       24 |   9 |   5 |       30.5 |    6.5 |    11.4% | $0.36 |    $0.08 |     2.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |         8 |       25 |        5.0 |    4.7 |     8.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                    | where                                           | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------|------:|------:|----------|
| D1  | Indexed graft leaves a locked subtree attached after throwing                                                                             | src/snapshot.ts:244 (graft)                     |     1 |     5 | high     |
| D2  | Indexed graft drops the saved grid cell while append preserves it                                                                         | src/snapshot.ts:244 (graft)                     |     1 |     5 | medium   |
| D3  | Legacy split migration keeps pins in the old parent's index space                                                                         | src/snapshot.ts:509 (migrateToV5)               |     – |     0 | medium   |
| D4  | A saved snapshot shares nested placement objects with the live store                                                                      | src/snapshot.ts:93 (serializeNode)              |     3 |     1 | medium   |
| D5  | Split snapshot migration loses the configured direction when no tree was saved                                                            | src/snapshot.ts:472 (migrateToV5)               |     1 |     4 | medium   |
| D6  | Migrating v4 split trees drops the configured pane gap                                                                                    | src/snapshot.ts:407 (stripConfigFor)            |     1 |     4 | medium   |
| D7  | Legacy split conversion can hide broken parent-child links before snapshot validation runs                                                | src/snapshot.ts:509 (migrateToV5)               |     1 |     5 | medium   |
| D8  | Hydration can reject an admitted extra root after it has already replaced the live tree                                                   | src/snapshot/deserialize.ts:71 (hydrate)        |     1 |     4 | medium   |
| D9  | Saving and then restoring a whole-store snapshot changes the order of the node array                                                      | src/snapshot/serialize.ts:69 (serialize)        |     1 |     1 | medium   |
| D10 | Snapshot validation accepts conflicting focus fields, so hydration focuses the wrong pane                                                 | src/snapshot/validate.ts:115 (validateSnapshot) |     1 |     4 | medium   |
| D11 | The SerializedStore API docs wrongly say that older snapshot versions throw                                                               | src/snapshot/types.ts:38 (SerializedStore)      |     1 |     4 | low      |
| D12 | A snapshot taken during a destroy transition contains a dangling node ID                                                                  | src/snapshot/serialize.ts:70 (serialize)        |     1 |     5 | medium   |
| D13 | A registration listener can disable pinning partway through a graft, which then throws after the subtree is attached                      | src/snapshot/graft.ts:97 (graft)                |     1 |     1 | low      |
| D14 | Hydrate drops focus when the focused node ID is an empty string                                                                           | src/snapshot/deserialize.ts:85 (hydrate)        |     2 |     2 | low      |
| D15 | Multi-focus validation misses a second focused node when an earlier focused ID is an empty string                                         | src/snapshot/validate.ts:118 (validateSnapshot) |     2 |     2 | low      |
| D16 | Migrating a legacy split tree that omits a hidden pane loses that pane's nested layout                                                    | src/snapshot/migrate/v5.ts:122 (migrateToV5)    |     2 |     1 | medium   |
| D17 | After migration, a strict legacy split no longer enforces its pane limit and accepts a third pane                                         | src/snapshot/migrate/v5.ts:126 (migrateToV5)    |     3 |     1 | medium   |
| D18 | After a nested split is migrated, an outer seam can resize a pane that is locked                                                          | src/snapshot/migrate/v5.ts:153 (migrateToV5)    |     3 |     2 | medium   |
| D19 | A snapshot taken during a claiming transition can export a membership whose parent is missing                                             | src/snapshot/serialize.ts:69 (serialize)        |     3 |     1 | medium   |
| D20 | Old vertical stacks migrate to tab stacks, so after hydration only one pane is shown                                                      | src/snapshot/migrate/v5.ts:104 (migrateToV5)    |     3 |     2 | high     |
| D21 | A synthetic group ID created by migration can collide with existing IDs and block grafting a legacy snapshot whose own IDs are all unique | src/snapshot/migrate/v5.ts:128 (migrateToV5)    |     3 |     3 | medium   |
| D22 | In-place hydrate can keep an extra root that an unregister listener adds during the hydrate                                               | src/snapshot/deserialize.ts:47 (hydrate)        |     3 |     1 | medium   |
| D23 | A pinned graft reorders the children of a parent whose arrangement is locked, without needing force                                       | src/snapshot/graft.ts:97 (graft)                |     4 |     1 | medium   |
| D24 | The serialized config and state objects are shared with the live store, so changing one changes the other                                 | src/snapshot/serialize.ts:24 (serializeNode)    |     4 |     2 | medium   |
| D25 | A standalone restore applies the legacy root placement locks that it promises to ignore                                                   | src/snapshot/parse.ts:36 (parseSnapshot)        |     4 |     1 | low      |
