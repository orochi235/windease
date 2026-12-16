# react.gesture-binding: saturation

Repeated blind reviews of the area `react.gesture-binding` (9 files, 1280 lines) at the frozen commit
`9ba10e819b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: D148 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.15. `skulkr scour report react.gesture-binding` rewrites this file from the ledger.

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
|   5 | codex  |       10 |   8 |       40 |  24 |   6 |       78.4 |   38.4 |    29.2% | $0.53 |    $0.06 |     2.8 |
|   6 | codex  |       12 |   7 |       47 |  27 |  10 |       77.4 |   30.4 |    28.0% | $0.53 |    $0.06 |     2.5 |
|   7 | codex  |       13 |  12 |       59 |  39 |  10 |      124.2 |   65.2 |    37.4% | $0.61 |    $0.06 |     3.0 |
|   8 | codex  |        8 |   3 |       62 |  39 |  13 |      113.2 |   51.2 |    34.9% | $0.53 |    $0.06 |     2.4 |
|   9 | codex  |        9 |   3 |       65 |  39 |  15 |      110.1 |   45.1 |    32.6% | $0.57 |    $0.07 |     2.7 |
|  10 | codex  |       14 |   5 |       70 |  40 |  16 |      115.0 |   45.0 |    30.1% | $0.68 |    $0.07 |     3.6 |
|  11 | codex  |        9 |   2 |       72 |  38 |  18 |      108.5 |   36.5 |    26.7% | $0.58 |    $0.08 |     2.8 |
|  12 | codex  |       12 |   2 |       74 |  38 |  16 |      115.4 |   41.4 |    25.0% | $0.57 |    $0.09 |     3.2 |
|  13 | codex  |       10 |   6 |       80 |  44 |  16 |      135.8 |   55.8 |    28.2% | $0.68 |    $0.09 |     4.7 |
|  14 | codex  |       13 |   5 |       85 |  46 |  19 |      136.7 |   51.7 |    27.9% | $0.66 |    $0.09 |     3.2 |
|  15 | codex  |        7 |   1 |       86 |  45 |  20 |      133.3 |   47.3 |    26.6% | $0.59 |    $0.10 |     3.0 |
|  16 | codex  |       10 |   5 |       91 |  50 |  20 |      149.6 |   58.6 |    28.9% | $0.66 |    $0.10 |     4.2 |
|  17 | codex  |        9 |   6 |       97 |  56 |  20 |      170.8 |   73.8 |    31.5% | $0.52 |    $0.10 |     2.8 |
|  18 | codex  |        7 |   3 |      100 |  57 |  22 |      169.7 |   69.7 |    31.2% | $0.45 |    $0.10 |     2.5 |
|  19 | codex  |       11 |   4 |      104 |  58 |  23 |      173.3 |   69.3 |    30.2% | $0.58 |    $0.10 |     3.3 |
|  20 | codex  |       10 |   4 |      108 |  61 |  24 |      181.6 |   73.6 |    30.8% | $0.64 |    $0.10 |     3.5 |
|  21 | codex  |        8 |   6 |      114 |  67 |  24 |      203.1 |   89.1 |    33.0% | $0.52 |    $0.10 |     3.1 |
|  22 | codex  |       11 |   6 |      120 |  72 |  25 |      219.0 |   99.0 |    34.3% | $0.67 |    $0.10 |     4.0 |
|  23 | codex  |       10 |  10 |      130 |  82 |  25 |      258.6 |  128.6 |    37.5% | $0.67 |    $0.10 |     3.6 |
|  24 | codex  |        8 |   3 |      133 |  80 |  30 |      235.2 |  102.2 |    35.1% | $0.50 |    $0.10 |     2.6 |
|  25 | codex  |       10 |   4 |      137 |  81 |  30 |      242.0 |  105.0 |    34.0% | $0.60 |    $0.10 |     2.9 |
|  26 | codex  |        8 |   3 |      140 |  83 |  30 |      250.4 |  110.4 |    33.8% | $0.57 |    $0.10 |     3.3 |
|  27 | codex  |        7 |   2 |      142 |  83 |  31 |      249.0 |  107.0 |    32.8% | $0.62 |    $0.11 |     3.3 |
|  28 | codex  |        7 |   7 |      149 |  90 |  31 |      275.0 |  126.0 |    34.7% | $0.70 |    $0.11 |     3.7 |
|  29 | codex  |        9 |   6 |      155 |  93 |  34 |      277.8 |  122.8 |    34.6% | $0.63 |    $0.11 |     3.9 |
|  30 | codex  |        8 |   2 |      157 |  91 |  36 |      268.2 |  111.2 |    32.8% | $0.66 |    $0.11 |     3.2 |
|  31 | codex  |       10 |   7 |      164 |  97 |  37 |      287.0 |  123.0 |    33.8% | $0.67 |    $0.11 |     3.6 |
|  32 | codex  |       10 |   5 |      169 | 100 |  37 |      299.9 |  130.9 |    33.7% | $0.74 |    $0.11 |     3.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       27 |       46.3 |   19.3 |    32.8% |       – |
| all sources | Chao2     |        32 |      169 |       32.0 |  130.9 |    33.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id   | defect                                                                                                                        | where                                                                 | first | codex | severity |
|------|-------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------|------:|------:|----------|
| D1   | Removed affordances accumulate for the lifetime of their layer                                                                | src/react/affordances.tsx:110 (AffordanceLayer)                       |     1 |     4 | medium   |
| D2   | A secondary mouse button can reveal a hidden pane                                                                             | src/react/RevealHandle.tsx:129 (RevealHandle)                         |     1 |     4 | medium   |
| D3   | A second pointer can change or take over a reveal gesture                                                                     | src/react/RevealHandle.tsx:168 (RevealHandle)                         |     1 |     4 | medium   |
| D4   | A stale reveal handle can throw after the pane has already been shown                                                         | src/react/RevealHandle.tsx:58 (RevealHandle)                          |     1 |     4 | medium   |
| D5   | Escape ends reveal state but leaves its pointer captured                                                                      | src/react/RevealHandle.tsx:175 (RevealHandle)                         |     1 |     2 | low      |
| D6   | Assistive technology cannot activate a reveal through the button's click action                                               | src/react/RevealHandle.tsx:199 (RevealHandle)                         |     1 |     1 | medium   |
| D7   | A covered floating window's drag band intercepts the front window                                                             | src/react/affordance-hit.ts:74 (hitArea)                              |     1 |     3 | medium   |
| D8   | Inline root positioning and size defeat workspace zoom                                                                        | src/react/Workspace.tsx:281 (WorkspaceRoot)                           |     1 |     3 | medium   |
| D9   | Workspace seams can stay at their old position after a CSS-only move                                                          | src/react/Workspace.tsx:196 (Workspace)                               |     1 |     3 | medium   |
| D10  | An explicit focus move from a child to its ancestor leaves the child focused in the DOM                                       | src/react/focus/domFocusAdapter.ts:28 (createDomFocusAdapter.present) |     1 |     2 | medium   |
| D11  | Focus retry can pull the caret into a replacement store                                                                       | src/react/focus/FocusProvider.tsx:165 (FocusProvider)                 |     1 |     1 | medium   |
| D12  | A committed focus move can be lost when its target mounts afterward                                                           | src/react/focus/FocusProvider.tsx:155 (FocusProvider)                 |     1 |     4 | medium   |
| D13  | Flow geometry stays stale when a flow container scrolls                                                                       | src/react/focus/useFlowGeometry.ts:65 (useFlowGeometry)               |     1 |     4 | medium   |
| D14  | Withheld workspace panes remain keyboard navigation destinations                                                              | src/react/Workspace.tsx:278 (WorkspaceRoot)                           |     1 |     2 | medium   |
| D15  | A focus provider can choose its entry tab stop in another subtree                                                             | src/react/focus/FocusProvider.tsx:180 (FocusProvider)                 |     1 |     1 | medium   |
| D16  | Hidden flow panes leave rects behind even after their nodes are removed                                                       | src/react/focus/useFlowGeometry.ts:37 (useFlowGeometry)               |     1 |     4 | medium   |
| D17  | A nested flow container's view translation disappears from focus geometry                                                     | src/react/focus/useFlowGeometry.ts:35 (useFlowGeometry)               |     1 |     1 | medium   |
| D18  | Workspace throws during server rendering                                                                                      | src/react/Workspace.tsx:159 (Workspace)                               |     2 |     2 | medium   |
| D19  | An icon restore button can intercept clicks meant for the first desktop window                                                | src/react/affordances.tsx:190 (ClickAffordance)                       |     2 |     1 | medium   |
| D20  | Pressing a stale affordance handle can throw before its guarded dispatch                                                      | src/react/affordance-hit.ts:21 (raiseOnPress)                         |     2 |     1 | medium   |
| D21  | Ending one touch clears Workspace's dragging state while another seam is still held                                           | src/react/Workspace.tsx:210 (Workspace)                               |     2 |     1 | low      |
| D22  | Clearing model focus leaves DOM focus on a pane whose keyboard navigation no longer works                                     | src/react/focus/domFocusAdapter.ts:25 (createDomFocusAdapter)         |     2 |     1 | medium   |
| D23  | An imperative blur can be undone by an unrelated store change                                                                 | src/react/focus/FocusProvider.tsx:125 (FocusProvider)                 |     2 |     1 | medium   |
| D24  | The DOM focus adapter rejects wrappers rendered into a same-origin iframe                                                     | src/react/focus/domFocusAdapter.ts:27 (createDomFocusAdapter)         |     2 |     2 | low      |
| D25  | Workspace zoom can leave the only pane tab stop inside a hidden root                                                          | src/react/Workspace.tsx:286 (WorkspaceRoot)                           |     2 |     2 | medium   |
| D26  | A nested workspace hides an ancestor's active resize signal                                                                   | src/react/Workspace.tsx:216 (Workspace)                               |     3 |     1 | low      |
| D27  | Focus already set in the store is never presented to the DOM when the provider mounts                                         | src/react/focus/FocusProvider.tsx:143 (FocusProvider)                 |     3 |     1 | medium   |
| D28  | Clicking an unfocusable nested node fails to focus its enclosing pane                                                         | src/react/focus/FocusProvider.tsx:85 (FocusProvider.onFocusIn)        |     3 |     1 | medium   |
| D29  | FocusProvider acts on an F6 keydown that a child widget has already consumed                                                  | src/react/focus/FocusProvider.tsx:194 (onKeyDown)                     |     4 |     1 | medium   |
| D30  | Keyboard focus navigation can move model focus outside the provider's subtree while DOM focus stays where it was              | src/react/focus/FocusProvider.tsx:232 (onKeyDown)                     |     4 |     1 | medium   |
| D31  | A plain flow root reports its panes' rects as if the root sat at the document origin                                          | src/react/focus/useFlowGeometry.ts:33 (measure)                       |     4 |     1 | medium   |
| D32  | Floating handles keep their creation order for stacking after windows are raised, so the order no longer matches the windows  | src/react/affordances.tsx:110 (AffordanceLayer)                       |     4 |     1 | medium   |
| D33  | Workspace draws a live seam for a root that is not registered                                                                 | src/react/Workspace.tsx:199 (Workspace)                               |     5 |     1 | medium   |
| D34  | Seam and reveal labels keep a pane's old name after it is renamed, because arrangementKey ignores names                       | src/react/Workspace.tsx:131 (arrangementKey)                          |     5 |     2 | low      |
| D35  | When the reveal handle is portaled into an iframe, its gesture listens for release and Escape on the wrong window             | src/react/RevealHandle.tsx:155 (onPointerDown)                        |     5 |     2 | medium   |
| D36  | A flow pane that becomes visible can stay out of resize observation, so its geometry goes stale                               | src/react/focus/useFlowGeometry.ts:76 (useFlowGeometry)               |     5 |     1 | medium   |
| D37  | A navigation override can move model focus into a root that zoom has withheld                                                 | src/react/focus/FocusProvider.tsx:285 (FocusProvider)                 |     5 |     2 | medium   |
| D38  | Turning on desktop resize adds handles that can cover existing title-bar controls                                             | src/react/affordances.tsx:113 (AffordanceLayer)                       |     5 |     1 | medium   |
| D39  | The final reveal movement is checked against the threshold captured at pointerdown, not the current one                       | src/react/RevealHandle.tsx:159 (onPointerDown)                        |     5 |     1 | low      |
| D40  | Disarming one seam clears the armed-pane marker that belongs to another seam                                                  | src/react/affordances.tsx:165 (AffordanceLayer)                       |     5 |     2 | low      |
| D41  | Changing the reveal axis mid-drag applies the release movement to the axis captured at pointerdown                            | src/react/RevealHandle.tsx:159 (RevealHandle)                         |     6 |     1 | low      |
| D42  | Inline display styles keep hidden and withheld workspace roots visible                                                        | src/react/Workspace.tsx:312 (WorkspaceRoot)                           |     6 |     1 | medium   |
| D43  | Click-to-raise acts on a stale mode when the parent config changes during the click                                           | src/react/affordance-hit.ts:98 (clickRaiseHandler)                    |     6 |     1 | low      |
| D44  | Padded grid seams can intercept presses on a frozen column                                                                    | src/react/affordances.tsx:129 (AffordanceLayer)                       |     6 |     1 | medium   |
| D45  | React autofocus can leave DOM focus and model focus on different panes                                                        | src/react/focus/FocusProvider.tsx:81 (FocusProvider)                  |     6 |     1 | medium   |
| D46  | Presenting focus when DOM focus is inside a shadow root steals it from the selected pane's input                              | src/react/focus/domFocusAdapter.ts:37 (createDomFocusAdapter)         |     6 |     1 | medium   |
| D47  | Moving a flow root without resizing it leaves navigation coordinates stale                                                    | src/react/focus/useFlowGeometry.ts:73 (useFlowGeometry)               |     6 |     1 | medium   |
| D48  | Workspace keeps a seam drawn after one of its endpoints becomes a member, because arrangementKey ignores membership           | src/react/Workspace.tsx:131 (arrangementKey)                          |     7 |     4 | medium   |
| D49  | Switching off custom affordances can leave a pane marked for burial                                                           | src/react/affordances.tsx:154 (AffordanceLayer)                       |     7 |     2 | medium   |
| D50  | A clipped seam still passes the full hit padding to its custom renderer                                                       | src/react/affordances.tsx:205 (AffordanceLayer)                       |     7 |     1 | low      |
| D51  | A reveal can commit after the host has locked its seam                                                                        | src/react/RevealHandle.tsx:55 (RevealHandle)                          |     7 |     3 | medium   |
| D52  | In focus-only mode, pressing a handle raises its window without changing focus                                                | src/react/affordance-hit.ts:29 (raiseOnPress)                         |     7 |     1 | medium   |
| D53  | A zoomed workspace root keeps its layout margins                                                                              | src/react/Workspace.tsx:314 (WorkspaceRoot)                           |     7 |     3 | low      |
| D54  | Keyboard rearrangement can move a pane into a withheld workspace root                                                         | src/react/focus/FocusProvider.tsx:284 (FocusProvider)                 |     7 |     3 | medium   |
| D55  | DOM focus restoration can take focus away from an input inside a nonfocusable nested container                                | src/react/focus/domFocusAdapter.ts:57 (createDomFocusAdapter)         |     7 |     5 | medium   |
| D56  | Flow geometry leaves out the offset added by a positioned pane's chrome                                                       | src/react/focus/useFlowGeometry.ts:45 (useFlowGeometry)               |     7 |     3 | medium   |
| D57  | After a fit frame is toggled, flow geometry keeps observing a detached box                                                    | src/react/focus/useFlowGeometry.ts:91 (useFlowGeometry)               |     7 |     2 | medium   |
| D58  | Scrolling an inner workspace scroller moves roots away from their seams                                                       | src/react/Workspace.tsx:227 (Workspace)                               |     7 |     2 | medium   |
| D59  | Replacing the store can leave DOM focus on the previous store's selected pane                                                 | src/react/focus/FocusProvider.tsx:178 (FocusProvider)                 |     7 |     1 | medium   |
| D60  | Dragging a frozen seam drops the write set needed to restore controlled panes when they are hidden                            | src/react/affordances.tsx:191 (AffordanceLayer)                       |     8 |     3 | medium   |
| D61  | A scrolled sticky pane can cover the reveal handle for a hidden pane                                                          | src/react/affordances.tsx:179 (AffordanceLayer)                       |     8 |     1 | low      |
| D62  | F6 does nothing when pressed from a seam before any pane has taken focus                                                      | src/react/focus/FocusProvider.tsx:257 (FocusProvider)                 |     8 |     4 | medium   |
| D63  | A left-opening reveal handle can cover the entire neighboring reveal handle                                                   | src/react/RevealHandle.tsx:220 (RevealHandle)                         |     9 |     3 | medium   |
| D64  | The first keyboard resize on a seam can pull DOM focus off the seam                                                           | src/react/focus/FocusProvider.tsx:191 (FocusProvider)                 |     9 |     3 | medium   |
| D65  | Returning to a pane before the pending focus publishes sends the caret back to the pane just left                             | src/react/focus/FocusProvider.tsx:96 (FocusProvider)                  |     9 |     2 | medium   |
| D66  | Zooming collapses a workspace whose height comes from its roots.                                                              | src/react/Workspace.tsx:313 (WorkspaceRoot)                           |    10 |     2 | medium   |
| D67  | Pressing a separator in a tiled strip raises its pane, which reorders the panes and can remove the separator.                 | src/react/affordance-hit.ts:22 (raiseOnPress)                         |    10 |     1 | medium   |
| D68  | A pane resized to zero keeps the only pane tab stop, so keyboard users cannot reach any pane.                                 | src/react/focus/FocusProvider.tsx:235 (FocusProvider)                 |    10 |     2 | medium   |
| D69  | Flow geometry is not remeasured when a child changes position in its own React commit, so navigation coordinates go stale.    | src/react/focus/useFlowGeometry.ts:86 (useFlowGeometry)               |    10 |     1 | low      |
| D70  | A standalone click affordance ignores the label passed to it.                                                                 | src/react/affordances.tsx:50 (affordanceLabel)                        |    10 |     1 | medium   |
| D71  | Arrow keys perpendicular to a focused separator's axis never trigger focus navigation                                         | src/react/focus/FocusProvider.tsx:297 (onKeyDown)                     |    11 |     1 | medium   |
| D72  | Clearing model focus does not blur a focused SVG control, so it stays focused in the DOM                                      | src/react/focus/domFocusAdapter.ts:48 (createDomFocusAdapter.present) |    11 |     1 | low      |
| D73  | Workspace adds a root's padding and borders on top of the requested seam size, so roots end up larger than requested          | src/react/Workspace.tsx:315 (WorkspaceRoot)                           |    12 |     1 | medium   |
| D74  | Reveal arming keeps using the scale captured at pointerdown after the view's scale changes mid-drag                           | src/react/RevealHandle.tsx:87 (RevealHandle.step)                     |    12 |     1 | low      |
| D75  | Zooming a workspace that has padding or borders makes the workspace taller                                                    | src/react/Workspace.tsx:230 (Workspace)                               |    13 |     3 | medium   |
| D76  | A pending React transition can move a seam that was already committed to a different target                                   | src/react/Workspace.tsx:219 (Workspace)                               |    13 |     1 | medium   |
| D77  | Pressing Shift+Arrow from a nonfocusable node wrapper can rearrange an unrelated pane                                         | src/react/focus/FocusProvider.tsx:285 (FocusProvider)                 |    13 |     2 | medium   |
| D78  | A resize handle in the desktop icon layer can catch clicks meant for a window above it                                        | src/react/affordance-hit.ts:97 (hitArea)                              |    13 |     2 | medium   |
| D79  | An unrelated store change can pull DOM focus away from the workspace toolbar                                                  | src/react/focus/FocusProvider.tsx:194 (FocusProvider)                 |    13 |     1 | medium   |
| D80  | When only one pane can be navigated to, F6 leaves focus inside that pane's editor                                             | src/react/focus/FocusProvider.tsx:333 (FocusProvider)                 |    13 |     1 | low      |
| D81  | Zoom drops the workspace's height floor when the host sets an intrinsic CSS minimum height                                    | src/react/Workspace.tsx:280 (Workspace)                               |    14 |     2 | medium   |
| D82  | A reveal release that arrives after the pane has moved shows the pane in its new parent                                       | src/react/RevealHandle.tsx:65 (RevealHandle)                          |    14 |     1 | medium   |
| D83  | A reveal gesture stays active when pointer capture is lost and the release is never seen                                      | src/react/RevealHandle.tsx:187 (RevealHandle)                         |    14 |     1 | medium   |
| D84  | Workspace reveal still accepts a release after its visible neighbor has been hidden                                           | src/react/Workspace.tsx:268 (Workspace)                               |    14 |     1 | medium   |
| D85  | A reveal scrolled under a sticky pane loses its keyboard action                                                               | src/react/affordances.tsx:242 (AffordanceLayer)                       |    14 |     2 | medium   |
| D86  | During the focus publication dwell, keyboard navigation starts from the previously focused pane rather than the pending one   | src/react/focus/FocusProvider.tsx:267 (onKeyDown)                     |    15 |     1 | medium   |
| D87  | Zoom fixes the workspace at the height it had before zoom, so a responsive workspace stops following later size changes       | src/react/Workspace.tsx:273 (Workspace)                               |    16 |     1 | medium   |
| D88  | A reveal gesture still held when the store is replaced can show a pane in the replacement store                               | src/react/RevealHandle.tsx:137 (RevealHandle)                         |    16 |     1 | medium   |
| D89  | A positioned wrapper around a zoomed root confines it to part of the workspace instead of the whole workspace                 | src/react/Workspace.tsx:361 (WorkspaceRoot)                           |    16 |     1 | medium   |
| D90  | A root resize that changes only its border is not observed, so the workspace seam stays at its old position                   | src/react/Workspace.tsx:252 (Workspace)                               |    16 |     1 | low      |
| D91  | Clipping a grid seam can drop its longest uncovered segment and keep a shorter one                                            | src/react/affordances.tsx:203 (AffordanceLayer)                       |    16 |     1 | low      |
| D92  | An interrupted render can reorder mounted affordance handles                                                                  | src/react/affordances.tsx:154 (AffordanceLayer)                       |    17 |     2 | medium   |
| D93  | Workspace zoom replaces the caller's CSS containment                                                                          | src/react/Workspace.tsx:360 (Workspace)                               |    17 |     4 | medium   |
| D94  | Keyboard reveal discards the user's focus                                                                                     | src/react/RevealHandle.tsx:235 (RevealHandle)                         |    17 |     1 | medium   |
| D95  | A pointer press inside the layout is treated as an outside press when it happens in a shadow root                             | src/react/focus/FocusProvider.tsx:125 (FocusProvider)                 |    17 |     3 | medium   |
| D96  | Flow geometry marks a collapse state that was never measured as explicitly open                                               | src/react/focus/useGeometrySource.ts:106 (useGeometrySource)          |    17 |     2 | medium   |
| D97  | Enabling desktop dragging after resize makes the title grip cover the resize edges                                            | src/react/affordances.tsx:156 (AffordanceLayer)                       |    17 |     1 | medium   |
| D98  | A custom workspace reveal handle cannot reveal its pane through dispatch                                                      | src/react/Workspace.tsx:339 (Workspace)                               |    18 |     1 | medium   |
| D99  | Keyboard navigation runs before React pane handlers get the key, so they cannot consume it                                    | src/react/focus/FocusProvider.tsx:342 (FocusProvider)                 |    18 |     1 | medium   |
| D100 | Replacing a workspace seam can move an active reveal gesture over to a different seam                                         | src/react/RevealHandle.tsx:138 (RevealHandle)                         |    18 |     2 | medium   |
| D101 | If a reveal's commit throws, the workspace stays marked as dragging                                                           | src/react/RevealHandle.tsx:133 (finish)                               |    19 |     1 | low      |
| D102 | A stale strip reveal can still show a pane after its parent has turned off reveal gestures                                    | src/react/affordances.tsx:272 (AffordanceLayer)                       |    19 |     1 | medium   |
| D103 | A zoomed root keeps the translation that positioned it before zoom                                                            | src/react/Workspace.tsx:436 (WorkspaceRoot)                           |    19 |     2 | medium   |
| D104 | A reveal stops showing its armed state when pointer capture is lost                                                           | src/react/RevealHandle.tsx:225 (onPointerMove)                        |    19 |     1 | low      |
| D105 | Ending zoom can restore an intrinsic workspace size that is out of date                                                       | src/react/Workspace.tsx:265 (Workspace)                               |    20 |     1 | medium   |
| D106 | Clearing model focus can blur a control that has no focusable pane owner                                                      | src/react/focus/domFocusAdapter.ts:61 (createDomFocusAdapter.present) |    20 |     1 | medium   |
| D107 | Nested focus providers can change or present each other's focus selection                                                     | src/react/focus/FocusProvider.tsx:94 (FocusProvider)                  |    20 |     1 | medium   |
| D108 | A reveal drag switches units mid-gesture when its captured button becomes covered                                             | src/react/RevealHandle.tsx:95 (RevealHandle.step)                     |    20 |     1 | low      |
| D109 | Keyboard reveal moves focus to an inactive tab instead of the pane it just showed                                             | src/react/RevealHandle.tsx:43 (focusRevealed)                         |    21 |     2 | medium   |
| D110 | Workspace seam measurement clips roots to their CSS parent, so a root that visibly overflows its parent is measured too small | src/react/Workspace.tsx:194 (measure)                                 |    21 |     1 | medium   |
| D111 | When focus lands inside an open shadow root, onFocusIn does not update the model, which stays on the previous pane            | src/react/focus/FocusProvider.tsx:102 (onFocusIn)                     |    21 |     1 | medium   |
| D112 | Measurement cancels out a flow pane's inner scroll offset, so its published position is wrong                                 | src/react/focus/useFlowGeometry.ts:53 (measure)                       |    21 |     1 | medium   |
| D113 | Unmounting the last flow geometry writer deletes the rect that a surviving renderer still owns                                | src/react/focus/useFlowGeometry.ts:118 (observeFlow cleanup)          |    21 |     1 | medium   |
| D114 | Workspace reveal handles at the same position remove each other's pointer targets                                             | src/react/affordances.tsx:257 (AffordanceLayer)                       |    21 |     1 | medium   |
| D115 | Raising a cascaded window on affordance press reorders it, so the cascade moves the window before the drag starts             | src/react/affordance-hit.ts:40 (raiseOnPress)                         |    22 |     1 | medium   |
| D116 | Removing a focused pane's wrapper can leave the layout with no Tab entry point                                                | src/react/focus/FocusProvider.tsx:250 (FocusProvider)                 |    22 |     1 | medium   |
| D117 | Workspace resize writes workspace-space pixels as CSS pixels on a locally scaled root                                         | src/react/Workspace.tsx:524 (WorkspaceRoot)                           |    22 |     1 | medium   |
| D118 | A workspace seam stays interactive over a root that has been clipped out of view                                              | src/react/Workspace.tsx:198 (measure)                                 |    22 |     1 | medium   |
| D119 | Arrow keys pressed in a shadow-hosted editor trigger focus navigation away from the editor                                    | src/react/focus/FocusProvider.tsx:282 (onKeyDown)                     |    22 |     1 | medium   |
| D120 | An active workspace resize gesture can switch to a different root or axis mid-drag                                            | src/react/affordances.tsx:311 (AffordanceLayer)                       |    22 |     1 | medium   |
| D121 | Removing a custom affordance mid-gesture leaves the workspace stuck in resize/dragging mode                                   | src/react/affordances.tsx:178 (AffordanceLayer)                       |    23 |     5 | medium   |
| D122 | Nested renderer focus can enter a pane inside a shadow root but focus restoration cannot reach it there                       | src/react/focus/domFocusAdapter.ts:14 (focusWrapper)                  |    23 |     5 | medium   |
| D123 | Under workspace zoom, F6 cycling stops on a candidate in a withheld root                                                      | src/react/focus/FocusProvider.tsx:351 (FocusProvider)                 |    23 |     1 | medium   |
| D124 | Clicking a pane during its hide dwell puts model focus back on the hidden node                                                | src/react/focus/FocusProvider.tsx:97 (focusFrom)                      |    23 |     1 | medium   |
| D125 | Keyboard reveal loses the caret when the revealed layout needs its viewport before it can be focused                          | src/react/RevealHandle.tsx:86 (revealWithKeyboard)                    |    23 |     1 | medium   |
| D126 | A flow preset inside a placed slot publishes its descendants' rects at the wrong origin                                       | src/react/focus/useFlowGeometry.ts:51 (measure)                       |    23 |     3 | medium   |
| D127 | Workspace zoom measures against a positioned frame, so a root inside it does not get the documented full-workspace bounds     | src/react/Workspace.tsx:115 (measureZoomFrame)                        |    23 |     4 | medium   |
| D128 | A reflected (RTL/mirrored) workspace frame clips its roots against the wrong padding edge                                     | src/react/Workspace.tsx:189 (contentOf)                               |    23 |     2 | low      |
| D129 | Pressing a wrapped strip gutter raises the pane, which reorders the panes before the drag starts                              | src/react/affordance-hit.ts:31 (raiseOnPress)                         |    23 |     1 | medium   |
| D130 | Resize hit padding extends over the adjacent page bar and intercepts its clicks                                               | src/react/affordances.tsx:367 (ClickAffordance)                       |    23 |     3 | medium   |
| D131 | Keyboard reveal can move focus to a child that the reopened layout does not render                                            | src/react/RevealHandle.tsx:38 (focusRevealed)                         |    24 |     2 | medium   |
| D132 | Desktop corner hit padding reaches farther inward than the adjacent edge padding                                              | src/react/affordance-hit.ts:76 (hitArea)                              |    24 |     2 | low      |
| D133 | Clicking outside after a focused wrapper disappears can leave caret restoration armed                                         | src/react/focus/FocusProvider.tsx:127 (FocusProvider)                 |    24 |     1 | low      |
| D134 | A focused collapsed pane keeps the only pane tab stop, so keyboard users cannot reach any pane                                | src/react/focus/FocusProvider.tsx:263 (recompute)                     |    25 |     2 | medium   |
| D135 | F6 can move focus to a pane that has no wrapper in this provider                                                              | src/react/focus/FocusProvider.tsx:353 (onKeyDown)                     |    25 |     1 | medium   |
| D136 | A zoomed root keeps transforms that its CSS class supplies                                                                    | src/react/Workspace.tsx:561 (WorkspaceRoot)                           |    25 |     2 | medium   |
| D137 | A nested store can overwrite another store's focus geometry                                                                   | src/react/focus/useGeometrySource.ts:98 (GeometryProvider)            |    25 |     1 | medium   |
| D138 | Pressing a grid span handle raises the cell, which reorders it before the resize starts                                       | src/react/affordance-hit.ts:33 (raiseOnPress)                         |    26 |     2 | medium   |
| D139 | Workspace measurement clips roots at a nested overflow frame's content edge rather than the edge where it actually clips      | src/react/Workspace.tsx:231 (measure)                                 |    26 |     1 | medium   |
| D140 | When a remount changes only the DOM, the selected pane loses DOM focus and the caret is not restored                          | src/react/focus/FocusProvider.tsx:277 (FocusProvider)                 |    26 |     1 | medium   |
| D141 | A collapsed overflow frame clips a root out of view, but measurement still leaves its workspace seam interactive              | src/react/Workspace.tsx:204 (measure)                                 |    27 |     1 | medium   |
| D142 | Scrolling a clipped workspace pane changes its measured extent, so a small resize drag is applied as a large shrink           | src/react/Workspace.tsx:238 (measure)                                 |    27 |     1 | medium   |
| D143 | Keyboard reveal gives up searching for a focus target before a throttled pane has mounted, so the caret is lost               | src/react/RevealHandle.tsx:78 (revealAndFocus)                        |    28 |     4 | medium   |
| D144 | Clipping a resize edge against a page bar can remove its whole hit target even though part of the edge is still visible       | src/react/affordances.tsx:329 (AffordanceLayer)                       |    28 |     2 | medium   |
| D145 | Adjacent panes with their own overflow frames clip the workspace seam away at the edge they share                             | src/react/Workspace.tsx:307 (affordanceClip)                          |    28 |     2 | medium   |
| D146 | When focus moves between two panes inside the same shadow root, model focus stays on the pane focus left                      | src/react/focus/FocusProvider.tsx:112 (FocusProvider)                 |    28 |     3 | medium   |
| D147 | Directional focus navigation stops at an unavailable DOM pane and never reaches an available pane beyond it                   | src/react/focus/FocusProvider.tsx:381 (FocusProvider)                 |    28 |     2 | medium   |
| D148 | When a custom workspace resize gesture is replaced, the old pane can keep its armed marker                                    | src/react/affordances.tsx:227 (AffordanceLayer)                       |    28 |     5 | medium   |
| D149 | Measurement ignores paint containment, so workspace handles stay over pane content that containment has clipped away          | src/react/Workspace.tsx:235 (measure)                                 |    28 |     1 | low      |
| D150 | Editing keys pressed in a closed-shadow-root editor trigger pane focus navigation                                             | src/react/focus/FocusProvider.tsx:318 (FocusProvider)                 |    29 |     1 | medium   |
| D151 | A fixed-viewport slot inherits scroll offsets from ancestors it does not scroll with, so its placement is offset              | src/react/focus/placement-scroll.ts:18 (placementScroll)              |    29 |     1 | low      |
| D152 | Focus lookup misses pane wrappers assigned into shadow slots                                                                  | src/react/focus/domFocusAdapter.ts:27 (findInFocusScope)              |    29 |     3 | medium   |
| D153 | Under zoom, a root stays clipped by its positioned host frame instead of getting the full workspace bounds                    | src/react/Workspace.tsx:117 (measureZoomFrame)                        |    29 |     1 | medium   |
| D154 | Scrolling an ancestor leaves flow geometry stale until an explicit refresh                                                    | src/react/focus/useFlowGeometry.ts:87 (useFlowGeometry)               |    29 |     2 | medium   |
| D155 | A selected pane that mounts late inside an open shadow root may never receive DOM focus                                       | src/react/focus/FocusProvider.tsx:300 (FocusProvider)                 |    29 |     1 | low      |
| D156 | Scrolling the workspace itself shrinks the measured starting size of a seam drag                                              | src/react/Workspace.tsx:247 (measure)                                 |    30 |     2 | medium   |
| D157 | The first F6 navigation bypasses the store's navigation policy                                                                | src/react/focus/FocusProvider.tsx:391 (onKeyDown)                     |    30 |     1 | medium   |
| D158 | A late callback from a removed custom handle can arm or reactivate the workspace                                              | src/react/affordances.tsx:355 (AffordanceLayer)                       |    31 |     1 | low      |
| D159 | Revealing a workspace without a FocusProvider fails to recover DOM focus when the pane has a focusable descendant             | src/react/RevealHandle.tsx:42 (focusRevealed)                         |    31 |     1 | medium   |
| D160 | A retained custom workspace dispatch can resize the replacement side of a seam                                                | src/react/Workspace.tsx:511 (Workspace)                               |    31 |     1 | medium   |
| D161 | Seam clipping hides a handle beside a visible absolutely positioned root                                                      | src/react/Workspace.tsx:255 (measure)                                 |    31 |     1 | low      |
| D162 | Flow geometry drops the slot inset when the slot is behind a shadow boundary                                                  | src/react/focus/useFlowGeometry.ts:55 (useFlowGeometry)               |    31 |     1 | medium   |
| D163 | A tiled resize handle can intercept clicks meant for the first floating pane above it                                         | src/react/affordance-hit.ts:113 (hitArea)                             |    31 |     1 | medium   |
| D164 | A CSS-hidden pane can take model focus and remove the layout's only tab stop                                                  | src/react/focus/FocusProvider.tsx:48 (visibleFocusWrapper)            |    31 |     2 | medium   |
| D165 | Keyboard reveal can select a descendant for focus while its workspace root is still hidden                                    | src/react/RevealHandle.tsx:42 (focusRevealed)                         |    32 |     1 | medium   |
| D166 | Workspace zoom rounds away fractional intrinsic space when remeasuring                                                        | src/react/Workspace.tsx:439 (Workspace remeasure)                     |    32 |     1 | low      |
| D167 | In a mirrored desktop, resize hit padding extends inward into the window instead of outward                                   | src/react/affordance-hit.ts:81 (hitArea)                              |    32 |     1 | low      |
| D168 | A zoomed root stays clipped by its original scroller instead of getting the full workspace bounds                             | src/react/Workspace.tsx:626 (WorkspaceRoot)                           |    32 |     1 | medium   |
| D169 | An arrow key pressed with a modifier meant for another shortcut can move or rearrange the focused pane                        | src/react/focus/FocusProvider.tsx:334 (FocusProvider onKeyDown)       |    32 |     1 | medium   |
