# core.tear-testkit: saturation

Repeated blind reviews of the area `core.tear-testkit` (4 files, 691 lines) at the frozen commit
`38a949c0a6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.33, or 40 occasions have run.
Stopped: D46 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.16. `skulkr scour report core.tear-testkit` rewrites this file from the ledger.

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
|   6 | codex  |       10 |   5 |       37 |  15 |   7 |       50.4 |   13.4 |    15.6% | $0.34 |    $0.06 |     2.0 |
|   7 | codex  |       13 |   7 |       44 |  20 |   8 |       65.4 |   21.4 |    18.8% | $0.40 |    $0.06 |     2.3 |
|   8 | codex  |        9 |   1 |       45 |  15 |  14 |       52.0 |    7.0 |    11.5% | $0.32 |    $0.06 |     1.6 |
|   9 | codex  |       10 |   9 |       54 |  24 |  14 |       72.3 |   18.3 |    18.5% | $0.39 |    $0.06 |     2.0 |
|  10 | codex  |       13 |   6 |       60 |  24 |  20 |       73.0 |   13.0 |    16.1% | $0.44 |    $0.06 |     2.8 |
|  11 | codex  |       10 |   2 |       62 |  24 |  17 |       77.4 |   15.4 |    15.5% | $0.43 |    $0.07 |     2.6 |
|  12 | codex  |        8 |   1 |       63 |  25 |  16 |       80.9 |   17.9 |    15.6% | $0.42 |    $0.07 |     2.3 |
|  13 | codex  |       12 |   3 |       66 |  25 |  18 |       82.0 |   16.0 |    14.3% | $0.42 |    $0.07 |     2.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       23 |       32.7 |    9.7 |    16.9% |       – |
| all sources | Chao2     |        13 |       66 |       13.0 |   16.0 |    14.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                    | where                                                      | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------|------:|------:|----------|
| D1  | A float hook can reject a tear after the tab's size has already changed                                                                                   | src/tear.ts:117 (floatNode)                                |     1 |     3 | medium   |
| D2  | Docking can move a window before its placement cleanup is rejected                                                                                        | src/tear.ts:162 (dockNode)                                 |     1 |     4 | medium   |
| D3  | A throwing release hook leaves a partially completed dock                                                                                                 | src/tear.ts:169 (dockNode)                                 |     1 |     7 | medium   |
| D4  | A tab's existing sizing can silently override the requested tear size                                                                                     | src/tear.ts:118 (floatNode)                                |     1 |     3 | medium   |
| D5  | Repositioning a floated window with a new size loses its original preferred size                                                                          | src/tear.ts:114 (floatNode)                                |     1 |     3 | medium   |
| D6  | Docking with force leaves state behind in an arrange-locked source                                                                                        | src/tear.ts:157 (dockNode)                                 |     1 |     7 | medium   |
| D7  | Tear and layout seed different state for the same uninitialized container                                                                                 | src/tear.ts:19 (containerStateFor)                         |     1 |     3 | medium   |
| D8  | A cleared floating state works in layout but throws during a tear                                                                                         | src/tear.ts:18 (containerStateFor)                         |     1 |     3 | medium   |
| D9  | Moving a floating child with floatNode leaves its previous corner behind                                                                                  | src/tear.ts:123 (floatNode)                                |     1 |     3 | medium   |
| D10 | Stopping nested trace captures out of order leaks the outer capture                                                                                       | src/test-utils/capture-trace.ts:45 (captureTrace)          |     1 |     3 | medium   |
| D11 | Global regular expressions skip matching trace lines                                                                                                      | src/test-utils/capture-trace.ts:55 (captureTrace)          |     1 |     3 | low      |
| D12 | A nested clock advance can move fake time backwards                                                                                                       | src/test-utils/fake-clock.ts:69 (advance)                  |     1 |     3 | low      |
| D13 | The fake clock's runaway guard aborts timers that are making progress                                                                                     | src/test-utils/fake-clock.ts:60 (advance)                  |     1 |     3 | low      |
| D14 | The pack contract executes unsupported options during skipped suite collection                                                                            | src/test-utils/pack-contract.ts:185 (describePackContract) |     1 |     1 | medium   |
| D15 | The default-order assertion accepts a packer that always sorts                                                                                            | src/test-utils/pack-contract.ts:179 (describePackContract) |     1 |     4 | low      |
| D16 | The bounded-bin contract misses placements outside its top and left edges                                                                                 | src/test-utils/pack-contract.ts:191 (describePackContract) |     1 |     2 | low      |
| D17 | The square rotation assertion passes if the packer drops every square                                                                                     | src/test-utils/pack-contract.ts:268 (describePackContract) |     1 |     2 | low      |
| D18 | The exact-width row assertion passes after losing boxes                                                                                                   | src/test-utils/pack-contract.ts:121 (describePackContract) |     1 |     3 | medium   |
| D19 | Docking skips the release hook when the source container is still in its initial, uninitialized state                                                     | src/tear.ts:157 (dockNode)                                 |     2 |     2 | low      |
| D20 | The documented registry lookup can't be passed directly to floatNode because its signature doesn't match                                                  | src/tear.ts:77 (floatNode)                                 |     3 |     1 | low      |
| D21 | Floating a child out of a container with a mounted strategy can undo the cleanup that ran when it left                                                    | src/tear.ts:184 (floatNode)                                |     4 |     2 | medium   |
| D22 | Docking replaces a size the user set while the window was floating with the size it had before the tear                                                   | src/tear.ts:216 (dockNode)                                 |     4 |     2 | medium   |
| D23 | A second float discards a newer resize and keeps the original fixed size                                                                                  | src/tear.ts:158 (floatNode)                                |     4 |     1 | medium   |
| D24 | The destination's landing hook still sees the old floating placement and size                                                                             | src/tear.ts:224 (dockNode)                                 |     4 |     1 | medium   |
| D25 | Tests running at the same time capture each other's trace lines                                                                                           | src/test-utils/capture-trace.ts:25 (captureLog)            |     4 |    10 | medium   |
| D26 | If registering the cleanup is rejected, trace capture stays installed                                                                                     | src/test-utils/capture-trace.ts:62 (captureTrace)          |     4 |     1 | low      |
| D27 | A nested advance of zero time gets past the fake clock's runaway guard                                                                                    | src/test-utils/fake-clock.ts:47 (FakeClock.advance)        |     4 |     2 | low      |
| D28 | The repeatability check can compare a mutable result against itself and pass vacuously                                                                    | src/test-utils/pack-contract.ts:131 (describePackContract) |     4 |     1 | low      |
| D29 | The rotation contract requires a rotation, although the packing API makes rotation optional                                                               | src/test-utils/pack-contract.ts:278 (describePackContract) |     4 |     2 | low      |
| D30 | Floating a node between containers with different strategies leaves the source's placement keys on it                                                     | src/tear.ts:166 (floatNode)                                |     5 |     1 | medium   |
| D31 | Trace capture can make a diagnostic trace call throw                                                                                                      | src/test-utils/capture-trace.ts:28 (captureLog)            |     5 |     1 | low      |
| D32 | The scaled wide-item contract test passes when the item is shrunk too far or its neighbors are dropped                                                    | src/test-utils/pack-contract.ts:98 (describePackContract)  |     5 |     1 | low      |
| D33 | Placement a custom float hook writes for the arriving cell is erased by the move that follows it                                                          | src/tear.ts:166 (floatNode)                                |     6 |     2 | medium   |
| D34 | During capture, ordinary console messages that start with a trace-like prefix are swallowed instead of passed through                                     | src/test-utils/capture-trace.ts:37 (captureLog)            |     6 |     1 | low      |
| D35 | The default-order assertion passes when a packer swaps items after the first ones                                                                         | src/test-utils/pack-contract.ts:186 (describePackContract) |     6 |     2 | low      |
| D36 | The rearrangement cases of the packing contract treat a resizing packer as fixed-size                                                                     | src/test-utils/pack-contract.ts:259 (describePackContract) |     6 |     1 | low      |
| D37 | When a float is refused for structural reentrancy, it has already written placement and container state                                                   | src/tear.ts:164 (floatNode)                                |     6 |     2 | medium   |
| D38 | A caller placement field named sizeRecord can abort a float or dock                                                                                       | src/tear.ts:212 (floatPlacementFor)                        |     7 |     2 | medium   |
| D39 | A move lock added at transaction begin rejects the float after float metadata was written, leaving an unfloated tab with float metadata                   | src/tear.ts:164 (floatNode)                                |     7 |     2 | medium   |
| D40 | An explicit tear size silently discards the size placement a custom float hook wrote                                                                      | src/tear.ts:228 (floatPlacementFor)                        |     7 |     3 | medium   |
| D41 | Fixed-size packing checks reject fractional edge drift that packing permits                                                                               | src/test-utils/pack-contract.ts:28 (apart)                 |     7 |     1 | low      |
| D42 | Repeated-layout assertions miss changes in placement iteration order                                                                                      | src/test-utils/pack-contract.ts:133 (describePackContract) |     7 |     1 | low      |
| D43 | Stable-sort assertion uses the unchecked default layout as its oracle                                                                                     | src/test-utils/pack-contract.ts:352 (describePackContract) |     7 |     1 | low      |
| D44 | An ordered packer cannot opt into the bounded-placement contract independently                                                                            | src/test-utils/pack-contract.ts:190 (describePackContract) |     7 |     2 | low      |
| D45 | The sort-order assertion in the packing contract only checks the first item, so a packer that sorts the rest wrongly still passes                         | src/test-utils/pack-contract.ts:345 (describePackContract) |     8 |     1 | low      |
| D46 | floatNode can throw after it has already written the pane size or the destination's state                                                                 | src/tear.ts:189 (floatNode)                                |     9 |     5 | medium   |
| D47 | Dock calls a release hook that can throw after the child has already moved                                                                                | src/tear.ts:108 (prepareRelease)                           |     9 |     5 | medium   |
| D48 | Release cleanup skips a position that was added during the departure                                                                                      | src/tear.ts:92 (prepareRelease)                            |     9 |     3 | low      |
| D49 | Dock cleanup runs the previous strategy against a source whose strategy was replaced                                                                      | src/tear.ts:388 (prepareDock)                              |     9 |     5 | medium   |
| D50 | Float container-state seeding throws away the layout items the caller supplied                                                                            | src/tear.ts:212 (floatPlacementFor)                        |     9 |     4 | medium   |
| D51 | Docking overwrites a newer explicit size owned by a custom float hook                                                                                     | src/tear.ts:289 (dockPlacementFor)                         |     9 |     1 | medium   |
| D52 | Packing-contract comparisons across equivalent options miss changes in output order                                                                       | src/test-utils/pack-contract.ts:247 (describePackContract) |     9 |     2 | low      |
| D53 | Docking from an arrange-locked floating parent leaves departed positions in the source                                                                    | src/tear.ts:86 (prepareRelease)                            |     9 |     5 | medium   |
| D54 | The float plan is computed without seeing sibling metadata changed at transaction begin                                                                   | src/tear.ts:183 (floatNode)                                |     9 |     2 | medium   |
| D55 | A float transfer reuses the previous parent's hook after a listener reparents the tab                                                                     | src/tear.ts:187 (floatNode)                                |    10 |     2 | medium   |
| D56 | Stopping the last trace capture discards a previously installed sink                                                                                      | src/test-utils/capture-trace.ts:51 (refreshCapture)        |    10 |     1 | low      |
| D57 | The packing contract's boundary assertions use the same comparison as the code under test, so they cannot catch errors in it                              | src/test-utils/pack-contract.ts:31 (apart)                 |    10 |     2 | low      |
| D58 | Rotation contract accepts a box reported as both placed and unplaced                                                                                      | src/test-utils/pack-contract.ts:283 (describePackContract) |    10 |     1 | low      |
| D59 | The fake clock reports an already queued batch as a runaway loop                                                                                          | src/test-utils/fake-clock.ts:78 (advance)                  |    10 |     2 | low      |
| D60 | The packing contract permits a sort to mutate the caller's item order                                                                                     | src/test-utils/pack-contract.ts:373 (describePackContract) |    10 |     1 | low      |
| D61 | Floating a tab runs the former source strategy's release cleanup after the source container has switched strategies                                       | src/tear.ts:184 (floatNode)                                |    11 |     1 | medium   |
| D62 | Changing the trace configuration while a capture is active changes which lines that capture collects                                                      | src/test-utils/capture-trace.ts:49 (refreshCapture)        |    11 |     1 | low      |
| D63 | The height-independence check can pass without testing anything: if the packer reuses its placement map, the check ends up comparing a layout with itself | src/test-utils/pack-contract.ts:188 (describePackContract) |    12 |     1 | low      |
| D64 | Float seeds a container's state differently from how ordinary layout seeds it                                                                             | src/tear.ts:37 (containerStateFor)                         |    13 |     1 | medium   |
| D65 | The sort-list contract accepts a wrong order for every box after the first                                                                                | src/test-utils/pack-contract.ts:433 (describePackContract) |    13 |     1 | low      |
| D66 | The rotation contract accepts placements that cross the bin's left edge                                                                                   | src/test-utils/pack-contract.ts:303 (describePackContract) |    13 |     1 | low      |
