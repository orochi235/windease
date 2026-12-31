# snapshot: saturation

Repeated blind reviews of the area `snapshot` (12 files, 876 lines) at the frozen commit
`77edb81fc6`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.42, or 40 occasions have run.
Stopped: D97 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.33. `skulkr ledger report snapshot` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       11 |   6 |       11 |  11 |   0 |          – |      – |        – | $0.39 |    $0.04 |     2.3 |
|   2 | codex  |       12 |   3 |       14 |   5 |   9 |       14.7 |    0.7 |     4.7% | $0.33 |    $0.05 |     1.9 |
|   3 | codex  |       13 |   6 |       20 |  11 |   3 |       33.4 |   13.4 |    24.7% | $0.44 |    $0.06 |     2.6 |
|   4 | codex  |       12 |   3 |       23 |  12 |   2 |       50.0 |   27.0 |    23.0% | $0.36 |    $0.07 |     2.1 |
|   5 | codex  |       14 |   0 |       23 |   8 |   5 |       28.1 |    5.1 |    10.0% | $0.36 |    $0.08 |     2.1 |
|   6 | codex  |        5 |   5 |       28 |  13 |   5 |       42.1 |   14.1 |    17.1% | $0.44 |    $0.08 |     2.5 |
|   7 | codex  |        6 |   4 |       31 |  14 |   7 |       43.0 |   12.0 |    16.9% | $0.58 |    $0.09 |     2.9 |
|   8 | codex  |        7 |   4 |       35 |  17 |   6 |       56.1 |   21.1 |    19.8% | $0.51 |    $0.10 |     2.7 |
|   9 | codex  |        7 |   1 |       36 |  14 |  10 |       44.7 |    8.7 |    14.1% | $0.55 |    $0.11 |     2.9 |
|  10 | codex  |        6 |   1 |       37 |  14 |   9 |       46.8 |    9.8 |    13.6% | $0.50 |    $0.12 |     3.0 |
|  11 | codex  |        7 |   7 |       44 |  21 |   9 |       66.3 |   22.3 |    19.9% | $0.47 |    $0.11 |     2.6 |
|  12 | codex  |        9 |   2 |       46 |  17 |  15 |       54.8 |    8.8 |    14.0% | $0.58 |    $0.12 |     3.5 |
|  13 | codex  |        5 |   1 |       47 |  18 |  11 |       60.6 |   13.6 |    14.9% | $0.54 |    $0.13 |     3.1 |
|  14 | codex  |        7 |   2 |       49 |  20 |  10 |       67.6 |   18.6 |    15.9% | $0.45 |    $0.13 |     2.6 |
|  15 | codex  |        6 |   1 |       50 |  20 |  11 |       67.0 |   17.0 |    15.1% | $0.44 |    $0.14 |     2.6 |
|  16 | codex  |        5 |   5 |       55 |  25 |  11 |       81.6 |   26.6 |    18.4% | $0.57 |    $0.14 |     2.8 |
|  17 | codex  |        3 |   0 |       55 |  23 |  13 |       74.1 |   19.1 |    16.5% | $0.39 |    $0.14 |     2.3 |
|  18 | codex  |        7 |   3 |       58 |  24 |  14 |       77.4 |   19.4 |    16.5% | $0.61 |    $0.15 |     3.8 |
|  19 | codex  |        6 |   1 |       58 |  22 |  15 |       73.3 |   15.3 |    14.6% | $0.51 |    $0.16 |     2.8 |
|  20 | codex  |        5 |   4 |       61 |  25 |  15 |       80.8 |   19.8 |    16.4% | $0.62 |    $0.16 |     4.2 |
|  21 | codex  |        6 |   2 |       63 |  26 |  15 |       84.5 |   21.5 |    16.7% | $0.55 |    $0.16 |     2.9 |
|  22 | codex  |        4 |   1 |       64 |  27 |  14 |       88.9 |   24.9 |    17.2% | $0.58 |    $0.17 |     2.4 |
|  23 | codex  |        5 |   1 |       65 |  27 |  15 |       88.2 |   23.2 |    16.7% | $0.69 |    $0.18 |     3.5 |
|  24 | claude |        2 |   1 |       66 |  28 |  15 |       91.0 |   25.0 |    17.1% | $2.85 |    $0.22 |     3.0 |
|  25 | codex  |        6 |   1 |       67 |  28 |  15 |       92.1 |   25.1 |    16.6% | $0.57 |    $0.22 |     2.6 |
|  26 | claude |        3 |   0 |       67 |  27 |  15 |       90.4 |   23.4 |    15.8% | $2.96 |    $0.27 |     2.9 |
|  27 | codex  |        3 |   0 |       67 |  27 |  15 |       90.4 |   23.4 |    15.6% | $0.70 |    $0.28 |     3.5 |
|  28 | codex  |        3 |   3 |       70 |  30 |  15 |       98.9 |   28.9 |    17.1% | $0.39 |    $0.27 |     2.6 |
|  29 | codex  |        4 |   3 |       71 |  30 |  16 |       98.2 |   27.2 |    16.9% | $0.47 |    $0.27 |     2.3 |
|  30 | codex  |        3 |   1 |       71 |  29 |  16 |       96.4 |   25.4 |    16.1% | $0.49 |    $0.28 |     2.6 |
|  31 | codex  |        4 |   2 |       72 |  30 |  16 |       99.2 |   27.2 |    16.6% | $0.44 |    $0.28 |     2.0 |
|  32 | codex  |        2 |   1 |       73 |  31 |  16 |      102.1 |   29.1 |    17.1% | $0.52 |    $0.29 |     2.6 |
|  33 | codex  |        2 |   2 |       75 |  33 |  16 |      108.0 |   33.0 |    18.1% | $0.65 |    $0.29 |     3.5 |
|  34 | codex  |        3 |   1 |       76 |  34 |  16 |      111.1 |   35.1 |    18.6% | $0.43 |    $0.29 |     2.2 |
|  35 | codex  |        4 |   2 |       77 |  35 |  16 |      114.2 |   37.2 |    19.0% | $0.58 |    $0.29 |     3.4 |
|  36 | codex  |        3 |   1 |       77 |  35 |  16 |      114.2 |   37.2 |    19.1% | $0.50 |    $0.30 |     2.9 |
|  37 | codex  |        4 |   1 |       78 |  36 |  16 |      117.4 |   39.4 |    19.5% | $0.49 |    $0.30 |     2.7 |
|  38 | codex  |        4 |   2 |       80 |  38 |  16 |      123.9 |   43.9 |    20.4% | $0.58 |    $0.30 |     3.3 |
|  39 | codex  |        4 |   3 |       83 |  41 |  16 |      134.2 |   51.2 |    21.7% | $0.52 |    $0.30 |     2.9 |
|  40 | codex  |        3 |   1 |       84 |  42 |  16 |      137.7 |   53.7 |    22.1% | $0.57 |    $0.30 |     3.3 |
|  41 | codex  |        3 |   0 |       84 |  41 |  17 |      132.2 |   48.2 |    21.5% | $0.59 |    $0.31 |     3.2 |
|  42 | codex  |        4 |   1 |       85 |  40 |  19 |      126.1 |   41.1 |    20.6% | $0.57 |    $0.31 |     3.3 |
|  43 | codex  |        4 |   3 |       88 |  43 |  19 |      135.5 |   47.5 |    21.8% | $0.52 |    $0.30 |     2.6 |
|  44 | codex  |        5 |   1 |       89 |  43 |  20 |      134.2 |   45.2 |    21.6% | $0.57 |    $0.31 |     2.7 |
|  45 | codex  |        5 |   2 |       91 |  45 |  19 |      143.1 |   52.1 |    22.3% | $0.54 |    $0.31 |     2.7 |
|  46 | codex  |        3 |   1 |       92 |  45 |  20 |      141.5 |   49.5 |    22.0% | $0.53 |    $0.31 |     2.5 |
|  47 | codex  |        4 |   1 |       93 |  45 |  21 |      140.2 |   47.2 |    21.6% | $0.49 |    $0.31 |     2.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |        8 |       13.0 |    5.0 |    29.8% |       – |
| all sources    | Chao2     |        50 |       94 |       47.0 |   43.1 |    19.7% |       – |
| codex × claude | Chapman   |         – |       93 |       93.0 |    0.0 |        – |       3 |

