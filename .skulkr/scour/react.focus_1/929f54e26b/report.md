# react.focus_1: saturation

Repeated blind reviews of the area `react.focus_1` (13 files, 1144 lines) at the frozen commit
`929f54e26b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.43, or 40 occasions have run.
Stopped: D46 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.19. `skulkr ledger report react.focus_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        4 |   4 |        4 |   4 |   0 |          – |      – |        – | $0.21 |    $0.05 |     1.4 |
|   2 | codex  |        4 |   3 |        7 |   6 |   1 |       10.8 |    3.8 |    56.3% | $0.25 |    $0.06 |     1.3 |
|   3 | codex  |        4 |   2 |        8 |   6 |   1 |       13.0 |    5.0 |    46.8% | $0.36 |    $0.10 |     1.8 |
|   4 | codex  |        5 |   3 |       11 |   8 |   2 |       23.0 |   12.0 |    42.9% | $0.26 |    $0.10 |     1.4 |
|   5 | codex  |        5 |   3 |       14 |  11 |   1 |       36.0 |   22.0 |    50.1% | $0.25 |    $0.09 |     1.2 |
|   6 | codex  |        6 |   6 |       20 |  17 |   1 |       76.7 |   56.7 |    61.5% | $0.48 |    $0.09 |     3.1 |
|   7 | codex  |        7 |   5 |       25 |  20 |   3 |       82.1 |   57.1 |    56.0% | $0.38 |    $0.09 |     2.9 |
|   8 | codex  |        7 |   2 |       27 |  19 |   4 |       66.5 |   39.5 |    43.7% | $0.41 |    $0.10 |     3.0 |
|   9 | codex  |        6 |   2 |       29 |  20 |   4 |       73.4 |   44.4 |    41.4% | $0.39 |    $0.10 |     2.4 |
|  10 | codex  |        7 |   2 |       31 |  20 |   6 |       61.0 |   30.0 |    35.4% | $0.51 |    $0.11 |     3.9 |
|  11 | codex  |        4 |   1 |       32 |  21 |   5 |       72.1 |   40.1 |    35.2% | $0.44 |    $0.12 |     4.5 |
|  12 | codex  |        5 |   5 |       37 |  26 |   5 |       99.0 |   62.0 |    40.5% | $0.37 |    $0.12 |     1.9 |
|  13 | codex  |        5 |   3 |       40 |  27 |   7 |       88.1 |   48.1 |    38.6% | $0.35 |    $0.12 |     1.8 |
|  14 | codex  |        6 |   2 |       42 |  26 |   9 |       76.9 |   34.9 |    33.8% | $0.54 |    $0.12 |     3.6 |
|  15 | codex  |        5 |   1 |       43 |  26 |   8 |       82.4 |   39.4 |    31.9% | $0.40 |    $0.13 |     2.3 |
|  16 | codex  |        5 |   1 |       44 |  27 |   7 |       92.8 |   48.8 |    31.4% | $0.38 |    $0.14 |     2.0 |
|  17 | codex  |        6 |   6 |       50 |  33 |   7 |      123.2 |   73.2 |    36.1% | $0.44 |    $0.13 |     3.0 |
|  18 | codex  |        3 |   2 |       52 |  34 |   8 |      120.2 |   68.2 |    36.0% | $0.54 |    $0.13 |     3.0 |
|  19 | codex  |        4 |   2 |       54 |  35 |   8 |      126.5 |   72.5 |    35.6% | $0.51 |    $0.14 |     3.3 |
|  20 | codex  |        6 |   2 |       56 |  34 |  11 |      105.9 |   49.9 |    32.2% | $0.42 |    $0.14 |     2.6 |
|  21 | codex  |        8 |   3 |       59 |  35 |  11 |      112.0 |   53.0 |    30.8% | $0.43 |    $0.14 |     2.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       15 |       21.4 |    6.4 |    23.7% |       – |
| all sources | Chao2     |        21 |       59 |       21.0 |   53.0 |    30.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                        | where                                                                                                           | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A focus scope can select a pane rendered by a different store                                                                 | src/react/focus/domFocusAdapter.ts:77 (findInFocusScope), src/react/focus/domFocusAdapter.ts:217 (focusOwner)   |     1 |     5 | medium   |
| D2  | Keyboard cycling can undo a focus redirect from the host                                                                      | src/react/focus/FocusProvider.tsx:597 (onKeyDown)                                                               |     1 |     1 | medium   |
| D3  | Focus presentation can pick a zero-size copy of a pane                                                                        | src/react/focus/domFocusAdapter.ts:188 (visibleFocusWrapper), src/react/focus/FocusProvider.tsx:377 (recompute) |     1 |     1 | medium   |
| D4  | Ancestry tracking can miss attachment into a shadow tree at zero size                                                         | src/react/focus/ancestry-watch.ts:44 (watchAncestry)                                                            |     1 |     3 | medium   |
| D5  | Hiding a focused pane in place can cancel caret restoration                                                                   | src/react/focus/FocusProvider.tsx:252 (onOut)                                                                   |     2 |     2 | medium   |
| D6  | Changes to a sibling in the provider's own shadow root can leave all visible panes out of the tab order                       | src/react/focus/FocusProvider.tsx:462 (observeVisibility)                                                       |     2 |     1 | medium   |
| D7  | A press inside a provider in a closed shadow root clears its caret ownership                                                  | src/react/focus/FocusProvider.tsx:193 (onPointerDown)                                                           |     2 |     1 | low      |
| D8  | Geometry ownership can depend on an unrelated store's renderer                                                                | src/react/focus/geometry-owner.ts:48 (createGeometryOwner)                                                      |     3 |     1 | medium   |
| D9  | An unregistered shadow pane can miss a pending focus request when it mounts                                                   | src/react/focus/FocusProvider.tsx:462 (observeVisibility)                                                       |     3 |     2 | medium   |
| D10 | Ancestry changes are missed when the same ancestors are reordered                                                             | src/react/focus/ancestry-watch.ts:35 (watchAncestry)                                                            |     4 |     1 | low      |
| D11 | A focus handler's redirect can be undone by queued presentation                                                               | src/react/focus/FocusProvider.tsx:338 (FocusProvider)                                                           |     4 |     1 | medium   |
| D12 | A layout moved into an iframe loses its outside-focus listeners                                                               | src/react/focus/FocusProvider.tsx:272 (bindHome)                                                                |     4 |     1 | low      |
| D13 | Multiple visible renderings of the entry pane each receive a Tab stop                                                         | src/react/focus/FocusProvider.tsx:385 (FocusProvider)                                                           |     5 |     1 | medium   |
| D14 | Delayed CSS visibility changes leave the Tab stop on the wrong pane                                                           | src/react/focus/FocusProvider.tsx:419 (FocusProvider)                                                           |     5 |     1 | medium   |
| D15 | Visibility observation misses the light DOM of slotted panes                                                                  | src/react/focus/FocusProvider.tsx:457 (FocusProvider), src/react/focus/pane-scopes.ts:65 (createPaneScopes)     |     5 |     1 | medium   |
| D16 | Delayed CSS effects can leave the roving tab stop on a hidden pane for the entire effect                                      | src/react/focus/css-visibility-events.ts:2 (CSS_VISIBILITY_EVENTS)                                              |     6 |     5 | medium   |
| D17 | A detached boxless focus root can miss reattachment into a shadow tree                                                        | src/react/focus/ancestry-watch.ts:30 (watchArrival)                                                             |     6 |     4 | low      |
| D18 | A pane can remain marked unplaced after a sibling frees its grid cell                                                         | src/react/focus/drawn-frame.ts:62 (describesChild)                                                              |     6 |     6 | medium   |
| D19 | F6 can advance from the model selection instead of the pane containing the editor                                             | src/react/focus/FocusProvider.tsx:529 (onKeyDown)                                                               |     6 |     1 | medium   |
| D20 | F6 can select an unreachable background pane from a modal in a closed shadow widget                                           | src/react/focus/domFocusAdapter.ts:196 (visibleFocusWrapper)                                                    |     6 |     1 | low      |
| D21 | A CSS-only control outside the focus root can strand its tab stop on a hidden pane                                            | src/react/focus/FocusProvider.tsx:304 (onDocumentFocus)                                                         |     6 |     3 | medium   |
| D22 | Changing a pane's sizing hints leaves its old placement verdict current                                                       | src/react/focus/drawn-frame.ts:22 (drawnChild)                                                                  |     7 |     2 | medium   |
| D23 | Nested geometry providers inherit ownership from a different registry                                                         | src/react/focus/geometry-owner.ts:49 (createGeometryOwner)                                                      |     7 |     1 | medium   |
| D24 | A widget can stop DOM focus from reaching the pane binding                                                                    | src/react/focus/FocusProvider.tsx:313 (FocusProvider)                                                           |     7 |     1 | medium   |
| D25 | A shadow wrapper that delegates focus can feed presentation back into the model                                               | src/react/focus/FocusProvider.tsx:249 (focusFrom)                                                               |     7 |     2 | medium   |
| D26 | Pane scope tracking misses a shadow root attached after registration                                                          | src/react/focus/pane-scopes.ts:23 (paneTrees)                                                                   |     7 |     2 | low      |
| D27 | Clearing model focus can leave the caret in a closed-shadow editor                                                            | src/react/focus/domFocusAdapter.ts:277 (createDomFocusAdapter.present)                                          |     8 |     1 | medium   |
| D28 | A still-open modal loses its protected tab ring when its focused element blurs                                                | src/react/focus/domFocusAdapter.ts:198 (visibleFocusWrapper)                                                    |     8 |     1 | medium   |
| D29 | Hiding the last visible child leaves the old collapsed frame marked current after showing it again                            | src/react/focus/drawn-frame.ts:28 (drawnChild)                                                                  |     9 |     2 | medium   |
| D30 | A pending caret request can override a newer focus choice while publication is throttled                                      | src/react/focus/FocusProvider.tsx:398 (presentPending)                                                          |     9 |     1 | medium   |
| D31 | Focus ownership can carry across a store replacement after the old pane unmounts                                              | src/react/focus/FocusProvider.tsx:349 (FocusProvider)                                                           |    10 |     1 | medium   |
| D32 | A registered portaled pane can leave its slot projection without a focus scope update                                         | src/react/focus/pane-scopes.ts:71 (createPaneScopes.observe)                                                    |    10 |     1 | low      |
| D33 | A focused pane can lose its caret when the whole focus root is temporarily detached                                           | src/react/focus/FocusProvider.tsx:282 (onOut)                                                                   |    11 |     1 | medium   |
| D34 | An adopted layout loses every pane wrapper in focus lookup                                                                    | src/react/focus/domFocusAdapter.ts:90 (findInDomScope)                                                          |    12 |     5 | medium   |
| D35 | Focus recovery misses a detached boxless tree arriving in a shadow root                                                       | src/react/focus/ancestry-watch.ts:44 (watchArrival)                                                             |    12 |     2 | low      |
| D36 | A sibling's CSS transition can leave published pane coordinates at their old position                                         | src/react/focus/geometry-watch.ts:47 (watchGeometryShell)                                                       |    12 |     4 | medium   |
| D37 | Arrow and Home keys can leave an editor whose element carries its own data-node                                               | src/react/focus/FocusProvider.tsx:601 (onKeyDown)                                                               |    12 |     1 | low      |
| D38 | Old exclusions remain current after a nested pane's size floor changes                                                        | src/react/focus/drawn-frame.ts:113 (describesChild)                                                             |    12 |     3 | medium   |
| D39 | Reordering a focused flow pane can drop DOM focus while leaving the pane selected                                             | src/react/focus/FocusProvider.tsx:324 (onOut)                                                                   |    13 |     2 | medium   |
| D40 | A sibling reorder leaves old pane coordinates marked current                                                                  | src/react/focus/drawn-frame.ts:121 (describesChild)                                                             |    13 |     1 | medium   |
| D41 | With stacked modal dialogs and no active control, focus lookup can pick the lower dialog                                      | src/react/focus/domFocusAdapter.ts:193 (nativeModalFor)                                                         |    13 |     4 | low      |
| D42 | Focus in a nested provider inside a closed shadow root can select the enclosing pane                                          | src/react/focus/FocusProvider.tsx:279 (onIn)                                                                    |    14 |     1 | low      |
| D43 | A delayed visibility animation can leave the replacement pane out of the tab order                                            | src/react/focus/geometry-moves.ts:8 (MOVE_EVENTS)                                                               |    14 |     1 | low      |
| D44 | A first zero-width fragment can exclude a focusable wrapper whose later fragments are visible                                 | src/react/focus/domFocusAdapter.ts:221 (visibleFocusWrapper)                                                    |    15 |     1 | low      |
| D45 | A pointer press inside an adopted focus root is treated as an outside press                                                   | src/react/focus/FocusProvider.tsx:237 (onPointerDown)                                                           |    16 |     1 | medium   |
| D46 | A second visible rendering of a pane loses wrapper keyboard commands                                                          | src/react/focus/domFocusAdapter.ts:345 (focusWrapperId)                                                         |    17 |     5 | medium   |
| D47 | Fallback slot content is walked twice at each nested slot                                                                     | src/react/focus/pane-tree.ts:18 (walkPaneTree)                                                                  |    17 |     1 | low      |
| D48 | Blurring an editor can lose the active modal in a sibling shadow tree                                                         | src/react/focus/domFocusAdapter.ts:231 (nativeModalFor)                                                         |    17 |     3 | medium   |
| D49 | A sibling's size change can leave a superseded rectangle marked current                                                       | src/react/focus/drawn-frame.ts:179 (describesChild)                                                             |    17 |     1 | medium   |
| D50 | A boxless copy can replace another copy's measured rectangle                                                                  | src/react/focus/geometry-records.ts:103 (select)                                                                |    17 |     2 | medium   |
| D51 | A tabindex selector can change pane visibility without invalidating focus                                                     | src/react/focus/focus-style-watch.ts:40 (watchDocument)                                                         |    17 |     1 | low      |
| D52 | A native form state change can alter pane visibility without invalidating focus, leaving the roving tab stop on a hidden pane | src/react/focus/focus-style-watch.ts:41 (watchDocument)                                                         |    18 |     2 | medium   |
| D53 | Arrow navigation can use the arrangement of a different visible view                                                          | src/react/focus/FocusProvider.tsx:626 (onKeyDown)                                                               |    18 |     2 | medium   |
| D54 | Enabling raise makes an ordinary strip reorder look current before redraw, so old pane coordinates stay marked current        | src/react/focus/drawn-frame.ts:180 (describesChild)                                                             |    19 |     3 | medium   |
| D55 | Two focus scopes sharing a store both announce the same pane closure                                                          | src/react/focus/FocusProvider.tsx:480 (FocusProvider)                                                           |    19 |     1 | medium   |
| D56 | A pane revealed at a middle animation keyframe misses pending focus until the next effect event                               | src/react/focus/css-visibility-events.ts:13 (CSS_VISIBILITY_EVENTS)                                             |    20 |     2 | medium   |
| D57 | A synchronous focus redirect back to the requested wrapper is suppressed a second time                                        | src/react/focus/FocusProvider.tsx:254 (focusFrom)                                                               |    20 |     1 | low      |
| D58 | Tabbing to a nested pane's separator replaces the selected child                                                              | src/react/focus/FocusProvider.tsx:293 (onIn)                                                                    |    21 |     1 | medium   |
| D59 | F6 from a div-based editor moves focus to an offscreen pane without scrolling it into view                                    | src/react/focus/FocusProvider.tsx:722 (onKeyDown)                                                               |    21 |     1 | medium   |
| D60 | Removing the second editor in a shadow widget can be mistaken for an explicit blur                                            | src/react/focus/FocusProvider.tsx:299 (onOut)                                                                   |    21 |     1 | low      |
