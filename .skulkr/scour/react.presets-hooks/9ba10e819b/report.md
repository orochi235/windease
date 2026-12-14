# react.presets-hooks: saturation

Repeated blind reviews of the area `react.presets-hooks` (5 files, 1571 lines) at the frozen commit
`9ba10e819b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.28, or 40 occasions have run.
Stopped: D31 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.16. `skulkr scour report react.presets-hooks` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       21 |  21 |       21 |  21 |   0 |          – |      – |        – | $0.28 |    $0.01 |     2.1 |
|   2 | codex  |       21 |   4 |       25 |   7 |  18 |       25.7 |    0.7 |     2.7% | $0.52 |    $0.03 |     2.8 |
|   3 | codex  |       15 |   5 |       30 |  10 |  11 |       33.0 |    3.0 |     8.1% | $0.43 |    $0.04 |     2.0 |
|   4 | codex  |       16 |  13 |       43 |  21 |  12 |       56.8 |   13.8 |    20.3% | $0.57 |    $0.04 |     3.3 |
|   5 | codex  |       12 |   8 |       51 |  26 |  15 |       69.0 |   18.0 |    23.2% | $0.61 |    $0.05 |     3.4 |
|   6 | codex  |       12 |   6 |       57 |  27 |  19 |       73.0 |   16.0 |    21.3% | $0.53 |    $0.05 |     2.8 |
|   7 | codex  |       14 |   5 |       62 |  30 |  16 |       86.1 |   24.1 |    22.5% | $0.60 |    $0.06 |     3.2 |
|   8 | codex  |       14 |   2 |       64 |  23 |  23 |       74.1 |   10.1 |    14.1% | $0.63 |    $0.07 |     3.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       39 |       53.5 |   14.5 |    23.1% |       – |
| all sources | Chao2     |         8 |       64 |        8.0 |   10.1 |    14.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                             | where                                                                                                                 | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Server-rendering a component that uses useNode throws                                                              | src/react/hooks.ts:47 (useNode)                                                                                       |     1 |     3 | medium   |
| D2  | Server-rendering selectors, focus, or activity throws                                                              | src/react/hooks.ts:62 (useNodeSelector), src/react/hooks.ts:89 (useFocusedNode), src/react/hooks.ts:112 (useActivity) |     1 |     3 | medium   |
| D3  | Nested focus geometry can stay at the old origin when an ancestor moves                                            | src/react/focus/usePublishGeometry.ts:57 (usePublishGeometry)                                                         |     1 |     3 | medium   |
| D4  | Root geometry installs viewport listeners without a GeometryProvider                                               | src/react/focus/usePublishGeometry.ts:98 (usePublishGeometry)                                                         |     1 |     1 | low      |
| D5  | A root subtracts its external scroll offset twice from focus geometry                                              | src/react/focus/usePublishGeometry.ts:157 (usePublishGeometry)                                                        |     1 |     2 | medium   |
| D6  | Children of withheld nested containers stay in the keyboard navigation ring                                        | src/react/focus/usePublishGeometry.ts:157 (usePublishGeometry)                                                        |     1 |     2 | medium   |
| D7  | Presets reserve layout space for a turned pane but never rotate it                                                 | src/react/presets.tsx:1116 (AbsoluteWrapper)                                                                          |     1 |     3 | medium   |
| D8  | A Zone pin deferred by its parent's arrange lock can stay unapplied after unlock                                   | src/react/presets.tsx:589 (Zone)                                                                                      |     1 |     3 | medium   |
| D9  | Changing a preset strategy prop leaves the old strategy running                                                    | src/react/presets.tsx:559 (Zone), src/react/presets.tsx:338 (Panel)                                                   |     1 |     4 | medium   |
| D10 | Promoting a mounted Panel to a container throws                                                                    | src/react/presets.tsx:340 (Panel)                                                                                     |     1 |     3 | medium   |
| D11 | A plain flow root publishes child coordinates relative to zero                                                     | src/react/presets.tsx:906 (PresetShell)                                                                               |     1 |     3 | medium   |
| D12 | A CSS-flow container Panel uses the strategy's drop axis                                                           | src/react/presets.tsx:886 (PresetShell)                                                                               |     1 |     4 | medium   |
| D13 | A fitted nested Zone disappears from its parent's drop geometry                                                    | src/react/presets.tsx:1027 (PresetShell)                                                                              |     1 |     2 | medium   |
| D14 | Measuring a flow container hides its direct children from DOM harvests                                             | src/react/presets.tsx:1012 (PresetShell)                                                                              |     1 |     2 | medium   |
| D15 | Enabling content measurement remounts existing pane content                                                        | src/react/presets.tsx:1012 (PresetShell)                                                                              |     1 |     3 | medium   |
| D16 | A Zone drops its title prop under the default kind                                                                 | src/react/presets.tsx:961 (PresetShell)                                                                               |     1 |     2 | low      |
| D17 | A root Zone accepts a placement prop that always throws                                                            | src/react/presets.tsx:770 (makeReconciler)                                                                            |     1 |     2 | medium   |
| D18 | A partially rendered child list can undo declared sibling order                                                    | src/react/presets.tsx:896 (PresetShell)                                                                               |     1 |     1 | medium   |
| D19 | Click-to-raise is missing from preset chrome                                                                       | src/react/presets.tsx:994 (PresetShell)                                                                               |     1 |     2 | medium   |
| D20 | Imperative panes rendered by a Zone cannot receive roving keyboard focus                                           | src/react/presets.tsx:1131 (AbsoluteWrapper)                                                                          |     1 |     2 | medium   |
| D21 | A reordered imperative pane stays visible beneath its drag overlay                                                 | src/react/presets.tsx:696 (ZoneWithLayout)                                                                            |     1 |     2 | medium   |
| D22 | A draggable promoted Panel's children drop out of flow hit-testing                                                 | src/react/presets.tsx:456 (PanelWithLayout)                                                                           |     2 |     1 | medium   |
| D23 | Switching a Zone between flow and placed rendering can throw a duplicate owner error                               | src/react/presets.tsx:593 (Zone)                                                                                      |     2 |     1 | medium   |
| D24 | Removing a Zone's config prop also clears config keys a gesture wrote (e.g. a stack's activeId)                    | src/react/presets.tsx:563 (Zone)                                                                                      |     2 |     2 | medium   |
| D25 | A focusable child that exists only in the store, with no rendered element, can take the keyboard entry point       | src/react/presets.tsx:642 (ZoneWithLayout)                                                                            |     2 |     1 | medium   |
| D26 | Geometry cleanup for a moved child can erase the new rectangle it just published                                   | src/react/focus/usePublishGeometry.ts:173 (usePublishGeometry)                                                        |     3 |     2 | medium   |
| D27 | A pane keeps its old accessible name after its title changes in the store                                          | src/react/presets.tsx:1010 (PresetShell)                                                                              |     3 |     1 | medium   |
| D28 | Imperative children rendered by a Zone never report their natural size                                             | src/react/presets.tsx:704 (ZoneWithLayout)                                                                            |     3 |     2 | medium   |
| D29 | The lock prop's documentation says lock={true} locks hiding, which the code does not do                            | src/react/presets.tsx:140 (CommonBindingProps)                                                                        |     3 |     1 | low      |
| D30 | Toggling fit on a Zone remounts all of its descendants                                                             | src/react/presets.tsx:1027 (PresetShell)                                                                              |     3 |     2 | medium   |
| D31 | Changing whether a Panel hosts layout remounts its child panes                                                     | src/react/presets.tsx:411 (PanelShell)                                                                                |     4 |     5 | high     |
| D32 | A Zone switching from CSS flow to a named strategy remounts its panes                                              | src/react/presets.tsx:640 (ZoneShell)                                                                                 |     4 |     1 | medium   |
| D33 | A panned Zone inside CSS flow applies its pan offset twice in published focus geometry                             | src/react/focus/usePublishGeometry.ts:171 (usePublishGeometry)                                                        |     4 |     3 | medium   |
| D34 | Preset container borders offset drawn children but not their focus geometry                                        | src/react/focus/usePublishGeometry.ts:175 (usePublishGeometry)                                                        |     4 |     2 | medium   |
| D35 | Render-time pinning rejects a valid index because later JSX siblings have not registered yet                       | src/react/presets.tsx:795 (makeReconciler)                                                                            |     4 |     3 | medium   |
| D36 | A root Zone silently ignores a forbidden pinned key in placement instead of rejecting it                           | src/react/presets.tsx:791 (makeReconciler)                                                                            |     4 |     2 | low      |
| D37 | Scrolling a CSS-flow Zone leaves its children's focus geometry at the old positions                                | src/react/presets.tsx:928 (PresetShell)                                                                               |     4 |     2 | medium   |
| D38 | An imperative pane lacks the warning that releasing its armed seam will close it                                   | src/react/presets.tsx:1168 (AbsoluteWrapper)                                                                          |     4 |     3 | medium   |
| D39 | Unmounting one of two root renderers erases the surviving renderer's published origin                              | src/react/focus/usePublishGeometry.ts:86 (usePublishGeometry)                                                         |     4 |     1 | medium   |
| D40 | A root's resize observer stays attached to a detached shell after a frame is added                                 | src/react/focus/usePublishGeometry.ts:126 (usePublishGeometry)                                                        |     4 |     2 | medium   |
| D41 | useNodeSelector's docs understate what an unstable selector snapshot does                                          | src/react/hooks.ts:58 (useNodeSelector)                                                                               |     4 |     3 | medium   |
| D42 | A content-sized preset Panel measures without its own border and loses that space                                  | src/react/measure.tsx:31 (MeasuredContent)                                                                            |     4 |     1 | low      |
| D43 | Updating a Zone's kind prop changes its CSS chrome while the store keeps the old kind                              | src/react/presets.tsx:735 (ZoneShell)                                                                                 |     4 |     1 | low      |
| D44 | Changing a Zone's viewport can remount the registered preset panes beneath it                                      | src/react/presets.tsx:748 (ZoneShell)                                                                                 |     5 |     3 | high     |
| D45 | A fitted Zone keeps its CSS grid cell after it is hidden                                                           | src/react/presets.tsx:1023 (PresetShell)                                                                              |     5 |     2 | medium   |
| D46 | A preset stays in CSS flow after the store switches it to a registered strategy                                    | src/react/presets.tsx:585 (Zone)                                                                                      |     5 |     3 | medium   |
| D47 | An invalid placement prop can leave a ghost Panel node in the store                                                | src/react/presets.tsx:325 (Panel)                                                                                     |     5 |     1 | medium   |
| D48 | Unlocking and promoting a Panel in the same update throws                                                          | src/react/presets.tsx:366 (Panel)                                                                                     |     5 |     1 | medium   |
| D49 | Published focus geometry leaves out the margins of nested Zones                                                    | src/react/focus/usePublishGeometry.ts:175 (usePublishGeometry)                                                        |     5 |     2 | medium   |
| D50 | The controlled Panel example in the docs treats an unknown placement value as a typed size                         | src/react/presets.tsx:253 (PanelProps.onPlacementChange)                                                              |     5 |     1 | low      |
| D51 | Flow Panels still apply their children's strategy measurement styles                                               | src/react/presets.tsx:416 (PanelShell)                                                                                |     5 |     3 | medium   |
| D52 | A fitted Zone marked unclipped still clips its content at the inner shell                                          | src/react/presets.tsx:657 (ZoneShell)                                                                                 |     6 |     2 | medium   |
| D53 | Removing the container prop leaves the Panel registered as a container in the store                                | src/react/presets.tsx:363 (Panel)                                                                                     |     6 |     1 | medium   |
| D54 | The width-measurement box can shrink to the currently assigned width, so it does not report the natural width      | src/react/measure.tsx:39 (MeasuredContent)                                                                            |     6 |     1 | medium   |
| D55 | Keyboard navigation among descendants ignores a container's rotation                                               | src/react/focus/usePublishGeometry.ts:166 (usePublishGeometry)                                                        |     6 |     1 | medium   |
| D56 | Raising a pane on focus changes the DOM order of imperative panes                                                  | src/react/presets.tsx:689 (ZoneShell)                                                                                 |     6 |     1 | medium   |
| D57 | A nested Zone registers in the store before its declared placement is applied                                      | src/react/presets.tsx:556 (Zone)                                                                                      |     6 |     1 | low      |
| D58 | A nested Zone that shares its ancestor's scroll wrapper subtracts that scroll offset twice from its focus geometry | src/react/focus/usePublishGeometry.ts:174 (usePublishGeometry)                                                        |     7 |     2 | medium   |
| D59 | Natural-sized panels can stay hidden until their content has been measured for the first time                      | src/react/presets.tsx:1152 (AbsoluteWrapper)                                                                          |     7 |     2 | medium   |
| D60 | Removing a Panel's flow hint leaves its layout strategy disabled                                                   | src/react/presets.tsx:340 (Panel)                                                                                     |     7 |     2 | medium   |
| D61 | Reordering JSX Panels in a flow Zone changes their order in the store but not on screen                            | src/react/presets.tsx:758 (ZoneShell)                                                                                 |     7 |     1 | medium   |
| D62 | Declaring a container on a Panel that was promoted imperatively can leave the old strategy active                  | src/react/presets.tsx:345 (Panel)                                                                                     |     7 |     1 | medium   |
| D63 | Adding a viewport or fit to a mounted Zone can throw on its existing children                                      | src/react/presets.tsx:1062 (PresetShell)                                                                              |     8 |     1 | high     |
| D64 | Replacing a Zone's frame element leaves its drop target registered on the detached element                         | src/react/presets.tsx:905 (PresetShell)                                                                               |     8 |     1 | medium   |