## Defects

Each source's column counts the occasions that found the defect.

| id   | defect                                                                                                                                             | where                                                                        | first | codex | claude | severity |
|------|----------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1   | Indexed graft leaves a locked subtree attached after throwing                                                                                      | src/snapshot.ts:244 (graft)                                                  |     1 |     5 |      0 | high     |
| D2   | Indexed graft drops the saved grid cell while append preserves it                                                                                  | src/snapshot.ts:244 (graft)                                                  |     1 |     5 |      0 | medium   |
| D3   | Legacy split migration keeps pins in the old parent's index space                                                                                  | src/snapshot.ts:509 (migrateToV5)                                            |     – |     0 |      0 | medium   |
| D4   | A saved snapshot shares nested placement objects with the live store                                                                               | src/snapshot.ts:93 (serializeNode)                                           |     3 |     1 |      0 | medium   |
| D5   | Split snapshot migration loses the configured direction when no tree was saved                                                                     | src/snapshot.ts:472 (migrateToV5)                                            |     1 |     4 |      0 | medium   |
| D6   | Migrating v4 split trees drops the configured pane gap                                                                                             | src/snapshot.ts:407 (stripConfigFor)                                         |     1 |     4 |      0 | medium   |
| D7   | Legacy split conversion can hide broken parent-child links before snapshot validation runs                                                         | src/snapshot.ts:509 (migrateToV5)                                            |     1 |     5 |      0 | medium   |
| D8   | Hydration can reject an admitted extra root after it has already replaced the live tree                                                            | src/snapshot/deserialize.ts:71 (hydrate)                                     |     1 |     4 |      0 | medium   |
| D9   | Saving and then restoring a whole-store snapshot changes the order of the node array                                                               | src/snapshot/serialize.ts:69 (serialize)                                     |     1 |     1 |      0 | medium   |
| D10  | Snapshot validation accepts conflicting focus fields, so hydration focuses the wrong pane                                                          | src/snapshot/validate.ts:115 (validateSnapshot)                              |     1 |     4 |      0 | medium   |
| D11  | The SerializedStore API docs wrongly say that older snapshot versions throw                                                                        | src/snapshot/types.ts:38 (SerializedStore)                                   |     1 |     4 |      0 | low      |
| D12  | A snapshot taken during a destroy transition contains a dangling node ID                                                                           | src/snapshot/serialize.ts:70 (serialize)                                     |     1 |     5 |      0 | medium   |
| D13  | A registration listener can disable pinning partway through a graft, which then throws after the subtree is attached                               | src/snapshot/graft.ts:97 (graft)                                             |     1 |     1 |      0 | low      |
| D14  | Hydrate drops focus when the focused node ID is an empty string                                                                                    | src/snapshot/deserialize.ts:85 (hydrate)                                     |     2 |     2 |      0 | low      |
| D15  | Multi-focus validation misses a second focused node when an earlier focused ID is an empty string                                                  | src/snapshot/validate.ts:118 (validateSnapshot)                              |     2 |     2 |      0 | low      |
| D16  | Migrating a legacy split tree that omits a hidden pane loses that pane's nested layout                                                             | src/snapshot/migrate/v5.ts:122 (migrateToV5)                                 |     2 |     1 |      0 | medium   |
| D17  | After migration, a strict legacy split no longer enforces its pane limit and accepts a third pane                                                  | src/snapshot/migrate/v5.ts:126 (migrateToV5)                                 |     3 |     1 |      0 | medium   |
| D18  | After a nested split is migrated, an outer seam can resize a pane that is locked                                                                   | src/snapshot/migrate/v5.ts:153 (migrateToV5)                                 |     3 |     2 |      0 | medium   |
| D19  | A snapshot taken during a claiming transition can export a membership whose parent is missing                                                      | src/snapshot/serialize.ts:69 (serialize)                                     |     3 |     1 |      0 | medium   |
| D20  | Old vertical stacks migrate to tab stacks, so after hydration only one pane is shown                                                               | src/snapshot/migrate/v5.ts:104 (migrateToV5)                                 |     3 |     2 |      0 | high     |
| D21  | A synthetic group ID created by migration can collide with existing IDs and block grafting a legacy snapshot whose own IDs are all unique          | src/snapshot/migrate/v5.ts:128 (migrateToV5)                                 |     3 |     3 |      0 | medium   |
| D22  | In-place hydrate can keep an extra root that an unregister listener adds during the hydrate                                                        | src/snapshot/deserialize.ts:47 (hydrate)                                     |     3 |    14 |      0 | medium   |
| D23  | A pinned graft reorders the children of a parent whose arrangement is locked, without needing force                                                | src/snapshot/graft.ts:97 (graft)                                             |     4 |     1 |      0 | medium   |
| D24  | The serialized config and state objects are shared with the live store, so changing one changes the other                                          | src/snapshot/serialize.ts:24 (serializeNode)                                 |     4 |     2 |      0 | medium   |
| D25  | A standalone restore applies the legacy root placement locks that it promises to ignore                                                            | src/snapshot/parse.ts:36 (parseSnapshot)                                     |     4 |     1 |      0 | low      |
| D26  | A graft ignores destination locks that were set when the transaction began                                                                         | src/snapshot/graft.ts:93 (graft)                                             |     6 |     5 |      0 | medium   |
| D27  | After an indexed graft's root moves, the graft can reorder the children of a different parent                                                      | src/snapshot/graft.ts:103 (graft)                                            |     6 |     4 |      0 | medium   |
| D28  | Hydration can wipe the old store and then abort while it restores children, so the store is left erased                                            | src/snapshot/deserialize.ts:64 (hydrate)                                     |     6 |     2 |      0 | medium   |
| D29  | The v4 migration keeps the obsolete placement.locked key on panes that are explicitly unlocked                                                     | src/snapshot/migrate/v4.ts:11 (foldLegacyPlacementLock)                      |     6 |     1 |      0 | low      |
| D30  | Migrating a strict split can hide panes that the old layout displayed                                                                              | src/snapshot/migrate/v5.ts:44 (stripConfigFor)                               |     6 |     1 |      0 | medium   |
| D31  | A graft can throw partway through registering the snapshot when a listener removes a container, leaving the graft half-applied                     | src/snapshot/graft.ts:99 (graft)                                             |     7 |     2 |      0 | medium   |
| D32  | Migrating a nested split loses pane size limits at the outer seam                                                                                  | src/snapshot/migrate/v5.ts:198 (convert)                                     |     7 |     3 |      0 | medium   |
| D33  | Split migration drops the configured gutter travel limits                                                                                          | src/snapshot/migrate/v5.ts:44 (stripConfigFor)                               |     7 |     7 |      0 | medium   |
| D34  | In-place hydrate records the teardown of the old tree as separate history steps instead of one                                                     | src/snapshot/deserialize.ts:49 (hydrate)                                     |     7 |     3 |      0 | medium   |
| D35  | A graft checks node IDs before transaction listeners run, so it can fail after it has already added nodes                                          | src/snapshot/graft.ts:69 (graft)                                             |     8 |     2 |      0 | medium   |
| D36  | A saved pin can point past the end of the saved child order                                                                                        | src/snapshot/serialize.ts:42 (serializeNode)                                 |     8 |     2 |      0 | low      |
| D37  | Migrated split groups keep an inherited resize lock after the pane it came from is unlocked                                                        | src/snapshot/migrate/v5.ts:204 (migrateToV5)                                 |     8 |     1 |      0 | medium   |
| D38  | A migrated strict split accepts a single pane into an empty container                                                                              | src/snapshot/migrate/v5.ts:53 (stripConfigFor)                               |     8 |     1 |      0 | low      |
| D39  | An indexed graft throws partway through when a registration listener removes the node being grafted, leaving the graft half-applied                | src/snapshot/graft.ts:103 (graft)                                            |     9 |     1 |      0 | medium   |
| D40  | Split migration leaves nested seams unlocked when the legacy layout's arrangement was locked                                                       | src/snapshot/migrate/v5.ts:199 (migrateToV5)                                 |    10 |     1 |      0 | medium   |
| D41  | A registration listener can cause a duplicate-ID throw partway through graft or hydrate, leaving it half-applied                                   | src/snapshot/graft.ts:109 (visit)                                            |    11 |     5 |      0 | medium   |
| D42  | In-place hydrate restores focus onto a replacement node that rejected the saved node                                                               | src/snapshot/deserialize.ts:84 (hydrate)                                     |    11 |     5 |      0 | medium   |
| D43  | Migrated nested split groups bypass the saved split's drop and drag-out locks                                                                      | src/snapshot/migrate/v5.ts:246 (convert)                                     |    11 |     5 |      0 | medium   |
| D44  | A container removed and reinstalled during registration still has the rejected container's children loaded                                         | src/snapshot/build-node.ts:64 (isLiveSnapshotContainer)                      |    11 |     3 |      0 | medium   |
| D45  | Migrated split groups leave out their own gutter when computing the pane's size limits                                                             | src/snapshot/migrate/v5.ts:111 (splitGroupHints)                             |    11 |     5 |      0 | medium   |
| D46  | A mounted pane can inflate a migrated strict split's capacity, so it accepts extra panes                                                           | src/snapshot/migrate/v5.ts:176 (flatten)                                     |    11 |     2 |      0 | low      |
| D47  | A deep tree serializes without error but overflows the stack when it is validated or loaded                                                        | src/snapshot/validate.ts:98 (walk)                                           |    11 |     1 |      0 | low      |
| D48  | Split migration can turn pinning back on for panes inside a converted branch                                                                       | src/snapshot/migrate/v5.ts:254 (migrateToV5)                                 |    12 |     2 |      0 | low      |
| D49  | Loading later snapshot children during hydrate can overwrite the tab that a registration observer selected                                         | src/snapshot/deserialize.ts:54 (hydrate)                                     |    12 |     1 |      0 | medium   |
| D50  | Parsing a legacy snapshot keeps links to destroyed nodes that the old serializer left out, so the restored tree references nodes that do not exist | src/snapshot/parse.ts:23 (parseSnapshot)                                     |    13 |     1 |      0 | low      |
| D51  | Validation rejects legacy snapshots for dangling links that the old serializer itself wrote                                                        | src/snapshot/validate.ts:56 (validateSnapshot)                               |    14 |     1 |      0 | medium   |
| D52  | Validating a container with many children rescans the same child order over and over, so the cost grows quadratically                              | src/snapshot/validate.ts:42 (validateSnapshot)                               |    14 |     1 |      0 | low      |
| D53  | Snapshot metadata values that are not JSON-safe change type when the snapshot is saved as documented JSON and read back                            | src/snapshot/serialize.ts:49 (serializeNode)                                 |    15 |     1 |      0 | low      |
| D54  | Hydrating a container with very many children can exceed the JavaScript argument limit                                                             | src/snapshot/build-node.ts:79 (registerSnapshotTree)                         |    16 |     2 |      0 | low      |
| D55  | In-place hydration can overflow the stack while clearing an existing tree that a fresh hydration would accept                                      | src/snapshot/deserialize.ts:52 (hydrate)                                     |    16 |     3 |      0 | low      |
| D56  | Legacy cleanup drops omitted destroyed nodes but leaves their descendants orphaned                                                                 | src/snapshot/parse.ts:30 (parseSnapshot)                                     |    16 |     4 |      0 | medium   |
| D57  | Grafting selects an arriving tab before that tab's subtree is registered                                                                           | src/snapshot/build-node.ts:78 (registerSnapshotTree)                         |    16 |     2 |      0 | medium   |
| D58  | Migrated split groups keep stale pane limits after the child hints change                                                                          | src/snapshot/migrate/v5.ts:239 (migrateToV5)                                 |    16 |     6 |      2 | medium   |
| D59  | Snapshots that released v5 serializers wrote can fail the new v5 link checks and be rejected                                                       | src/snapshot/parse.ts:28 (parseSnapshot)                                     |    18 |     2 |      0 | medium   |
| D60  | Split migration moves pinned panes that the saved tree left out away from the slots they held                                                      | src/snapshot/migrate/v5.ts:264 (migrateToV5)                                 |    18 |     1 |      0 | medium   |
| D61  | Split migration loses the priority of the first pane's explicit size                                                                               | src/snapshot/migrate/v5.ts:224 (migrateToV5, convert)                        |    18 |     1 |      0 | medium   |
| D62  | Unlocking a migrated split does not unlock the nested seam groups that migration generated, because they keep a copied lock                        | src/snapshot/migrate/v5.ts:240 (migrateToV5)                                 |    19 |     2 |      0 | medium   |
| D63  | Legacy split migration reverses the order of pinned hidden siblings when their pinned slots converge                                               | src/snapshot/migrate/v5.ts:303 (migrateToV5)                                 |    20 |     6 |      0 | medium   |
| D64  | A v5 snapshot resaved through 1.0 can turn a legacy vertical stack into tabs on parse                                                              | src/snapshot/parse.ts:87 (parseSnapshot)                                     |    20 |     1 |      0 | medium   |
| D65  | Migrated split panes can leave a blank region when the flexible pane reaches its size cap                                                          | src/snapshot/migrate/v5.ts:224 (migrateToV5)                                 |    20 |     3 |      0 | medium   |
| D66  | Legacy split migration loses explicit size precedence before the first drag                                                                        | src/snapshot/migrate/v5.ts:205 (migrateToV5)                                 |    20 |     1 |      1 | medium   |
| D67  | Hydration drops focus from a round-tripped pane that was moved under a hidden container                                                            | src/snapshot/deserialize.ts:60 (hydrate)                                     |    21 |     4 |      0 | medium   |
| D68  | Legacy split migration's capacity cap can permanently hide panes that the snapshot retained                                                        | src/snapshot/migrate/v5.ts:201 (migrateToV5)                                 |    21 |     1 |      0 | medium   |
| D69  | Migrating a legacy split drops its container drop policy                                                                                           | src/snapshot/migrate/v5.ts:205 (migrateToV5)                                 |    22 |     1 |      0 | medium   |
| D70  | A hidden first pane makes split migration erase the visible pane's fixed size                                                                      | src/snapshot/migrate/v5.ts:151 (preserveFirstExplicitSize)                   |    23 |     1 |      0 | medium   |
| D71  | An in-place deserialize (every undo) hands focus on from panes it is about to restore, so it reports and announces them as closed                  | src/snapshot/deserialize.ts:49 (hydrate, the unregisterNode loop in restore) |    24 |     1 |      2 | medium   |
| D72  | Migrated splits use preferred sizes in place of the documented equal division                                                                      | src/snapshot/migrate/v5.ts:46 (stripConfigFor)                               |    25 |     1 |      0 | medium   |
| D73  | A grafted mounted tab never becomes the active tab when first shown                                                                                | src/snapshot/graft.ts:106 (graft)                                            |    28 |     3 |      0 | medium   |
| D74  | Legacy split migration lets preferred sizes override the flexible pane's extent                                                                    | src/snapshot/migrate/v5.ts:169 (restoreSplitSizing)                          |    28 |     2 |      0 | medium   |
| D75  | Saving a recursive split before its first layout loses its nested seams on migration                                                               | src/snapshot/migrate/v5.ts:245 (migrateToV5)                                 |    28 |     1 |      0 | medium   |
| D76  | Split migration permanently erases the second pane's fixed extent                                                                                  | src/snapshot/migrate/v5.ts:155 (preserveFirstExplicitSize)                   |    29 |     3 |      0 | medium   |
| D77  | A hidden fixed-size pane makes migrated visible panes use unequal preferred widths instead of equal division                                       | src/snapshot/migrate/v5.ts:170 (restoreSplitSizing)                          |    29 |     1 |      0 | medium   |
| D78  | Nested split migration loses the drag admission filter on generated drop targets                                                                   | src/snapshot/migrate/v5.ts:317 (migrateToV5)                                 |    29 |     2 |      0 | medium   |
| D79  | Legacy stack migration shrinks the flexible pane beside a pixel-sized pane                                                                         | src/snapshot/migrate/v5.ts:199 (migrateToV5)                                 |    30 |     7 |      0 | medium   |
| D80  | Leaves reparented into generated groups by split migration lose the drag handles configured on the original split container                        | src/snapshot/migrate/v5.ts:309 (migrateToV5)                                 |    31 |     1 |      0 | medium   |
| D81  | Grafting a visible tab into a just-loaded stack ignores the stack's arrival selection policy                                                       | src/snapshot/graft.ts:106 (graft)                                            |    31 |     2 |      0 | medium   |
| D82  | V4 split migration preserves the gutter spacing but shrinks the draggable gutter                                                                   | src/snapshot/migrate/v5.ts:67 (stripConfigFor)                               |    32 |     1 |      0 | low      |
| D83  | Migrating an uninitialized recursive split flattens panes that have yet to be shown                                                                | src/snapshot/migrate/v5.ts:231 (migrateToV5)                                 |    33 |     1 |      0 | medium   |
| D84  | Snapshot cloning breaks URL-valued container config                                                                                                | src/snapshot/serialize.ts:49 (serializeNode)                                 |    33 |     1 |      0 | medium   |
| D85  | Hiding every pane in a migrated lazy split branch leaves a blank tile where the generated group still takes up space                               | src/snapshot/migrate/v5.ts:301 (migrateToV5)                                 |    34 |     1 |      0 | medium   |
| D86  | Migrating a v4 split saved after a null state reset loses its recursive layout                                                                     | src/snapshot/migrate/v5.ts:231 (migrateToV5)                                 |    35 |     1 |      0 | medium   |
| D87  | Revealing the hidden first pane of a migrated split can leave both panes with fixed widths                                                         | src/snapshot/migrate/v5.ts:127 (preserveFirstExplicitSize)                   |    35 |     6 |      0 | medium   |
| D88  | Migration squeezes a legacy stack's preferred heights when they exceed the viewport                                                                | src/snapshot/migrate/v5.ts:186 (migrateToV5)                                 |    36 |     3 |      0 | medium   |
| D89  | A migrated split with one fixed-size child no longer fills its container                                                                           | src/snapshot/migrate/v5.ts:247 (migrateToV5)                                 |    37 |     1 |      0 | medium   |
| D90  | Split migration moves a pinned pane that remains under its original parent                                                                         | src/snapshot/migrate/v5.ts:326 (migrateToV5)                                 |    38 |     2 |      0 | medium   |
| D91  | A destroyed pane flattens surviving perpendicular splits during migration                                                                          | src/snapshot/migrate/v5.ts:250 (migrateToV5)                                 |    38 |     2 |      0 | medium   |
| D92  | A departure hook that removes another root during in-place teardown can abort an otherwise valid restore                                           | src/snapshot/deserialize.ts:73 (hydrate)                                     |    39 |     1 |      0 | medium   |
| D93  | Unmounting a React preset at transaction.begin can strand its restored node                                                                        | src/snapshot/deserialize.ts:62 (hydrate)                                     |    39 |     1 |      0 | medium   |
| D94  | Restoring a wide container repeatedly copies its entire child order                                                                                | src/snapshot/build-node.ts:76 (registerSnapshotTree)                         |    39 |     2 |      0 | medium   |
| D95  | Showing a pane before saving a legacy split can erase its existing nested layout on migration                                                      | src/snapshot/migrate/v5.ts:115 (childrenOutsideTree)                         |    40 |     1 |      0 | medium   |
| D96  | A hidden pane expands a migrated strict split's drop capacity, so it accepts extra panes                                                           | src/snapshot/migrate/v5.ts:257 (migrateToV5)                                 |    42 |     1 |      0 | medium   |
| D97  | Repeated restores retain every intermediate lifecycle identity while a JSX binding stays mounted                                                   | src/snapshot/deserialize.ts:79 (hydrate)                                     |    43 |     5 |      0 | medium   |
| D98  | Split migration can erase a broken parent-child link before validation runs                                                                        | src/snapshot/migrate/v5.ts:248 (migrateToV5)                                 |    43 |     1 |      0 | low      |
| D99  | In-place hydration copies the shrinking root list once per old root, so teardown cost grows quadratically                                          | src/snapshot/deserialize.ts:70 (hydrate)                                     |    43 |     1 |      0 | low      |
| D100 | A damaged v6 save is accepted on parse and can replace the live layout with a silently shortened tree                                              | src/snapshot/parse.ts:70 (parseSnapshot)                                     |    44 |     1 |      0 | medium   |
| D101 | Restoring a preset after one snapshot omits it leaves the restored node orphaned from its still-mounted React owner                                | src/snapshot/deserialize.ts:58 (hydrate)                                     |    45 |     2 |      0 | medium   |
| D102 | A fixed-height legacy stack with a default pane size leaves unused space after migration                                                           | src/snapshot/migrate/v5.ts:219 (migrateToV5)                                 |    45 |     1 |      0 | medium   |
| D103 | A strict split with no saved tree shrinks its only visible pane on migration                                                                       | src/snapshot/migrate/v5.ts:119 (resolveSplitTree)                            |    46 |     2 |      0 | medium   |
| D104 | Version 2 saves can keep split strategy IDs that the current library no longer provides after migration                                            | src/snapshot/migrate/v5.ts:228 (migrateToV5)                                 |    47 |     1 |      0 | medium   |
