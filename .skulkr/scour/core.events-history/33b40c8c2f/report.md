# core.events-history: saturation

Repeated blind reviews of the area `core.events-history` (12 files, 1359 lines) at the frozen commit
`33b40c8c2f`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.31, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.08. `skulkr scour report core.events-history` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.69 |    $0.34 |     1.1 |
|   2 | codex  |       11 |  10 |       12 |  11 |   1 |       25.8 |   13.8 |    71.6% | $0.40 |    $0.09 |     1.7 |
|   3 | codex  |       13 |   4 |       16 |   7 |   8 |       18.0 |    2.0 |    12.6% | $0.41 |    $0.09 |     1.8 |
|   4 | codex  |       14 |   3 |       19 |   7 |   4 |       23.6 |    4.6 |    12.7% | $0.41 |    $0.10 |     2.0 |
|   5 | codex  |       15 |   2 |       21 |   6 |   4 |       24.6 |    3.6 |     8.2% | $0.42 |    $0.11 |     1.8 |
|   6 | codex  |       14 |  12 |       33 |  18 |   4 |       66.8 |   33.8 |    24.0% | $0.62 |    $0.09 |     3.0 |
|   7 | codex  |       13 |   4 |       37 |  14 |  12 |       44.0 |    7.0 |    13.3% | $0.46 |    $0.09 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         2 |       18 |       20.3 |    2.3 |    11.1% |       – |
| all sources    | Chao2     |         7 |       37 |        7.0 |   17.5 |    32.1% |       – |
| claude × codex | Chapman   |         – |       37 |       54.5 |   17.5 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                 | where                                                     | first | claude | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------|------:|-------:|------:|----------|
| D1  | The documented serialize/deserialize pairing makes undo stick on one step and kills redo                                               | src/history.ts:12 (HistoryController class doc; `commit`) |     1 |      1 |     0 | high     |
| D2  | Gesture.release reports `onEnd('commit')` when the commit threw                                                                        | src/gesture.ts:121-128 (Gesture.release)                  |     1 |      1 |     4 | medium   |
| D3  | Sending an event named "constructor" that no state configures resolves through the prototype chain and can corrupt the machine's state | src/fsm.ts:39 (Machine.send)                              |     2 |      0 |     4 | medium   |
| D4  | The emitter keeps an empty listener bucket for every event name after its last listener unsubscribes, so memory grows without bound    | src/events.ts:22 (TypedEmitter.on)                        |     2 |      0 |     4 | medium   |
| D5  | Replacing a listener while an emission is running can call that listener more than once in the same emission                           | src/events.ts:30 (TypedEmitter.emit)                      |     2 |      0 |     4 | medium   |
| D6  | Release commits the target even when its permission was revoked after the gesture armed, because the check is not repeated at release  | src/gesture.ts:114 (Gesture.release)                      |     2 |      0 |     2 | medium   |
| D7  | Canceling synchronously inside the commit fires onEnd twice                                                                            | src/gesture.ts:127 (Gesture.release)                      |     2 |      0 |     4 | medium   |
| D8  | A pointer event whose propagation was stopped never reaches the window-level release fallback, so the gesture never releases           | src/gesture-dom.ts:41 (watchRelease)                      |     2 |      0 |     5 | medium   |
| D9  | Pressing Escape inside a focused widget can leave the gesture active instead of canceling it                                           | src/gesture-dom.ts:16 (cancelOnEscape)                    |     2 |      0 |     2 | medium   |
| D10 | A store transaction that makes no changes still pushes a duplicate undo step and clears the redo stack                                 | src/history.ts:80 (HistoryController.endTransaction)      |     2 |      0 |     4 | medium   |
| D11 | The first-tree demo hides type errors in the copyable example shown beside it                                                          | src/guide/demos.tsx:8 (FirstTree)                         |     2 |      0 |     4 | medium   |
| D12 | The preview of a pane moving into another container drops that pane's sizing hints                                                     | src/layout-node-adapter.ts:136 (runStrategyForContainer)  |     2 |      0 |     4 | medium   |
| D13 | Calling one subscription's unsubscribe can remove a different event subscription                                                       | src/events.ts:21 (TypedEmitter.on)                        |     3 |      0 |     3 | medium   |
| D14 | A transit subscriber that throws can leave a node detached between its old and new parent                                              | src/fsm.ts:44 (Machine.send)                              |     3 |      0 |     3 | high     |
| D15 | Undo/redo return undefined both for a stored undefined snapshot and for exhausted history, so callers cannot tell them apart           | src/history.ts:47 (HistoryController.undo and redo)       |     3 |      0 |     2 | low      |
| D16 | InvariantViolationError's documentation classifies rejected caller input as an invariant violation                                     | src/errors.ts:220 (InvariantViolationError)               |     3 |      0 |     1 | low      |
| D17 | Offering an equivalent target changes the announcement without notifying subscribers                                                   | src/gesture.ts:106 (Gesture.offer)                        |     4 |      0 |     1 | medium   |
| D18 | Capability errors tell hosts to recreate nodes that could be promoted in place                                                         | src/errors.ts:87 (CapabilityMissingError)                 |     4 |      0 |     1 | low      |
| D19 | A disarm callback that throws can stop gesture cleanup from running                                                                    | src/gesture.ts:141 (Gesture.end)                          |     4 |      0 |     2 | medium   |
| D20 | The window-level release fallback misses the release when pointer capture is lost, so the gesture never ends                           | src/gesture-dom.ts:43 (watchRelease)                      |     5 |      0 |     1 | medium   |
| D21 | CapabilityMissingError's documentation names the wrong error for a parent that is not a container                                      | src/errors.ts:85 (CapabilityMissingError)                 |     5 |      0 |     1 | low      |
| D22 | The advertised catch for WindeaseError misses a grid configuration error                                                               | src/errors.ts:43 (WindeaseError)                          |     6 |      0 |     1 | low      |
| D23 | Calling an old machine unsubscribe removes a later registration of the same callback                                                   | src/fsm.ts:64 (Machine.subscribe)                         |     6 |      0 |     2 | low      |
| D24 | An arm subscriber can cancel the gesture and still leave its target marked                                                             | src/gesture.ts:111 (Gesture.offer)                        |     6 |      0 |     2 | medium   |
| D25 | A transaction-begin listener can cancel a release, and the release still commits                                                       | src/gesture.ts:133 (Gesture.release)                      |     6 |      0 |     2 | medium   |
| D26 | A failed restore can leave an empty history that still reports undo as available                                                       | src/history.ts:83 (HistoryController.visit)               |     6 |      0 |     2 | low      |
| D27 | Nested machine transitions can notify subscribers in reverse order                                                                     | src/fsm.ts:48 (Machine.send)                              |     6 |      0 |     2 | medium   |
| D28 | A permission check that cancels the gesture can reactivate it                                                                          | src/gesture.ts:104 (Gesture.offer)                        |     6 |      0 |     1 | medium   |
| D29 | Layout sees the new parent config together with the old published children                                                             | src/layout-node-adapter.ts:129 (runStrategyForContainer)  |     6 |      0 |     2 | medium   |
| D30 | A held hide can collapse a container around a child that still renders                                                                 | src/layout-node-adapter.ts:60 (childToLayoutItem)         |     6 |      0 |     1 | medium   |
| D31 | Previews of an incoming pane ignore the content measurements supplied for the dragged pane                                             | src/layout-node-adapter.ts:156 (runStrategyForContainer)  |     6 |      0 |     2 | medium   |
| D32 | A split preview keeps the target pane's size hints on the outer slot                                                                   | src/layout-node-adapter.ts:147 (runStrategyForContainer)  |     6 |      0 |     1 | medium   |
| D33 | The first-tree demo hides a sizing requirement from the chapter's copyable example                                                     | src/guide/demos.tsx:17 (FirstTree)                        |     6 |      0 |     2 | medium   |
| D34 | canUndo and canRedo report true while a restore is running, even though undo and redo are blocked then                                 | src/history.ts:91 (HistoryController.canUndo and canRedo) |     7 |      0 |     1 | low      |
| D35 | DuplicateNodeError's documentation calls in-place hydration an ID collision                                                            | src/errors.ts:71 (DuplicateNodeError)                     |     7 |      0 |     1 | low      |
| D36 | A gesture subscriber that throws inside set can leave the gesture stuck before its host binds the release handlers                     | src/gesture.ts:197 (Gesture.set)                          |     7 |      0 |     1 | medium   |
| D37 | A headless split preview can remove the dragged pane without showing the split                                                         | src/layout-node-adapter.ts:144 (runStrategyForContainer)  |     7 |      0 |     1 | low      |
