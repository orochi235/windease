# core.view-workspace: saturation

Repeated blind reviews of the area `core.view-workspace` (7 files, 1450 lines) at the frozen commit
`38a949c0a6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.30, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.09. `skulkr scour report core.view-workspace` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       21 |  21 |       21 |  21 |   0 |          – |      – |        – | $0.26 |    $0.01 |     2.2 |
|   2 | codex  |       16 |   1 |       22 |   7 |  15 |       22.8 |    0.8 |     3.6% | $0.37 |    $0.03 |     1.5 |
|   3 | codex  |       17 |   2 |       24 |   7 |   4 |       28.1 |    4.1 |     8.2% | $0.36 |    $0.04 |     1.7 |
|   4 | codex  |        7 |   6 |       30 |  13 |   4 |       45.8 |   15.8 |    17.7% | $0.42 |    $0.05 |     1.9 |
|   5 | codex  |        8 |   4 |       34 |  14 |   7 |       45.2 |   11.2 |    16.2% | $0.43 |    $0.05 |     2.3 |
|   6 | codex  |        9 |   3 |       37 |  15 |   6 |       52.6 |   15.6 |    16.6% | $0.41 |    $0.06 |     1.7 |
|   7 | codex  |        9 |   7 |       44 |  22 |   6 |       78.6 |   34.6 |    23.2% | $0.43 |    $0.06 |     1.8 |
|   8 | codex  |        5 |   1 |       45 |  20 |   9 |       64.4 |   19.4 |    19.3% | $0.41 |    $0.07 |     1.5 |
|   9 | codex  |        7 |   2 |       47 |  21 |   7 |       75.0 |   28.0 |    19.6% | $0.45 |    $0.08 |     1.8 |
|  10 | codex  |        8 |   3 |       50 |  23 |   7 |       84.0 |   34.0 |    20.1% | $0.30 |    $0.08 |     1.5 |
|  11 | codex  |        8 |   7 |       57 |  30 |   7 |      115.4 |   58.4 |    24.9% | $0.37 |    $0.07 |     2.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |        8 |          – |      – |        – |       – |
| all sources | Chao2     |        11 |       57 |       11.0 |   58.4 |    24.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                       | where                                                                                  | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Browser tracing can break core imports when storage access is denied                                                                         | src/trace.ts:107 (readInitialConfig)                                                   |     1 |    10 | high     |
| D2  | A dwell wakeup delays unrelated updates beyond their notify window                                                                           | src/throttle.ts:473 (Publisher.schedule)                                               |     1 |     3 | medium   |
| D3  | Published focus points to a node whose published machine is still blurred                                                                    | src/throttle.ts:628 (Publisher.flush)                                                  |     1 |     3 | medium   |
| D4  | Stagger waves publish root IDs before the matching records                                                                                   | src/throttle.ts:628 (Publisher.flush)                                                  |     1 |     3 | medium   |
| D5  | A published-event handler can restart dwell on a node that still publishes in the same wave                                                  | src/throttle.ts:609 (Publisher.flush)                                                  |     1 |     3 | medium   |
| D6  | An old flush can publish a new episode after a nested flush drains its original entry                                                        | src/throttle.ts:609 (Publisher.flush)                                                  |     1 |     2 | medium   |
| D7  | Workspace seam IDs collide for ordinary hyphenated root names                                                                                | src/workspace.ts:79 (seamId)                                                           |     1 |     3 | medium   |
| D8  | A workspace seam can dispatch to a root that has already been removed                                                                        | src/workspace.ts:132 (resolveSeam)                                                     |     1 |     5 | medium   |
| D9  | A seam can hide the opposite root when only the growing root reaches its ceiling                                                             | src/workspace.ts:174 (buryFor)                                                         |     1 |     1 | medium   |
| D10 | A seam can produce negative sizes when its measured roots cannot fit their minima                                                            | src/workspace.ts:152 (resolveSeam)                                                     |     1 |     3 | medium   |
| D11 | Stagger can publish a moved child's parent link before either parent's child order                                                           | src/throttle.ts:605 (Publisher.flush)                                                  |     1 |     3 | medium   |
| D12 | A mutation from a published-event handler can skip the stagger interval                                                                      | src/throttle.ts:669 (Publisher.scheduleNextWave)                                       |     1 |     3 | medium   |
| D13 | A drained microtask can consume a later update's scheduled flush                                                                             | src/throttle.ts:571 (Publisher.runFlush)                                               |     1 |     3 | low      |
| D14 | A hidden workspace root can be revealed through a resize-locked seam                                                                         | src/workspace.ts:205 (revealAffordance)                                                |     1 |     1 | medium   |
| D15 | Workspace render reads unpublished locks and can keep a seam hidden after the lock is cleared                                                | src/workspace.ts:133 (resolveSeam)                                                     |     1 |     2 | medium   |
| D16 | Narrow fractional-width handles measure a false scale                                                                                        | src/view-dom.ts:19 (elementScale)                                                      |     1 |     3 | medium   |
| D17 | elementScale silently ignores scaling for SVG elements                                                                                       | src/view-dom.ts:14 (elementScale)                                                      |     1 |     1 | medium   |
| D18 | The documented zone trace alias misses traces under the other spelling                                                                       | src/trace.ts:64 (isTraceEnabled)                                                       |     1 |     3 | low      |
| D19 | Overlapping event lists record the same emission twice                                                                                       | src/test-utils/record-events.ts:29 (recordEvents)                                      |     1 |     1 | low      |
| D20 | observeFit switches box models after the initial report                                                                                      | src/view-dom.ts:53 (observeFit)                                                        |     1 |     3 | medium   |
| D21 | Workspace layout reports both a fixed size and fill for the same axis                                                                        | src/workspace.ts:294 (arrangeWorkspace)                                                |     1 |     2 | medium   |
| D22 | RecordedEvent's event name does not narrow the type of the recorded payload                                                                  | src/test-utils/record-events.ts:5 (RecordedEvent)                                      |     2 |     1 | low      |
| D23 | Stagger publishes changes from the same tick in mutation order, not registration order                                                       | src/throttle.ts:588 (flush)                                                            |     3 |     1 | low      |
| D24 | Locking a workspace seam can change the size the seam was holding                                                                            | src/workspace.ts:131 (resolveSeam), src/workspace.ts:303 (arrangeWorkspace)            |     3 |     1 | medium   |
| D25 | The event recorder can record nested emissions in reverse order                                                                              | src/test-utils/record-events.ts:28 (recordEvents)                                      |     4 |     2 | low      |
| D26 | A rotated ancestor distorts the measured scale, skewing pointer deltas and point coordinates                                                 | src/view-dom.ts:53 (elementScale), src/view-dom.ts:68 (layoutPointIn)                  |     4 |     3 | medium   |
| D27 | Dragging a seam writes a size to a root whose size the workspace layout is suppressing                                                       | src/workspace.ts:302 (arrangeWorkspace), src/workspace.ts:374 (dispatchWorkspaceSeam)  |     4 |     1 | medium   |
| D28 | Two seams that share one sized root can overwrite each other's min/max constraints                                                           | src/workspace.ts:319 (arrangeWorkspace), src/workspace.ts:367 (dispatchWorkspaceSeam)  |     4 |     3 | medium   |
| D29 | Zooming the workspace onto a node that is no longer a root hides the whole workspace                                                         | src/workspace.ts:253 (zoomedOf)                                                        |     4 |     1 | medium   |
| D30 | The module docs' runtime tracing example imports from the wrong package                                                                      | src/trace.ts:8 (module documentation)                                                  |     4 |     1 | low      |
| D31 | View helpers return frozen objects whose types say they are writable, so writes compile but fail at runtime                                  | src/view.ts:20 (IDENTITY_VIEW), src/view.ts:43 (fitView), src/view-dom.ts:3 (UNSCALED) |     5 |     3 | low      |
| D32 | Hiding one of several neighbors releases a workspace width that a visible root still shares                                                  | src/workspace.ts:313 (arrangeWorkspace)                                                |     5 |     2 | medium   |
| D33 | An impossible resize range (min above max) makes the workspace reapply the full saved size                                                   | src/workspace.ts:165 (resolveSeam), src/workspace.ts:318 (arrangeWorkspace)            |     5 |     1 | medium   |
| D34 | A border on a container offsets grid drop coordinates                                                                                        | src/view-dom.ts:67 (layoutPointIn)                                                     |     5 |     2 | medium   |
| D35 | Seams on different axes can get the same ID, so a seam dispatch reaches the wrong seam                                                       | src/workspace.ts:81 (seamId), src/workspace.ts:353 (dispatchWorkspaceSeam)             |     6 |     5 | medium   |
| D36 | A root that is mounted but not yet shown can be zoomed over the visible roots                                                                | src/workspace.ts:253 (zoomedOf)                                                        |     6 |     1 | medium   |
| D37 | Dragging a seam shared with another root can indirectly resize a resize-locked root                                                          | src/workspace.ts:111 (resizeLocked), src/workspace.ts:353 (dispatchWorkspaceSeam)      |     6 |     1 | medium   |
| D38 | An idle store schedules an animation frame as soon as its turn driver is attached                                                            | src/turn-dom.ts:33 (driveWithRaf)                                                      |     7 |     1 | low      |
| D39 | layoutPointIn drops the layout element's own scroll offset, so pointer coordinates are wrong when that element scrolls                       | src/view-dom.ts:67 (layoutPointIn)                                                     |     7 |     3 | medium   |
| D40 | A reveal that has gone stale can still commit and resize a root through a resize lock on another seam on the same axis                       | src/workspace.ts:127 (canCommitWorkspaceReveal)                                        |     7 |     3 | medium   |
| D41 | A reveal that has gone stale can still commit and show a root after both sides of the seam have been hidden                                  | src/workspace.ts:127 (canCommitWorkspaceReveal)                                        |     7 |     1 | medium   |
| D42 | A visible root loses its saved width while another neighbor has not been measured yet                                                        | src/workspace.ts:223 (workspaceSizing)                                                 |     7 |     1 | medium   |
| D43 | A hidden root that is resize-locked disables an unrelated visible seam                                                                       | src/workspace.ts:117 (resizeLocked)                                                    |     7 |     1 | medium   |
| D44 | An explicit size ceiling of zero is treated as no ceiling at all                                                                             | src/workspace.ts:107 (ceilingOf)                                                       |     7 |     1 | low      |
| D45 | elementScale ignores reflection (a negative scale), so pointer movement in a mirrored container maps in the wrong direction                  | src/view-dom.ts:51 (elementScale)                                                      |     8 |     2 | medium   |
| D46 | Width fitting falls back to the identity view for a frame whose width was measured                                                           | src/view.ts:33 (fitScale), src/view.ts:42 (fitView)                                    |     9 |     1 | medium   |
| D47 | A seam drag can move a pane in the direction opposite to the pointer                                                                         | src/workspace.ts:237 (constrainSeam), src/workspace.ts:446 (dispatchWorkspaceSeam)     |     9 |     1 | medium   |
| D48 | Focus geometry for a rotated element drops the host's CSS zoom, so focus bounds come out at the wrong scale                                  | src/view-dom.ts:107 (elementTransform)                                                 |    10 |     1 | medium   |
| D49 | Focus bounds for a reflected box are computed from a rounded layout origin, so they are offset by a fraction of a pixel                      | src/view-dom.ts:119 (elementTransform)                                                 |    10 |     1 | low      |
| D50 | The transform walk stops at a shadow root, so transforms on ancestors above it are missed when mapping focus geometry and reflected pointers | src/view-dom.ts:89 (linearTransform)                                                   |    10 |     1 | medium   |
| D51 | In a renderer with Node integration, browser trace overrides (localStorage) are ignored                                                      | src/trace.ts:107 (readInitialConfig)                                                   |    11 |     1 | low      |
| D52 | Reflections set with the individual CSS scale property are not read, so the workspace drag mapping is reversed                               | src/view-dom.ts:103 (linearTransform)                                                  |    11 |     1 | medium   |
| D53 | An ancestor with no box (it renders no transform) still adds its reflection to the transform walk                                            | src/view-dom.ts:103 (linearTransform)                                                  |    11 |     1 | low      |
| D54 | A saved workspace size is not clamped when the frame narrows, so it keeps overflowing                                                        | src/workspace.ts:208 (resolveSeam)                                                     |    11 |     1 | medium   |
| D55 | When the seam range is impossible, the workspace applies a size below the root's floor                                                       | src/workspace.ts:437 (arrangeWorkspace)                                                |    11 |     1 | medium   |
| D56 | If one easing callback throws, the RAF driver stalls every turn                                                                              | src/turn-dom.ts:24 (driveWithRaf)                                                      |    11 |     1 | low      |
| D57 | resizeLocked counts a dock that no longer shares the sidebar edge, which freezes the remaining seam                                          | src/workspace.ts:120 (resizeLocked)                                                    |    11 |     1 | medium   |
