# store_3: saturation

Repeated blind reviews of the area `store_3` (3 files, 1085 lines) at the frozen commit
`b6cf2238f2`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.33, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.21. `skulkr scour report store_3` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        7 |   4 |        7 |   7 |   0 |          – |      – |        – | $0.52 |    $0.07 |     3.0 |
|   2 | codex  |        9 |   3 |       11 |   6 |   5 |       12.8 |    1.8 |    14.1% | $0.46 |    $0.09 |     2.3 |
|   3 | codex  |       10 |   1 |       12 |   4 |   3 |       13.8 |    1.8 |     9.1% | $0.44 |    $0.12 |     2.1 |
|   4 | codex  |        7 |   5 |       17 |   9 |   3 |       27.1 |   10.1 |    23.0% | $0.41 |    $0.11 |     2.5 |
|   5 | codex  |       10 |   7 |       24 |  15 |   4 |       46.5 |   22.5 |    31.5% | $0.46 |    $0.10 |     3.0 |
|   6 | codex  |        5 |   3 |       27 |  18 |   4 |       60.8 |   33.8 |    35.2% | $0.34 |    $0.10 |     2.1 |
|   7 | codex  |        8 |   5 |       32 |  21 |   6 |       63.5 |   31.5 |    34.9% | $0.48 |    $0.10 |     3.0 |
|   8 | codex  |        7 |   1 |       33 |  20 |   7 |       58.0 |   25.0 |    29.8% | $0.43 |    $0.11 |     2.4 |
|   9 | codex  |        8 |   0 |       33 |  18 |   6 |       57.0 |   24.0 |    24.1% | $0.39 |    $0.12 |     2.2 |
|  10 | codex  |        6 |   1 |       34 |  19 |   6 |       61.1 |   27.1 |    23.7% | $0.48 |    $0.13 |     3.1 |
|  11 | codex  |        6 |   4 |       38 |  23 |   6 |       78.1 |   40.1 |    27.0% | $0.38 |    $0.13 |     2.1 |
|  12 | codex  |        6 |   4 |       42 |  27 |   6 |       97.7 |   55.7 |    29.8% | $0.41 |    $0.12 |     2.3 |
|  13 | codex  |        5 |   1 |       43 |  26 |   8 |       82.0 |   39.0 |    26.9% | $0.44 |    $0.13 |     2.6 |
|  14 | codex  |        4 |   4 |       47 |  30 |   8 |       99.2 |   52.2 |    30.0% | $0.46 |    $0.13 |     2.6 |
|  15 | codex  |        6 |   3 |       50 |  30 |  11 |       88.2 |   38.2 |    27.9% | $0.59 |    $0.13 |     3.1 |
|  16 | codex  |        8 |   4 |       55 |  33 |  11 |      101.4 |   46.4 |    28.5% | $0.57 |    $0.13 |     3.1 |
|  17 | codex  |        4 |   0 |       55 |  32 |  11 |       98.8 |   43.8 |    26.7% | $0.44 |    $0.14 |     2.0 |
|  18 | codex  |        3 |   0 |       55 |  32 |  10 |      103.4 |   48.4 |    26.2% | $0.45 |    $0.15 |     2.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |        22 |       62 |       18.0 |   42.4 |    23.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                  | where                                                                                  | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Splitting onto a sibling pinned in the final slot throws after moving both panes                                                                        | src/store.ts:2124 (splitInto)                                                          |     – |     0 | high     |
| D2  | Splitting a pane onto its auto-pruning parent can leave a partial split                                                                                 | src/store.ts:2070 (splitInto)                                                          |     2 |     2 | high     |
| D3  | Stacking a pane onto its auto-pruning parent deletes the onto pane                                                                                      | src/store.ts:2018 (stackNodes)                                                         |     – |     0 | medium   |
| D4  | Stacking onto a pinned pane displaces a neighboring pinned pane                                                                                         | src/store.ts:1996 (stackNodes)                                                         |     – |     0 | medium   |
| D5  | Splitting or stacking a celled pane can drop the wrapper's grid cell                                                                                    | src/store.ts:2017 (stackNodes), src/store.ts:2107 (splitInto)                          |     1 |    13 | medium   |
| D6  | Split validation and layout can use different axes                                                                                                      | src/store.ts:2099 (splitInto)                                                          |     – |     0 | medium   |
| D7  | A turn chained from its final angle update is canceled                                                                                                  | src/store.ts:1210 (tick)                                                               |     – |     0 | medium   |
| D8  | The unsplit API comment denies the automatic collapse the store performs                                                                                | src/store.ts:1923 (unsplit)                                                            |     – |     0 | low      |
| D9  | Splitting onto a pinned target can move a different pinned sibling out of its slot                                                                      | src/store.ts:2124 (splitInto)                                                          |     – |     0 | medium   |
| D10 | One subscriber that throws can leave throttled changes unpublished                                                                                      | src/store.ts:204 (Store constructor)                                                   |     – |     0 | medium   |
| D11 | Overlapping turns are recorded as a single undo step                                                                                                    | src/store.ts:1178 (turnTo)                                                             |     – |     0 | medium   |
| D12 | Dropping onto an existing stack silently discards the supplied stack configuration                                                                      | src/store.ts:1966 (stackNodes)                                                         |     – |     0 | low      |
| D13 | A direct hint update can be overwritten by a turn that started earlier                                                                                  | src/store/turn.ts:43 (tick)                                                            |     – |     0 | medium   |
| D14 | Wrapping reverses the order of a neighboring group that dissolves                                                                                       | src/store/wrap.ts:274 (restoreWrappedSlot)                                             |     – |     0 | medium   |
| D15 | Disposing one store subscription removes another registration of the same callback                                                                      | src/store/store.ts:483 (subscribe)                                                     |     – |     0 | low      |
| D16 | Transactions accept async callbacks but end before the awaited mutations run                                                                            | src/store/store.ts:508 (transact)                                                      |     – |     0 | medium   |
| D17 | Stacking into an existing stack can dissolve it before activation and throw after the source has moved                                                  | src/store/wrap.ts:108 (stackNodes)                                                     |     1 |     7 | medium   |
| D18 | A pin clamped from a deleted slot can take the wrapper's inherited slot                                                                                 | src/store/wrap.ts:275 (restoreWrappedSlot)                                             |    16 |     1 | medium   |
| D19 | withLocksSuspended accepts an async callback and restores locks at the first await                                                                      | src/store/store.ts:396 (withLocksSuspended)                                            |     – |     0 | medium   |
| D20 | Wrap validation refuses a safe wrap whenever an inner group could dissolve                                                                              | src/store/wrap.ts:244 (assertWrapKeepsTarget)                                          |     1 |     3 | medium   |
| D21 | An immediate turn skips the history transaction its documentation promises                                                                              | src/store/turn.ts:28 (turnTo)                                                          |     – |     0 | medium   |
| D22 | A batch reorder can split a run of nodes even when consecutive slots are free                                                                           | src/store/store.ts:227 (moveNodes)                                                     |     – |     0 | medium   |
| D23 | StoreEvents describes synchronous truth transitions as published events                                                                                 | src/store.ts:44 (StoreEvents)                                                          |     – |     0 | low      |
| D24 | Splitting a zoomed pane can throw after the split has already been applied                                                                              | src/store/wrap.ts:254 (splitInto)                                                      |     1 |     1 | high     |
| D25 | Wrapping a zoomed pane in a stack or split silently exits zoom                                                                                          | src/store/wrap.ts:175 (stackNodes), src/store/wrap.ts:222 (splitInto)                  |     1 |     3 | medium   |
| D26 | A registration observer can leave an empty wrapper behind when a stack or split fails                                                                   | src/store/wrap.ts:169 (stackNodes), src/store/wrap.ts:240 (splitInto)                  |     1 |     9 | medium   |
| D27 | The first animation frame can resize an upright pane before its angle changes                                                                           | src/store/turn.ts:59 (tick)                                                            |     1 |     1 | low      |
| D28 | reorderInParent accepts a placement option but never applies it                                                                                         | src/store/store.ts:253 (reorderInParent)                                               |     2 |     2 | low      |
| D29 | A callback that resubscribes while being notified can hang publication                                                                                  | src/store/store.ts:85 (Store constructor)                                              |     2 |     2 | medium   |
| D30 | A skipped tick reports that a turn still in progress has finished                                                                                       | src/store/turn.ts:46 (tick)                                                            |     2 |     1 | low      |
| D31 | A backward wall-clock adjustment during a running turn makes tick rewind the turn's progress                                                            | src/store/turn.ts:52 (tick)                                                            |     3 |     1 | low      |
| D32 | An easing callback that throws stops every RAF-driven turn, not just its own                                                                            | src/store/turn.ts:59 (tick)                                                            |     4 |     1 | medium   |
| D33 | A custom easing curve can jump on the first frame of a retargeted turn                                                                                  | src/store/turn.ts:59 (tick)                                                            |     4 |     1 | low      |
| D34 | Batch moves accept arrivalPlacement and silently discard it                                                                                             | src/store/store.ts:250 (Store.moveNodes)                                               |     4 |     1 | medium   |
| D35 | Wrapper preflight predicts an auto-unsplit for destroy-locked groups even when locks are suspended                                                      | src/store/wrap.ts:315 (stackKeepsDestination), src/store/wrap.ts:342 (wrapKeepsTarget) |     4 |     1 | low      |
| D36 | Wrapper selection transfer overwrites a selection that a move listener made later                                                                       | src/store/wrap.ts:275 (transferWrappedSelection)                                       |     4 |     2 | low      |
| D37 | A subscriber that calls flushNow re-enters its own notification even though there are no changes to publish                                             | src/store/store.ts:549 (flushNow), src/store/store.ts:84 (Store constructor)           |     5 |     1 | medium   |
| D38 | Inserting into an existing stack uses a destination that the target has already left                                                                    | src/store/wrap.ts:125 (stackNodes)                                                     |     5 |     1 | low      |
| D39 | Restoring an inherited pin reorders a sibling without emitting a reorder event                                                                          | src/store/wrap.ts:388 (restoreWrappedSlot)                                             |     5 |     1 | low      |
| D40 | Stack preflight rejects a locked stack even when its destroy lock prevents it from dissolving                                                           | src/store/wrap.ts:316 (stackKeepsDestination)                                          |     5 |     1 | low      |
| D41 | Settling a turn publishes its final angle after a newer angle has already been written                                                                  | src/store/turn.ts:77 (commitTurn)                                                      |     5 |     1 | low      |
| D42 | Reentrant ticks count elapsed time twice for another turn in progress                                                                                   | src/store/turn.ts:49 (tick)                                                            |     5 |     1 | low      |
| D43 | Wrap preflight rejects a forced wrap even when the parent's arrange lock prevents it from dissolving                                                    | src/store/wrap.ts:353 (wrapKeepsTarget)                                                |     5 |     1 | low      |
| D44 | When the source is a descendant, it can land on the wrong edge of the split                                                                             | src/store/wrap.ts:281 (moveIntoWrapper)                                                |     6 |     5 | medium   |
| D45 | Reentrant ticks can merge two completed turns into one undo step at commit                                                                              | src/store/turn.ts:90 (commitTurn)                                                      |     6 |     3 | low      |
| D46 | A new stack can make the onto pane active instead of the pane being stacked                                                                             | src/store/wrap.ts:174 (stackNodes), src/store/wrap.ts:281 (moveIntoWrapper)            |     6 |     4 | medium   |
| D47 | Locks set at transaction begin can make a stack or split fail midway and leave a partially built wrapper behind                                         | src/store/wrap.ts:163 (stackNodes), src/store/wrap.ts:232 (splitInto)                  |     7 |     2 | medium   |
| D48 | A wrap exposes its intermediate topology to synchronous publication                                                                                     | src/store/store.ts:631 (stackNodes), src/store/store.ts:656 (splitInto)                |     7 |     1 | medium   |
| D49 | The documented focused-root lookup mixes published focus with truth topology                                                                            | src/store/store.ts:187 (getRoot)                                                       |     7 |     3 | medium   |
| D50 | A synchronous flush inside a finishing turn's hint event does not see the finished turn                                                                 | src/store/turn.ts:95 (commitTurn)                                                      |     7 |     5 | medium   |
| D51 | An immediate turn can write its angle to a replacement node                                                                                             | src/store/turn.ts:28 (turnTo)                                                          |     7 |     1 | low      |
| D52 | An instant turn with no predecessor writes its angle after its begin listener has started a newer turn, overwriting that newer turn                     | src/store/turn.ts:28 (turnTo)                                                          |     8 |     2 | low      |
| D53 | Creating a new stack or split wrapper can move the target back into the parent it has just left                                                         | src/store/wrap.ts:232 (splitInto)                                                      |    10 |     1 | medium   |
| D54 | A drop onto an existing stack can land in a replacement stack that a listener mounted during transaction begin, instead of the stack that was validated | src/store/wrap.ts:169 (stackNodes)                                                     |    11 |     1 | low      |
| D55 | A wrapper registration listener can turn on auto-pruning after the target was validated, so the wrap's preflight checks no longer hold                  | src/store/wrap.ts:351 (moveIntoWrapper)                                                |    11 |     1 | medium   |
| D56 | Unsplit can move a pane back into the split after a begin listener has docked it elsewhere                                                              | src/store/store.ts:611 (Store.unsplit)                                                 |    11 |     1 | medium   |
| D57 | reorderInParent can apply a grid cell placement after the pane has moved to a different parent                                                          | src/store/store.ts:259 (Store.reorderInParent)                                         |    11 |     1 | medium   |
| D58 | Unsplit can publish the survivor before its slot is restored, so subscribers briefly see it in the wrong slot                                           | src/store/store.ts:633 (unsplit)                                                       |    12 |     2 | medium   |
| D59 | Stacking into an existing stack can move a replacement source node instead of the one that was validated                                                | src/store/wrap.ts:205 (stackNodes)                                                     |    12 |     1 | low      |
| D60 | Slot restoration emits an out-of-date reorder event after a listener has changed the sibling order                                                      | src/store/wrap.ts:531 (restoreWrappedSlot)                                             |    12 |     1 | low      |
| D61 | Settling after an easing frame fails can rewind a newer frame that has already been written                                                             | src/store/turn.ts:76 (tick)                                                            |    12 |     1 | low      |
| D62 | While an inherited pin is being restored, a pin-change listener can see two children holding the same inherited slot                                    | src/store/wrap.ts:542 (restoreWrappedSlot)                                             |    13 |     1 | low      |
| D63 | A turn's animation frame is still reported after a pending observer has removed the turning node                                                        | src/store/turn.ts:95 (publishTurnFrame)                                                |    14 |     5 | low      |
| D64 | Stacking sets the stack's active tab after the moves, overwriting a tab that a synchronous move observer selected                                       | src/store/wrap.ts:186 (stackNodes)                                                     |    14 |     2 | medium   |
| D65 | Splitting clears pane sizes that were written for the new split strip                                                                                   | src/store/wrap.ts:356 (splitInto)                                                      |    14 |     3 | medium   |
| D66 | Strict splitting installs minimum sizes on hidden panes without checking them                                                                           | src/store/wrap.ts:350 (splitInto)                                                      |    14 |     2 | low      |
| D67 | A wrapper-registration observer can destroy the new wrapper, and the wrap then goes on and throws after part of the change is already applied           | src/store/wrap.ts:229 (stackNodes)                                                     |    15 |     2 | low      |
| D68 | A selection of the target made while the wrapper is being registered is lost when the wrap transfers selection                                          | src/store/wrap.ts:429 (transferWrappedSelection)                                       |    15 |     1 | low      |
| D69 | Strict split checks whether panes would collapse in their old parents rather than in the new split                                                      | src/store/wrap.ts:310 (splitPlan)                                                      |    15 |     1 | medium   |
| D70 | Panes arriving in a new split still carry their old parent's size placement, and arrival listeners see it                                               | src/store/wrap.ts:354 (splitInto)                                                      |    16 |     1 | medium   |
| D71 | A floating pane disappears when a stack or split wrapper takes its place                                                                                | src/store/wrap.ts:217 (stackNodes), src/store/wrap.ts:335 (splitInto)                  |    16 |     1 | medium   |
| D72 | Stacking a hidden panel into an existing stack switches the stack to an unrelated tab                                                                   | src/store/wrap.ts:184 (stackNodes)                                                     |    16 |     3 | medium   |
| D73 | Async store subscribers that reject produce unhandled promise rejections                                                                                | src/store/store.ts:90 (constructor)                                                    |    16 |     1 | medium   |
