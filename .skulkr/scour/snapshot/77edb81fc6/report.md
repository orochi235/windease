# snapshot: saturation

Repeated blind reviews of the area `snapshot` (12 files, 876 lines) at the frozen commit
`77edb81fc6`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D63 has been found 6 times, so it goes to a spot fix first. The next defect should cost about $0.48. `skulkr scour report snapshot` rewrites this file from the ledger.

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
|   6 | codex  |        5 |   5 |       29 |  14 |   5 |       45.3 |   16.3 |    18.3% | $0.44 |    $0.08 |     2.5 |
|   7 | codex  |        6 |   4 |       33 |  16 |   7 |       48.7 |   15.7 |    19.1% | $0.58 |    $0.09 |     2.9 |
|   8 | codex  |        7 |   4 |       37 |  19 |   6 |       63.3 |   26.3 |    21.8% | $0.51 |    $0.09 |     2.7 |
|   9 | codex  |        7 |   1 |       38 |  15 |  11 |       47.1 |    9.1 |    14.6% | $0.55 |    $0.10 |     2.9 |
|  10 | codex  |        6 |   1 |       39 |  15 |  10 |       49.1 |   10.1 |    14.0% | $0.50 |    $0.11 |     3.0 |
|  11 | codex  |        7 |   7 |       46 |  22 |  10 |       68.0 |   22.0 |    20.2% | $0.47 |    $0.11 |     2.6 |
|  12 | codex  |        9 |   2 |       48 |  18 |  16 |       57.3 |    9.3 |    14.3% | $0.58 |    $0.11 |     3.5 |
|  13 | codex  |        5 |   1 |       49 |  19 |  12 |       62.9 |   13.9 |    15.2% | $0.54 |    $0.12 |     3.1 |
|  14 | codex  |        7 |   2 |       51 |  21 |  11 |       69.6 |   18.6 |    16.2% | $0.45 |    $0.13 |     2.6 |
|  15 | codex  |        6 |   1 |       52 |  21 |  12 |       69.2 |   17.2 |    15.4% | $0.44 |    $0.13 |     2.6 |
|  16 | codex  |        5 |   5 |       57 |  26 |  12 |       83.4 |   26.4 |    18.7% | $0.57 |    $0.13 |     2.8 |
|  17 | codex  |        3 |   0 |       57 |  24 |  13 |       77.9 |   20.9 |    16.8% | $0.39 |    $0.14 |     2.3 |
|  18 | codex  |        7 |   3 |       60 |  25 |  14 |       81.1 |   21.1 |    16.6% | $0.61 |    $0.14 |     3.8 |
|  19 | codex  |        6 |   1 |       61 |  24 |  15 |       79.2 |   18.2 |    15.3% | $0.51 |    $0.15 |     2.8 |
|  20 | codex  |        5 |   4 |       65 |  27 |  16 |       86.6 |   21.6 |    16.7% | $0.62 |    $0.15 |     4.2 |
|  21 | codex  |        6 |   2 |       67 |  27 |  16 |       88.7 |   21.7 |    16.1% | $0.55 |    $0.15 |     2.9 |
|  22 | codex  |        4 |   1 |       68 |  28 |  15 |       92.9 |   24.9 |    16.4% | $0.58 |    $0.16 |     2.4 |
|  23 | codex  |        5 |   1 |       69 |  28 |  16 |       92.4 |   23.4 |    15.9% | $0.69 |    $0.17 |     3.5 |
|  24 | claude |        2 |   1 |       70 |  29 |  16 |       95.2 |   25.2 |    16.4% | $2.85 |    $0.20 |     3.0 |
|  25 | codex  |        6 |   1 |       71 |  28 |  17 |       93.1 |   22.1 |    15.2% | $0.57 |    $0.21 |     2.6 |
|  26 | claude |        3 |   0 |       71 |  27 |  17 |       91.6 |   20.6 |    14.4% | $2.96 |    $0.25 |     2.9 |
|  27 | codex  |        3 |   0 |       71 |  27 |  17 |       91.6 |   20.6 |    14.2% | $0.70 |    $0.26 |     3.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         6 |       14 |       27.3 |   13.3 |    25.1% |       – |
| claude         | Chao2     |         2 |        3 |        3.1 |    0.1 |     4.0% |       – |
| all sources    | Chao2     |        30 |       72 |       27.0 |   18.2 |    12.7% |       – |
| codex × claude | Chapman   |         – |       71 |       71.0 |    0.0 |        – |       3 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                             | where                                                                        | first | codex | claude | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Indexed graft leaves a locked subtree attached after throwing                                                                                      | src/snapshot.ts:244 (graft)                                                  |     1 |     5 |      0 | high     |
| D2  | Indexed graft drops the saved grid cell while append preserves it                                                                                  | src/snapshot.ts:244 (graft)                                                  |     1 |     5 |      0 | medium   |
| D3  | Legacy split migration keeps pins in the old parent's index space                                                                                  | src/snapshot.ts:509 (migrateToV5)                                            |     – |     0 |      0 | medium   |
| D4  | A saved snapshot shares nested placement objects with the live store                                                                               | src/snapshot.ts:93 (serializeNode)                                           |     3 |     1 |      0 | medium   |
| D5  | Split snapshot migration loses the configured direction when no tree was saved                                                                     | src/snapshot.ts:472 (migrateToV5)                                            |     1 |     4 |      0 | medium   |
| D6  | Migrating v4 split trees drops the configured pane gap                                                                                             | src/snapshot.ts:407 (stripConfigFor)                                         |     1 |     4 |      0 | medium   |
| D7  | Legacy split conversion can hide broken parent-child links before snapshot validation runs                                                         | src/snapshot.ts:509 (migrateToV5)                                            |     1 |     5 |      0 | medium   |
| D8  | Hydration can reject an admitted extra root after it has already replaced the live tree                                                            | src/snapshot/deserialize.ts:71 (hydrate)                                     |     1 |     4 |      0 | medium   |
| D9  | Saving and then restoring a whole-store snapshot changes the order of the node array                                                               | src/snapshot/serialize.ts:69 (serialize)                                     |     1 |     1 |      0 | medium   |
| D10 | Snapshot validation accepts conflicting focus fields, so hydration focuses the wrong pane                                                          | src/snapshot/validate.ts:115 (validateSnapshot)                              |     1 |     4 |      0 | medium   |
| D11 | The SerializedStore API docs wrongly say that older snapshot versions throw                                                                        | src/snapshot/types.ts:38 (SerializedStore)                                   |     1 |     4 |      0 | low      |
| D12 | A snapshot taken during a destroy transition contains a dangling node ID                                                                           | src/snapshot/serialize.ts:70 (serialize)                                     |     1 |     5 |      0 | medium   |
| D13 | A registration listener can disable pinning partway through a graft, which then throws after the subtree is attached                               | src/snapshot/graft.ts:97 (graft)                                             |     1 |     1 |      0 | low      |
| D14 | Hydrate drops focus when the focused node ID is an empty string                                                                                    | src/snapshot/deserialize.ts:85 (hydrate)                                     |     2 |     2 |      0 | low      |
| D15 | Multi-focus validation misses a second focused node when an earlier focused ID is an empty string                                                  | src/snapshot/validate.ts:118 (validateSnapshot)                              |     2 |     2 |      0 | low      |
| D16 | Migrating a legacy split tree that omits a hidden pane loses that pane's nested layout                                                             | src/snapshot/migrate/v5.ts:122 (migrateToV5)                                 |     2 |     1 |      0 | medium   |
| D17 | After migration, a strict legacy split no longer enforces its pane limit and accepts a third pane                                                  | src/snapshot/migrate/v5.ts:126 (migrateToV5)                                 |     3 |     1 |      0 | medium   |
| D18 | After a nested split is migrated, an outer seam can resize a pane that is locked                                                                   | src/snapshot/migrate/v5.ts:153 (migrateToV5)                                 |     3 |     2 |      0 | medium   |
| D19 | A snapshot taken during a claiming transition can export a membership whose parent is missing                                                      | src/snapshot/serialize.ts:69 (serialize)                                     |     3 |     1 |      0 | medium   |
| D20 | Old vertical stacks migrate to tab stacks, so after hydration only one pane is shown                                                               | src/snapshot/migrate/v5.ts:104 (migrateToV5)                                 |     3 |     2 |      0 | high     |
| D21 | A synthetic group ID created by migration can collide with existing IDs and block grafting a legacy snapshot whose own IDs are all unique          | src/snapshot/migrate/v5.ts:128 (migrateToV5)                                 |     3 |     3 |      0 | medium   |
| D22 | In-place hydrate can keep an extra root that an unregister listener adds during the hydrate                                                        | src/snapshot/deserialize.ts:47 (hydrate)                                     |     3 |     4 |      0 | medium   |
| D23 | A pinned graft reorders the children of a parent whose arrangement is locked, without needing force                                                | src/snapshot/graft.ts:97 (graft)                                             |     4 |     1 |      0 | medium   |
| D24 | The serialized config and state objects are shared with the live store, so changing one changes the other                                          | src/snapshot/serialize.ts:24 (serializeNode)                                 |     4 |     2 |      0 | medium   |
| D25 | A standalone restore applies the legacy root placement locks that it promises to ignore                                                            | src/snapshot/parse.ts:36 (parseSnapshot)                                     |     4 |     1 |      0 | low      |
| D26 | A graft ignores destination locks that were set when the transaction began                                                                         | src/snapshot/graft.ts:93 (graft)                                             |     6 |     5 |      0 | medium   |
| D27 | After an indexed graft's root moves, the graft can reorder the children of a different parent                                                      | src/snapshot/graft.ts:103 (graft)                                            |     6 |     4 |      0 | medium   |
| D28 | Hydration can wipe the old store and then abort while it restores children, so the store is left erased                                            | src/snapshot/deserialize.ts:64 (hydrate)                                     |     6 |     2 |      0 | medium   |
| D29 | The v4 migration keeps the obsolete placement.locked key on panes that are explicitly unlocked                                                     | src/snapshot/migrate/v4.ts:11 (foldLegacyPlacementLock)                      |     6 |     1 |      0 | low      |
| D30 | Migrating a strict split can hide panes that the old layout displayed                                                                              | src/snapshot/migrate/v5.ts:44 (stripConfigFor)                               |     6 |     1 |      0 | medium   |
| D31 | A graft can throw partway through registering the snapshot when a listener removes a container, leaving the graft half-applied                     | src/snapshot/graft.ts:99 (graft)                                             |     7 |     2 |      0 | medium   |
| D32 | Migrating a nested split loses pane size limits at the outer seam                                                                                  | src/snapshot/migrate/v5.ts:198 (convert)                                     |     7 |     3 |      0 | medium   |
| D33 | Split migration drops the configured gutter travel limits                                                                                          | src/snapshot/migrate/v5.ts:44 (stripConfigFor)                               |     7 |     7 |      0 | medium   |
| D34 | In-place hydrate records the teardown of the old tree as separate history steps instead of one                                                     | src/snapshot/deserialize.ts:49 (hydrate)                                     |     7 |     3 |      0 | medium   |
| D35 | A graft checks node IDs before transaction listeners run, so it can fail after it has already added nodes                                          | src/snapshot/graft.ts:69 (graft)                                             |     8 |     2 |      0 | medium   |
| D36 | A saved pin can point past the end of the saved child order                                                                                        | src/snapshot/serialize.ts:42 (serializeNode)                                 |     8 |     2 |      0 | low      |
| D37 | Migrated split groups keep an inherited resize lock after the pane it came from is unlocked                                                        | src/snapshot/migrate/v5.ts:204 (migrateToV5)                                 |     8 |     1 |      0 | medium   |
| D38 | A migrated strict split accepts a single pane into an empty container                                                                              | src/snapshot/migrate/v5.ts:53 (stripConfigFor)                               |     8 |     1 |      0 | low      |
| D39 | An indexed graft throws partway through when a registration listener removes the node being grafted, leaving the graft half-applied                | src/snapshot/graft.ts:103 (graft)                                            |     9 |     1 |      0 | medium   |
| D40 | Split migration leaves nested seams unlocked when the legacy layout's arrangement was locked                                                       | src/snapshot/migrate/v5.ts:199 (migrateToV5)                                 |    10 |     1 |      0 | medium   |
| D41 | A registration listener can cause a duplicate-ID throw partway through graft or hydrate, leaving it half-applied                                   | src/snapshot/graft.ts:109 (visit)                                            |    11 |     5 |      0 | medium   |
| D42 | In-place hydrate restores focus onto a replacement node that rejected the saved node                                                               | src/snapshot/deserialize.ts:84 (hydrate)                                     |    11 |     5 |      0 | medium   |
| D43 | Migrated nested split groups bypass the saved split's drop and drag-out locks                                                                      | src/snapshot/migrate/v5.ts:246 (convert)                                     |    11 |     5 |      0 | medium   |
| D44 | A container removed and reinstalled during registration still has the rejected container's children loaded                                         | src/snapshot/build-node.ts:64 (isLiveSnapshotContainer)                      |    11 |     3 |      0 | medium   |
| D45 | Migrated split groups leave out their own gutter when computing the pane's size limits                                                             | src/snapshot/migrate/v5.ts:111 (splitGroupHints)                             |    11 |     5 |      0 | medium   |
| D46 | A mounted pane can inflate a migrated strict split's capacity, so it accepts extra panes                                                           | src/snapshot/migrate/v5.ts:176 (flatten)                                     |    11 |     2 |      0 | low      |
| D47 | A deep tree serializes without error but overflows the stack when it is validated or loaded                                                        | src/snapshot/validate.ts:98 (walk)                                           |    11 |     1 |      0 | low      |
| D48 | Split migration can turn pinning back on for panes inside a converted branch                                                                       | src/snapshot/migrate/v5.ts:254 (migrateToV5)                                 |    12 |     2 |      0 | low      |
| D49 | Loading later snapshot children during hydrate can overwrite the tab that a registration observer selected                                         | src/snapshot/deserialize.ts:54 (hydrate)                                     |    12 |     1 |      0 | medium   |
| D50 | Parsing a legacy snapshot keeps links to destroyed nodes that the old serializer left out, so the restored tree references nodes that do not exist | src/snapshot/parse.ts:23 (parseSnapshot)                                     |    13 |     1 |      0 | low      |
| D51 | Validation rejects legacy snapshots for dangling links that the old serializer itself wrote                                                        | src/snapshot/validate.ts:56 (validateSnapshot)                               |    14 |     1 |      0 | medium   |
| D52 | Validating a container with many children rescans the same child order over and over, so the cost grows quadratically                              | src/snapshot/validate.ts:42 (validateSnapshot)                               |    14 |     1 |      0 | low      |
| D53 | Snapshot metadata values that are not JSON-safe change type when the snapshot is saved as documented JSON and read back                            | src/snapshot/serialize.ts:49 (serializeNode)                                 |    15 |     1 |      0 | low      |
| D54 | Hydrating a container with very many children can exceed the JavaScript argument limit                                                             | src/snapshot/build-node.ts:79 (registerSnapshotTree)                         |    16 |     2 |      0 | low      |
| D55 | In-place hydration can overflow the stack while clearing an existing tree that a fresh hydration would accept                                      | src/snapshot/deserialize.ts:52 (hydrate)                                     |    16 |     3 |      0 | low      |
| D56 | Legacy cleanup drops omitted destroyed nodes but leaves their descendants orphaned                                                                 | src/snapshot/parse.ts:30 (parseSnapshot)                                     |    16 |     4 |      0 | medium   |
| D57 | Grafting selects an arriving tab before that tab's subtree is registered                                                                           | src/snapshot/build-node.ts:78 (registerSnapshotTree)                         |    16 |     2 |      0 | medium   |
| D58 | Migrated split groups keep stale pane limits after the child hints change                                                                          | src/snapshot/migrate/v5.ts:239 (migrateToV5)                                 |    16 |     6 |      2 | medium   |
| D59 | Snapshots that released v5 serializers wrote can fail the new v5 link checks and be rejected                                                       | src/snapshot/parse.ts:28 (parseSnapshot)                                     |    18 |     2 |      0 | medium   |
| D60 | Split migration moves pinned panes that the saved tree left out away from the slots they held                                                      | src/snapshot/migrate/v5.ts:264 (migrateToV5)                                 |    18 |     1 |      0 | medium   |
| D61 | Split migration loses the priority of the first pane's explicit size                                                                               | src/snapshot/migrate/v5.ts:224 (migrateToV5, convert)                        |    18 |     1 |      0 | medium   |
| D62 | Unlocking a migrated split does not unlock the nested seam groups that migration generated, because they keep a copied lock                        | src/snapshot/migrate/v5.ts:240 (migrateToV5)                                 |    19 |     2 |      0 | medium   |
| D63 | Legacy split migration reverses the order of pinned hidden siblings when their pinned slots converge                                               | src/snapshot/migrate/v5.ts:303 (migrateToV5)                                 |    20 |     6 |      0 | medium   |
| D64 | A v5 snapshot resaved through 1.0 can turn a legacy vertical stack into tabs on parse                                                              | src/snapshot/parse.ts:87 (parseSnapshot)                                     |    20 |     1 |      0 | medium   |
| D65 | Migrated split panes can leave a blank region when the flexible pane reaches its size cap                                                          | src/snapshot/migrate/v5.ts:224 (migrateToV5)                                 |    20 |     2 |      0 | medium   |
| D66 | Legacy split migration loses explicit size precedence before the first drag                                                                        | src/snapshot/migrate/v5.ts:205 (migrateToV5)                                 |    20 |     1 |      1 | medium   |
| D67 | Hydration drops focus from a round-tripped pane that was moved under a hidden container                                                            | src/snapshot/deserialize.ts:60 (hydrate)                                     |    21 |     4 |      0 | medium   |
| D68 | Legacy split migration's capacity cap can permanently hide panes that the snapshot retained                                                        | src/snapshot/migrate/v5.ts:201 (migrateToV5)                                 |    21 |     1 |      0 | medium   |
| D69 | Migrating a legacy split drops its container drop policy                                                                                           | src/snapshot/migrate/v5.ts:205 (migrateToV5)                                 |    22 |     1 |      0 | medium   |
| D70 | A hidden first pane makes split migration erase the visible pane's fixed size                                                                      | src/snapshot/migrate/v5.ts:151 (preserveFirstExplicitSize)                   |    23 |     1 |      0 | medium   |
| D71 | An in-place deserialize (every undo) hands focus on from panes it is about to restore, so it reports and announces them as closed                  | src/snapshot/deserialize.ts:49 (hydrate, the unregisterNode loop in restore) |    24 |     1 |      2 | medium   |
| D72 | Migrated splits use preferred sizes in place of the documented equal division                                                                      | src/snapshot/migrate/v5.ts:46 (stripConfigFor)                               |    25 |     1 |      0 | medium   |
