# core.tear-testkit: saturation

Repeated blind reviews of the area `core.tear-testkit` (4 files, 691 lines) at the frozen commit
`38a949c0a6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.31, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.14. `skulkr scour report core.tear-testkit` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       18 |  18 |       18 |  18 |   0 |          – |      – |        – | $0.22 |    $0.01 |     1.7 |
|   2 | codex  |       14 |   1 |       19 |   6 |  13 |       19.7 |    0.7 |     3.5% | $0.40 |    $0.03 |     1.9 |
|   3 | codex  |       15 |   1 |       20 |   4 |   5 |       21.1 |    1.1 |     3.8% | $0.39 |    $0.05 |     1.7 |
|   4 | codex  |       13 |   9 |       29 |  13 |   4 |       44.8 |   15.8 |    18.0% | $0.38 |    $0.05 |     2.1 |
|   5 | codex  |       11 |   3 |       32 |  11 |   8 |       38.0 |    6.1 |    11.4% | $0.36 |    $0.05 |     2.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |         5 |       32 |        5.0 |    6.1 |    11.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                   | where                                                      | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------|------------------------------------------------------------|------:|------:|----------|
| D1  | A float hook can reject a tear after the tab's size has already changed                                  | src/tear.ts:117 (floatNode)                                |     1 |     3 | medium   |
| D2  | Docking can move a window before its placement cleanup is rejected                                       | src/tear.ts:162 (dockNode)                                 |     1 |     3 | medium   |
| D3  | A throwing release hook leaves a partially completed dock                                                | src/tear.ts:169 (dockNode)                                 |     1 |     5 | medium   |
| D4  | A tab's existing sizing can silently override the requested tear size                                    | src/tear.ts:118 (floatNode)                                |     1 |     3 | medium   |
| D5  | Repositioning a floated window with a new size loses its original preferred size                         | src/tear.ts:114 (floatNode)                                |     1 |     3 | medium   |
| D6  | Docking with force leaves state behind in an arrange-locked source                                       | src/tear.ts:157 (dockNode)                                 |     1 |     5 | medium   |
| D7  | Tear and layout seed different state for the same uninitialized container                                | src/tear.ts:19 (containerStateFor)                         |     1 |     1 | medium   |
| D8  | A cleared floating state works in layout but throws during a tear                                        | src/tear.ts:18 (containerStateFor)                         |     1 |     3 | medium   |
| D9  | Moving a floating child with floatNode leaves its previous corner behind                                 | src/tear.ts:123 (floatNode)                                |     1 |     3 | medium   |
| D10 | Stopping nested trace captures out of order leaks the outer capture                                      | src/test-utils/capture-trace.ts:45 (captureTrace)          |     1 |     3 | medium   |
| D11 | Global regular expressions skip matching trace lines                                                     | src/test-utils/capture-trace.ts:55 (captureTrace)          |     1 |     3 | low      |
| D12 | A nested clock advance can move fake time backwards                                                      | src/test-utils/fake-clock.ts:69 (advance)                  |     1 |     3 | low      |
| D13 | The fake clock's runaway guard aborts timers that are making progress                                    | src/test-utils/fake-clock.ts:60 (advance)                  |     1 |     2 | low      |
| D14 | The pack contract executes unsupported options during skipped suite collection                           | src/test-utils/pack-contract.ts:185 (describePackContract) |     1 |     1 | medium   |
| D15 | The default-order assertion accepts a packer that always sorts                                           | src/test-utils/pack-contract.ts:179 (describePackContract) |     1 |     4 | low      |
| D16 | The bounded-bin contract misses placements outside its top and left edges                                | src/test-utils/pack-contract.ts:191 (describePackContract) |     1 |     2 | low      |
| D17 | The square rotation assertion passes if the packer drops every square                                    | src/test-utils/pack-contract.ts:268 (describePackContract) |     1 |     2 | low      |
| D18 | The exact-width row assertion passes after losing boxes                                                  | src/test-utils/pack-contract.ts:121 (describePackContract) |     1 |     3 | medium   |
| D19 | Docking skips the release hook when the source container is still in its initial, uninitialized state    | src/tear.ts:157 (dockNode)                                 |     2 |     1 | low      |
| D20 | The documented registry lookup can't be passed directly to floatNode because its signature doesn't match | src/tear.ts:77 (floatNode)                                 |     3 |     1 | low      |
| D21 | Floating a child out of a container with a mounted strategy can undo the cleanup that ran when it left   | src/tear.ts:184 (floatNode)                                |     4 |     2 | medium   |
| D22 | Docking replaces a size the user set while the window was floating with the size it had before the tear  | src/tear.ts:216 (dockNode)                                 |     4 |     2 | medium   |
| D23 | A second float discards a newer resize and keeps the original fixed size                                 | src/tear.ts:158 (floatNode)                                |     4 |     1 | medium   |
| D24 | The destination's landing hook still sees the old floating placement and size                            | src/tear.ts:224 (dockNode)                                 |     4 |     1 | medium   |
| D25 | Tests running at the same time capture each other's trace lines                                          | src/test-utils/capture-trace.ts:25 (captureLog)            |     4 |     2 | medium   |
| D26 | If registering the cleanup is rejected, trace capture stays installed                                    | src/test-utils/capture-trace.ts:62 (captureTrace)          |     4 |     1 | low      |
| D27 | A nested advance of zero time gets past the fake clock's runaway guard                                   | src/test-utils/fake-clock.ts:47 (FakeClock.advance)        |     4 |     2 | low      |
| D28 | The repeatability check can compare a mutable result against itself and pass vacuously                   | src/test-utils/pack-contract.ts:131 (describePackContract) |     4 |     1 | low      |
| D29 | The rotation contract requires a rotation, although the packing API makes rotation optional              | src/test-utils/pack-contract.ts:278 (describePackContract) |     4 |     2 | low      |
| D30 | Floating a node between containers with different strategies leaves the source's placement keys on it    | src/tear.ts:166 (floatNode)                                |     5 |     1 | medium   |
| D31 | Trace capture can make a diagnostic trace call throw                                                     | src/test-utils/capture-trace.ts:28 (captureLog)            |     5 |     1 | low      |
| D32 | The scaled wide-item contract test passes when the item is shrunk too far or its neighbors are dropped   | src/test-utils/pack-contract.ts:98 (describePackContract)  |     5 |     1 | low      |
