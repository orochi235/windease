# react.presets-hooks: saturation

Repeated blind reviews of the area `react.presets-hooks` (5 files, 1571 lines) at the frozen commit
`9ba10e819b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.69, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (8.1%). The next defect should cost about $0.26. `skulkr scour report react.presets-hooks` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       21 |  21 |       21 |  21 |   0 |          – |      – |        – | $0.28 |    $0.01 |     2.1 |
|   2 | codex  |       21 |   4 |       25 |   7 |  18 |       25.7 |    0.7 |     2.7% | $0.52 |    $0.03 |     2.8 |
|   3 | codex  |       15 |   5 |       30 |  10 |  11 |       33.0 |    3.0 |     8.1% | $0.43 |    $0.04 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       30 |       33.0 |    3.0 |     8.1% |       – |
| all sources | Chao2     |         3 |       30 |        3.0 |    3.0 |     8.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                       | where                                                                                                                 | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Server-rendering a component that uses useNode throws                                                        | src/react/hooks.ts:47 (useNode)                                                                                       |     1 |     3 | medium   |
| D2  | Server-rendering selectors, focus, or activity throws                                                        | src/react/hooks.ts:62 (useNodeSelector), src/react/hooks.ts:89 (useFocusedNode), src/react/hooks.ts:112 (useActivity) |     1 |     3 | medium   |
| D3  | Nested focus geometry can stay at the old origin when an ancestor moves                                      | src/react/focus/usePublishGeometry.ts:57 (usePublishGeometry)                                                         |     1 |     3 | medium   |
| D4  | Root geometry installs viewport listeners without a GeometryProvider                                         | src/react/focus/usePublishGeometry.ts:98 (usePublishGeometry)                                                         |     1 |     1 | low      |
| D5  | A root subtracts its external scroll offset twice from focus geometry                                        | src/react/focus/usePublishGeometry.ts:157 (usePublishGeometry)                                                        |     1 |     2 | medium   |
| D6  | Children of withheld nested containers stay in the keyboard navigation ring                                  | src/react/focus/usePublishGeometry.ts:157 (usePublishGeometry)                                                        |     1 |     2 | medium   |
| D7  | Presets reserve layout space for a turned pane but never rotate it                                           | src/react/presets.tsx:1116 (AbsoluteWrapper)                                                                          |     1 |     3 | medium   |
| D8  | A Zone pin deferred by its parent's arrange lock can stay unapplied after unlock                             | src/react/presets.tsx:589 (Zone)                                                                                      |     1 |     3 | medium   |
| D9  | Changing a preset strategy prop leaves the old strategy running                                              | src/react/presets.tsx:559 (Zone), src/react/presets.tsx:338 (Panel)                                                   |     1 |     3 | medium   |
| D10 | Promoting a mounted Panel to a container throws                                                              | src/react/presets.tsx:340 (Panel)                                                                                     |     1 |     3 | medium   |
| D11 | A plain flow root publishes child coordinates relative to zero                                               | src/react/presets.tsx:906 (PresetShell)                                                                               |     1 |     3 | medium   |
| D12 | A CSS-flow container Panel uses the strategy's drop axis                                                     | src/react/presets.tsx:886 (PresetShell)                                                                               |     1 |     2 | medium   |
| D13 | A fitted nested Zone disappears from its parent's drop geometry                                              | src/react/presets.tsx:1027 (PresetShell)                                                                              |     1 |     2 | medium   |
| D14 | Measuring a flow container hides its direct children from DOM harvests                                       | src/react/presets.tsx:1012 (PresetShell)                                                                              |     1 |     2 | medium   |
| D15 | Enabling content measurement remounts existing pane content                                                  | src/react/presets.tsx:1012 (PresetShell)                                                                              |     1 |     3 | medium   |
| D16 | A Zone drops its title prop under the default kind                                                           | src/react/presets.tsx:961 (PresetShell)                                                                               |     1 |     2 | low      |
| D17 | A root Zone accepts a placement prop that always throws                                                      | src/react/presets.tsx:770 (makeReconciler)                                                                            |     1 |     2 | medium   |
| D18 | A partially rendered child list can undo declared sibling order                                              | src/react/presets.tsx:896 (PresetShell)                                                                               |     1 |     1 | medium   |
| D19 | Click-to-raise is missing from preset chrome                                                                 | src/react/presets.tsx:994 (PresetShell)                                                                               |     1 |     2 | medium   |
| D20 | Imperative panes rendered by a Zone cannot receive roving keyboard focus                                     | src/react/presets.tsx:1131 (AbsoluteWrapper)                                                                          |     1 |     2 | medium   |
| D21 | A reordered imperative pane stays visible beneath its drag overlay                                           | src/react/presets.tsx:696 (ZoneWithLayout)                                                                            |     1 |     2 | medium   |
| D22 | A draggable promoted Panel's children drop out of flow hit-testing                                           | src/react/presets.tsx:456 (PanelWithLayout)                                                                           |     2 |     1 | medium   |
| D23 | Switching a Zone between flow and placed rendering can throw a duplicate owner error                         | src/react/presets.tsx:593 (Zone)                                                                                      |     2 |     1 | medium   |
| D24 | Removing a Zone's config prop also clears config keys a gesture wrote (e.g. a stack's activeId)              | src/react/presets.tsx:563 (Zone)                                                                                      |     2 |     2 | medium   |
| D25 | A focusable child that exists only in the store, with no rendered element, can take the keyboard entry point | src/react/presets.tsx:642 (ZoneWithLayout)                                                                            |     2 |     1 | medium   |
| D26 | Geometry cleanup for a moved child can erase the new rectangle it just published                             | src/react/focus/usePublishGeometry.ts:173 (usePublishGeometry)                                                        |     3 |     1 | medium   |
| D27 | A pane keeps its old accessible name after its title changes in the store                                    | src/react/presets.tsx:1010 (PresetShell)                                                                              |     3 |     1 | medium   |
| D28 | Imperative children rendered by a Zone never report their natural size                                       | src/react/presets.tsx:704 (ZoneWithLayout)                                                                            |     3 |     1 | medium   |
| D29 | The lock prop's documentation says lock={true} locks hiding, which the code does not do                      | src/react/presets.tsx:140 (CommonBindingProps)                                                                        |     3 |     1 | low      |
| D30 | Toggling fit on a Zone remounts all of its descendants                                                       | src/react/presets.tsx:1027 (PresetShell)                                                                              |     3 |     1 | medium   |
