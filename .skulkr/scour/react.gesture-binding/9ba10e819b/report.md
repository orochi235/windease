# react.gesture-binding: saturation

Repeated blind reviews of the area `react.gesture-binding` (8 files, 1280 lines) at the frozen commit
`9ba10e819b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.69, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (19.7%). The next defect should cost about $0.14. `skulkr scour report react.gesture-binding` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       17 |  17 |       17 |  17 |   0 |          – |      – |        – | $0.27 |    $0.02 |     2.1 |
|   2 | codex  |       17 |   8 |       25 |  16 |   9 |       32.1 |    7.1 |    22.1% | $0.51 |    $0.03 |     2.5 |
|   3 | codex  |       14 |   3 |       28 |  16 |   4 |       49.3 |   21.3 |    26.7% | $0.45 |    $0.04 |     2.4 |
|   4 | codex  |       17 |   4 |       32 |  16 |   6 |       48.0 |   16.0 |    19.7% | $0.50 |    $0.05 |     2.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |       32 |       48.0 |   16.0 |    19.7% |       – |
| all sources | Chao2     |         4 |       32 |        4.0 |   16.0 |    19.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                       | where                                                                 | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------|------:|------:|----------|
| D1  | Removed affordances accumulate for the lifetime of their layer                                                               | src/react/affordances.tsx:110 (AffordanceLayer)                       |     1 |     4 | medium   |
| D2  | A secondary mouse button can reveal a hidden pane                                                                            | src/react/RevealHandle.tsx:129 (RevealHandle)                         |     1 |     4 | medium   |
| D3  | A second pointer can change or take over a reveal gesture                                                                    | src/react/RevealHandle.tsx:168 (RevealHandle)                         |     1 |     4 | medium   |
| D4  | A stale reveal handle can throw after the pane has already been shown                                                        | src/react/RevealHandle.tsx:58 (RevealHandle)                          |     1 |     4 | medium   |
| D5  | Escape ends reveal state but leaves its pointer captured                                                                     | src/react/RevealHandle.tsx:175 (RevealHandle)                         |     1 |     2 | low      |
| D6  | Assistive technology cannot activate a reveal through the button's click action                                              | src/react/RevealHandle.tsx:199 (RevealHandle)                         |     1 |     1 | medium   |
| D7  | A covered floating window's drag band intercepts the front window                                                            | src/react/affordance-hit.ts:74 (hitArea)                              |     1 |     3 | medium   |
| D8  | Inline root positioning and size defeat workspace zoom                                                                       | src/react/Workspace.tsx:281 (WorkspaceRoot)                           |     1 |     3 | medium   |
| D9  | Workspace seams can stay at their old position after a CSS-only move                                                         | src/react/Workspace.tsx:196 (Workspace)                               |     1 |     3 | medium   |
| D10 | An explicit focus move from a child to its ancestor leaves the child focused in the DOM                                      | src/react/focus/domFocusAdapter.ts:28 (createDomFocusAdapter.present) |     1 |     2 | medium   |
| D11 | Focus retry can pull the caret into a replacement store                                                                      | src/react/focus/FocusProvider.tsx:165 (FocusProvider)                 |     1 |     1 | medium   |
| D12 | A committed focus move can be lost when its target mounts afterward                                                          | src/react/focus/FocusProvider.tsx:155 (FocusProvider)                 |     1 |     4 | medium   |
| D13 | Flow geometry stays stale when a flow container scrolls                                                                      | src/react/focus/useFlowGeometry.ts:65 (useFlowGeometry)               |     1 |     4 | medium   |
| D14 | Withheld workspace panes remain keyboard navigation destinations                                                             | src/react/Workspace.tsx:278 (WorkspaceRoot)                           |     1 |     2 | medium   |
| D15 | A focus provider can choose its entry tab stop in another subtree                                                            | src/react/focus/FocusProvider.tsx:180 (FocusProvider)                 |     1 |     1 | medium   |
| D16 | Hidden flow panes leave rects behind even after their nodes are removed                                                      | src/react/focus/useFlowGeometry.ts:37 (useFlowGeometry)               |     1 |     4 | medium   |
| D17 | A nested flow container's view translation disappears from focus geometry                                                    | src/react/focus/useFlowGeometry.ts:35 (useFlowGeometry)               |     1 |     1 | medium   |
| D18 | Workspace throws during server rendering                                                                                     | src/react/Workspace.tsx:159 (Workspace)                               |     2 |     2 | medium   |
| D19 | An icon restore button can intercept clicks meant for the first desktop window                                               | src/react/affordances.tsx:190 (ClickAffordance)                       |     2 |     1 | medium   |
| D20 | Pressing a stale affordance handle can throw before its guarded dispatch                                                     | src/react/affordance-hit.ts:21 (raiseOnPress)                         |     2 |     1 | medium   |
| D21 | Ending one touch clears Workspace's dragging state while another seam is still held                                          | src/react/Workspace.tsx:210 (Workspace)                               |     2 |     1 | low      |
| D22 | Clearing model focus leaves DOM focus on a pane whose keyboard navigation no longer works                                    | src/react/focus/domFocusAdapter.ts:25 (createDomFocusAdapter)         |     2 |     1 | medium   |
| D23 | An imperative blur can be undone by an unrelated store change                                                                | src/react/focus/FocusProvider.tsx:125 (FocusProvider)                 |     2 |     1 | medium   |
| D24 | The DOM focus adapter rejects wrappers rendered into a same-origin iframe                                                    | src/react/focus/domFocusAdapter.ts:27 (createDomFocusAdapter)         |     2 |     2 | low      |
| D25 | Workspace zoom can leave the only pane tab stop inside a hidden root                                                         | src/react/Workspace.tsx:286 (WorkspaceRoot)                           |     2 |     2 | medium   |
| D26 | A nested workspace hides an ancestor's active resize signal                                                                  | src/react/Workspace.tsx:216 (Workspace)                               |     3 |     1 | low      |
| D27 | Focus already set in the store is never presented to the DOM when the provider mounts                                        | src/react/focus/FocusProvider.tsx:143 (FocusProvider)                 |     3 |     1 | medium   |
| D28 | Clicking an unfocusable nested node fails to focus its enclosing pane                                                        | src/react/focus/FocusProvider.tsx:85 (FocusProvider.onFocusIn)        |     3 |     1 | medium   |
| D29 | FocusProvider acts on an F6 keydown that a child widget has already consumed                                                 | src/react/focus/FocusProvider.tsx:194 (onKeyDown)                     |     4 |     1 | medium   |
| D30 | Keyboard focus navigation can move model focus outside the provider's subtree while DOM focus stays where it was             | src/react/focus/FocusProvider.tsx:232 (onKeyDown)                     |     4 |     1 | medium   |
| D31 | A plain flow root reports its panes' rects as if the root sat at the document origin                                         | src/react/focus/useFlowGeometry.ts:33 (measure)                       |     4 |     1 | medium   |
| D32 | Floating handles keep their creation order for stacking after windows are raised, so the order no longer matches the windows | src/react/affordances.tsx:110 (AffordanceLayer)                       |     4 |     1 | medium   |
