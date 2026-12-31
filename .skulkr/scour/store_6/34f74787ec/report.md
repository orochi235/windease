# store_6: saturation

Repeated blind reviews of the area `store_6` (3 files, 1355 lines) at the frozen commit
`34f74787ec`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.43, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.55). The next defect should cost about $0.50. `skulkr ledger report store_6` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        4 |   4 |        4 |   4 |   0 |          – |      – |        – | $0.35 |    $0.09 |     2.4 |
|   2 | codex  |        3 |   2 |        6 |   5 |   1 |        8.5 |    2.5 |    51.0% | $0.57 |    $0.15 |     3.6 |
|   3 | codex  |        3 |   0 |        6 |   3 |   2 |        7.5 |    1.5 |    18.0% | $0.47 |    $0.23 |     3.7 |
|   4 | codex  |        3 |   0 |        6 |   2 |   2 |        6.8 |    0.8 |     9.2% | $0.61 |    $0.33 |     4.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |        6 |        6.8 |    0.8 |     9.2% |       – |
| all sources | Chao2     |         4 |        6 |        4.0 |    0.8 |     9.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                  | where                                                                                  | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A departure hook can move the new wrapper out of the slot it is meant to replace                                                                        | src/store/wrap.ts:495 (assertWrapIntact)                                               |     1 |     3 | medium   |
| D2  | Store node map iteration skips registrations made during traversal                                                                                      | src/store/write.ts:295 (TruthNodeMap.#iterate)                                         |     1 |     4 | low      |
| D3  | Wrapping both children of an auto-unsplit group dissolves the parent that owns the target slot                                                          | src/store/wrap.ts:441 (moveIntoWrapper)                                                |     1 |     1 | medium   |
| D4  | A new wrapped stack overwrites an explicit nested active tab                                                                                            | src/store/wrap.ts:187 (stackNodes)                                                     |     1 |     2 | medium   |
| D5  | A split drop with a source wrapper still rejects a resize-locked source                                                                                 | src/store/wrap.ts:297 (assertSplitAllowed)                                             |     2 |     2 | medium   |
| D6  | Stacking can erase a new floating position written by a landing hook                                                                                    | src/store/wrap.ts:161 (stackNodes)                                                     |     2 |     1 | medium   |
| D7  | Splitting onto a sibling pinned in the final slot throws after moving both panes                                                                        | src/store.ts:2124 (splitInto)                                                          |     – |     0 | high     |
| D8  | Splitting a pane onto its auto-pruning parent can leave a partial split                                                                                 | src/store.ts:2070 (splitInto)                                                          |     – |     0 | high     |
| D9  | Stacking a pane onto its auto-pruning parent deletes the onto pane                                                                                      | src/store.ts:2018 (stackNodes)                                                         |     – |     0 | medium   |
| D10 | Stacking onto a pinned pane displaces a neighboring pinned pane                                                                                         | src/store.ts:1996 (stackNodes)                                                         |     – |     0 | medium   |
| D11 | Splitting or stacking a celled pane can drop the wrapper's grid cell                                                                                    | src/store.ts:2017 (stackNodes), src/store.ts:2107 (splitInto)                          |     – |     0 | medium   |
| D12 | Split validation and layout can use different axes                                                                                                      | src/store.ts:2099 (splitInto)                                                          |     – |     0 | medium   |
| D13 | Splitting onto a pinned target can move a different pinned sibling out of its slot                                                                      | src/store.ts:2124 (splitInto)                                                          |     – |     0 | medium   |
| D14 | Dropping onto an existing stack silently discards the supplied stack configuration                                                                      | src/store.ts:1966 (stackNodes)                                                         |     – |     0 | low      |
| D15 | Wrapping reverses the order of a neighboring group that dissolves                                                                                       | src/store/wrap.ts:274 (restoreWrappedSlot)                                             |     – |     0 | medium   |
| D16 | Stacking into an existing stack can dissolve it before activation and throw after the source has moved                                                  | src/store/wrap.ts:108 (stackNodes)                                                     |     – |     0 | medium   |
| D17 | A pin clamped from a deleted slot can take the wrapper's inherited slot                                                                                 | src/store/wrap.ts:275 (restoreWrappedSlot)                                             |     – |     0 | medium   |
| D18 | Wrap validation refuses a safe wrap whenever an inner group could dissolve                                                                              | src/store/wrap.ts:244 (assertWrapKeepsTarget)                                          |     – |     0 | medium   |
| D19 | Splitting a zoomed pane can throw after the split has already been applied                                                                              | src/store/wrap.ts:254 (splitInto)                                                      |     – |     0 | high     |
| D20 | Wrapping a zoomed pane in a stack or split silently exits zoom                                                                                          | src/store/wrap.ts:175 (stackNodes), src/store/wrap.ts:222 (splitInto)                  |     – |     0 | medium   |
| D21 | A registration observer can leave an empty wrapper behind when a stack or split fails                                                                   | src/store/wrap.ts:169 (stackNodes), src/store/wrap.ts:240 (splitInto)                  |     – |     0 | medium   |
| D22 | Wrapper preflight predicts an auto-unsplit for destroy-locked groups even when locks are suspended                                                      | src/store/wrap.ts:315 (stackKeepsDestination), src/store/wrap.ts:342 (wrapKeepsTarget) |     – |     0 | low      |
| D23 | Wrapper selection transfer overwrites a selection that a move listener made later                                                                       | src/store/wrap.ts:275 (transferWrappedSelection)                                       |     – |     0 | low      |
| D24 | Inserting into an existing stack uses a destination that the target has already left                                                                    | src/store/wrap.ts:125 (stackNodes)                                                     |     – |     0 | low      |
| D25 | Restoring an inherited pin reorders a sibling without emitting a reorder event                                                                          | src/store/wrap.ts:388 (restoreWrappedSlot)                                             |     – |     0 | low      |
| D26 | Stack preflight rejects a locked stack even when its destroy lock prevents it from dissolving                                                           | src/store/wrap.ts:316 (stackKeepsDestination)                                          |     – |     0 | low      |
| D27 | Wrap preflight rejects a forced wrap even when the parent's arrange lock prevents it from dissolving                                                    | src/store/wrap.ts:353 (wrapKeepsTarget)                                                |     – |     0 | low      |
| D28 | When the source is a descendant, it can land on the wrong edge of the split                                                                             | src/store/wrap.ts:281 (moveIntoWrapper)                                                |     – |     0 | medium   |
| D29 | A new stack can make the onto pane active instead of the pane being stacked                                                                             | src/store/wrap.ts:174 (stackNodes), src/store/wrap.ts:281 (moveIntoWrapper)            |     – |     0 | medium   |
| D30 | Locks set at transaction begin can make a stack or split fail midway and leave a partially built wrapper behind                                         | src/store/wrap.ts:163 (stackNodes), src/store/wrap.ts:232 (splitInto)                  |     – |     0 | medium   |
| D31 | Creating a new stack or split wrapper can move the target back into the parent it has just left                                                         | src/store/wrap.ts:232 (splitInto)                                                      |     – |     0 | medium   |
| D32 | A drop onto an existing stack can land in a replacement stack that a listener mounted during transaction begin, instead of the stack that was validated | src/store/wrap.ts:169 (stackNodes)                                                     |     – |     0 | low      |
| D33 | A wrapper registration listener can turn on auto-pruning after the target was validated, so the wrap's preflight checks no longer hold                  | src/store/wrap.ts:351 (moveIntoWrapper)                                                |     – |     0 | medium   |
| D34 | Stacking into an existing stack can move a replacement source node instead of the one that was validated                                                | src/store/wrap.ts:205 (stackNodes)                                                     |     – |     0 | low      |
| D35 | Slot restoration emits an out-of-date reorder event after a listener has changed the sibling order                                                      | src/store/wrap.ts:531 (restoreWrappedSlot)                                             |     – |     0 | low      |
| D36 | While an inherited pin is being restored, a pin-change listener can see two children holding the same inherited slot                                    | src/store/wrap.ts:542 (restoreWrappedSlot)                                             |     – |     0 | low      |
| D37 | Stacking sets the stack's active tab after the moves, overwriting a tab that a synchronous move observer selected                                       | src/store/wrap.ts:186 (stackNodes)                                                     |     – |     0 | medium   |
| D38 | Splitting clears pane sizes that were written for the new split strip                                                                                   | src/store/wrap.ts:356 (splitInto)                                                      |     – |     0 | medium   |
| D39 | Strict splitting installs minimum sizes on hidden panes without checking them                                                                           | src/store/wrap.ts:350 (splitInto)                                                      |     – |     0 | low      |
| D40 | A wrapper-registration observer can destroy the new wrapper, and the wrap then goes on and throws after part of the change is already applied           | src/store/wrap.ts:229 (stackNodes)                                                     |     – |     0 | low      |
| D41 | A selection of the target made while the wrapper is being registered is lost when the wrap transfers selection                                          | src/store/wrap.ts:429 (transferWrappedSelection)                                       |     – |     0 | low      |
| D42 | Strict split checks whether panes would collapse in their old parents rather than in the new split                                                      | src/store/wrap.ts:310 (splitPlan)                                                      |     – |     0 | medium   |
| D43 | Panes arriving in a new split still carry their old parent's size placement, and arrival listeners see it                                               | src/store/wrap.ts:354 (splitInto)                                                      |     – |     0 | medium   |
| D44 | A floating pane disappears when a stack or split wrapper takes its place                                                                                | src/store/wrap.ts:217 (stackNodes), src/store/wrap.ts:335 (splitInto)                  |     – |     0 | medium   |
| D45 | Stacking a hidden panel into an existing stack switches the stack to an unrelated tab                                                                   | src/store/wrap.ts:184 (stackNodes)                                                     |     – |     0 | medium   |
| D46 | Creating a new stack ignores the active tab the caller asked for                                                                                        | src/store/wrap.ts:211 (stackNodes)                                                     |     – |     0 | medium   |
| D47 | A float hook can throw after a stack or split wrapper has already been inserted, leaving the wrap half-applied                                          | src/store/wrap.ts:246 (stackNodes), src/store/wrap.ts:441 (splitInto)                  |     – |     0 | medium   |
| D48 | If a provisional wrapper is destroyed as it becomes visible, it stays in its parent's child order                                                       | src/store/wrap.ts:227 (stackNodes), src/store/wrap.ts:388 (splitInto)                  |     – |     0 | medium   |
| D49 | A wrap can fail halfway when the source's automatic promotion targets a container that has been destroyed                                               | src/store/wrap.ts:83 (assertWrapAllowed), src/store/wrap.ts:493 (moveIntoWrapper)      |     – |     0 | low      |
| D50 | Inheriting a pin clamped to the tail slot can reverse the order of the surviving pinned siblings                                                        | src/store/wrap.ts:637 (restoreWrappedSlot)                                             |     – |     0 | medium   |
| D51 | Splitting a pinned tab that is active by default switches the outer stack's active tab to its neighbor                                                  | src/store/wrap.ts:531 (transferWrappedSelection)                                       |     – |     0 | medium   |
| D52 | When a floating pane is wrapped after its parent changes layout strategy, the wrap writes the old strategy's state                                      | src/store/wrap.ts:441 (splitInto), src/store/wrap.ts:246 (stackNodes)                  |     – |     0 | medium   |
| D53 | A strict split can accept panes that no longer fit once wrapper callbacks have run, because the fit check is not repeated after them                    | src/store/wrap.ts:381 (splitInto)                                                      |     – |     0 | medium   |
| D54 | A strict split loses the measured width of the slot it replaces                                                                                         | src/store/wrap.ts:386 (splitInto)                                                      |     – |     0 | medium   |
| D55 | Restoring an unpinned wrapper's slot can move it past a trailing sibling                                                                                | src/store/wrap.ts:627 (restoreWrappedSlot)                                             |     – |     0 | medium   |
