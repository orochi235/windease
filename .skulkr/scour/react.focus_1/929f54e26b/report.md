# react.focus_1: saturation

Repeated blind reviews of the area `react.focus_1` (5 files, 1144 lines) at the frozen commit
`929f54e26b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.11. `skulkr scour report react.focus_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        4 |   4 |        4 |   4 |   0 |          – |      – |        – | $0.21 |    $0.05 |     1.4 |
|   2 | codex  |        4 |   3 |        7 |   6 |   1 |       10.8 |    3.8 |    56.3% | $0.25 |    $0.06 |     1.3 |
|   3 | codex  |        4 |   2 |        9 |   7 |   1 |       16.0 |    7.0 |    51.0% | $0.36 |    $0.09 |     1.8 |
|   4 | codex  |        5 |   3 |       12 |   9 |   2 |       27.2 |   15.2 |    46.1% | $0.26 |    $0.09 |     1.4 |
|   5 | codex  |        5 |   3 |       15 |  12 |   1 |       41.4 |   26.4 |    52.4% | $0.25 |    $0.09 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       15 |       41.4 |   26.4 |    52.4% |       – |
| all sources | Chao2     |         5 |       15 |        5.0 |   26.4 |    52.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                  | where                                                                                                           | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A focus scope can select a pane rendered by a different store                                           | src/react/focus/domFocusAdapter.ts:77 (findInFocusScope), src/react/focus/domFocusAdapter.ts:217 (focusOwner)   |     1 |     5 | medium   |
| D2  | Keyboard cycling can undo a focus redirect from the host                                                | src/react/focus/FocusProvider.tsx:597 (onKeyDown)                                                               |     1 |     1 | medium   |
| D3  | Focus presentation can pick a zero-size copy of a pane                                                  | src/react/focus/domFocusAdapter.ts:188 (visibleFocusWrapper), src/react/focus/FocusProvider.tsx:377 (recompute) |     1 |     1 | medium   |
| D4  | Ancestry tracking can miss attachment into a shadow tree at zero size                                   | src/react/focus/ancestry-watch.ts:44 (watchAncestry)                                                            |     1 |     3 | medium   |
| D5  | Hiding a focused pane in place can cancel caret restoration                                             | src/react/focus/FocusProvider.tsx:252 (onOut)                                                                   |     2 |     2 | medium   |
| D6  | Changes to a sibling in the provider's own shadow root can leave all visible panes out of the tab order | src/react/focus/FocusProvider.tsx:462 (observeVisibility)                                                       |     2 |     1 | medium   |
| D7  | A press inside a provider in a closed shadow root clears its caret ownership                            | src/react/focus/FocusProvider.tsx:193 (onPointerDown)                                                           |     2 |     1 | low      |
| D8  | Geometry ownership can depend on an unrelated store's renderer                                          | src/react/focus/geometry-owner.ts:48 (createGeometryOwner)                                                      |     3 |     1 | medium   |
| D9  | An unregistered shadow pane can miss a pending focus request when it mounts                             | src/react/focus/FocusProvider.tsx:462 (observeVisibility)                                                       |     3 |     1 | low      |
| D10 | Ancestry changes are missed when the same ancestors are reordered                                       | src/react/focus/ancestry-watch.ts:35 (watchAncestry)                                                            |     4 |     1 | low      |
| D11 | A focus handler's redirect can be undone by queued presentation                                         | src/react/focus/FocusProvider.tsx:338 (FocusProvider)                                                           |     4 |     1 | medium   |
| D12 | A layout moved into an iframe loses its outside-focus listeners                                         | src/react/focus/FocusProvider.tsx:272 (bindHome)                                                                |     4 |     1 | low      |
| D13 | Multiple visible renderings of the entry pane each receive a Tab stop                                   | src/react/focus/FocusProvider.tsx:385 (FocusProvider)                                                           |     5 |     1 | medium   |
| D14 | Delayed CSS visibility changes leave the Tab stop on the wrong pane                                     | src/react/focus/FocusProvider.tsx:419 (FocusProvider)                                                           |     5 |     1 | medium   |
| D15 | Visibility observation misses the light DOM of slotted panes                                            | src/react/focus/FocusProvider.tsx:457 (FocusProvider), src/react/focus/pane-scopes.ts:65 (createPaneScopes)     |     5 |     1 | medium   |
