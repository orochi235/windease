# react.presets: saturation

Repeated blind reviews of the area `react.presets` (14 files, 1248 lines) at the frozen commit
`72a4b75f23`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.46, or 40 occasions have run.
Stopped: D3 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.20. `skulkr scour report react.presets` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       12 |  12 |       12 |  12 |   0 |          – |      – |        – | $0.35 |    $0.03 |     2.4 |
|   2 | codex  |       13 |   6 |       18 |  11 |   7 |       22.3 |    4.3 |    19.4% | $0.57 |    $0.05 |     3.0 |
|   3 | codex  |       12 |   5 |       23 |  13 |   6 |       32.4 |    9.4 |    24.0% | $0.50 |    $0.06 |     2.3 |
|   4 | codex  |       10 |   3 |       26 |  13 |   7 |       35.1 |    9.1 |    20.4% | $0.46 |    $0.07 |     2.0 |
|   5 | codex  |       12 |   2 |       28 |  14 |   3 |       54.1 |   26.1 |    21.4% | $0.59 |    $0.09 |     3.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       28 |       54.1 |   26.1 |    21.4% |       – |
| all sources | Chao2     |         5 |       28 |        5.0 |   26.1 |    21.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                       | where                                                               | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------|------:|------:|----------|
| D1  | A panel's store capability survives removal of its container prop                                            | src/react/presets/panel/Panel.tsx:119 (Panel)                       |     1 |     2 | medium   |
| D2  | Switching a recursive panel between CSS and strategy layout remounts its child presets                       | src/react/presets/panel/PanelShell.tsx:53 (PanelShell)              |     1 |     4 | medium   |
| D3  | Adding a viewport or fit frame remounts the zone subtree                                                     | src/react/presets/zone/ZoneShell.tsx:177 (ZoneShell)                |     1 |     5 | medium   |
| D4  | A numeric preset pin can throw before the siblings that make its slot valid register                         | src/react/presets/reconcile.ts:37 (makeReconciler)                  |     1 |     4 | medium   |
| D5  | An imperative strategy switch can leave a zone or recursive panel stuck in CSS layout                        | src/react/presets/zone/Zone.tsx:123 (Zone)                          |     1 |     5 | medium   |
| D6  | A CSS-laid-out preset keeps stale drop intent options after a store config update                            | src/react/presets/shell/PresetShell.tsx:64 (PresetShell)            |     1 |     3 | medium   |
| D7  | Toggling draggable replaces the panel's content subtree                                                      | src/react/presets/panel/PanelShell.tsx:94 (PanelShell)              |     1 |     3 | medium   |
| D8  | The element split preview ignores a sticky pane's visible position                                           | src/react/presets/shell/SplitPreview.tsx:14 (SplitPreview)          |     1 |     3 | medium   |
| D9  | A root zone silently accepts the reserved placement.pinned key                                               | src/react/presets/reconcile.ts:33 (makeReconciler)                  |     1 |     3 | low      |
| D10 | A panel's first container declaration ignores an existing capability's different strategy                    | src/react/presets/panel/Panel.tsx:97 (Panel)                        |     1 |     3 | medium   |
| D11 | Changing a zone's kind updates its CSS class while the store keeps its original kind                         | src/react/presets/zone/Zone.tsx:133 (Zone)                          |     1 |     2 | low      |
| D12 | A pending React render can replace a committed panel's placement handler                                     | src/react/presets/layout-hooks.ts:13 (usePlacementControl)          |     1 |     1 | medium   |
| D13 | An acceptsDrops zone can keep its drop target attached to a detached element                                 | src/react/presets/shell/PresetShell.tsx:67 (PresetShell)            |     2 |     1 | medium   |
| D14 | A container panel keeps using flow layout after its flow prop is removed                                     | src/react/presets/panel/Panel.tsx:95 (Panel)                        |     2 |     3 | medium   |
| D15 | An overflowing measured preset can alternate between its viewport size and its content size                  | src/react/presets/panel/PanelShell.tsx:71 (PanelShell)              |     2 |     1 | medium   |
| D16 | The onPlacementChange docs tell callers to omit the prop that applies the placement result                   | src/react/presets/panel/Panel.tsx:36 (PanelProps.onPlacementChange) |     2 |     1 | low      |
| D17 | A hidden fitted root zone still takes up space in its frame                                                  | src/react/presets/shell/PresetShell.tsx:228 (PresetShell)           |     2 |     3 | medium   |
| D18 | A stack preset laid out by CSS refuses drops as if it were drawing tabs                                      | src/react/presets/shell/PresetShell.tsx:70 (PresetShell)            |     2 |     1 | medium   |
| D19 | Adding a container prop in the same render that unlocks a Panel throws during render                         | src/react/presets/panel/Panel.tsx:122 (Panel)                       |     3 |     1 | medium   |
| D20 | Content-sized panes in an imperatively laid-out zone never receive their first placement                     | src/react/presets/zone/ZoneShell.tsx:120 (ZoneShell)                |     3 |     2 | medium   |
| D21 | Presets ignore supplied placements when a custom LayoutScope omits its mode                                  | src/react/presets/shell/PresetShell.tsx:183 (PresetShell)           |     3 |     1 | medium   |
| D22 | Setting a Panel's container to flow still installs strategy measurement boxes                                | src/react/presets/panel/PanelShell.tsx:58 (PanelShell)              |     3 |     1 | medium   |
| D23 | Flow-only Zone props are not checked for a required strategy when the zone changes to placed mode            | src/react/presets/zone/Zone.tsx:85 (Zone)                           |     3 |     1 | low      |
| D24 | Promoting a panel remounts its existing content                                                              | src/react/presets/panel/PanelShell.tsx:80 (PanelShell)              |     4 |     1 | medium   |
| D25 | Removing the lock prop leaves the old lock permissions in force                                              | src/react/presets/reconcile.ts:36 (makeReconciler)                  |     4 |     1 | medium   |
| D26 | Click-to-raise keeps using the old parent config                                                             | src/react/presets/shell/PresetShell.tsx:127 (PresetShell)           |     4 |     1 | medium   |
| D27 | A fitted zone clips overflowing content even when unclipped is true                                          | src/react/presets/zone/ZoneShell.tsx:84 (ZoneShell)                 |     5 |     1 | medium   |
| D28 | Flow presets still hit-test drops using the inactive strategy's axis                                         | src/react/presets/shell/PresetShell.tsx:69 (PresetShell)            |     5 |     1 | medium   |
| D29 | Presets reserve layout space for a turned pane but never rotate it                                           | src/react/presets.tsx:1116 (AbsoluteWrapper)                        |     – |     0 | medium   |
| D30 | A Zone pin deferred by its parent's arrange lock can stay unapplied after unlock                             | src/react/presets.tsx:589 (Zone)                                    |     – |     0 | medium   |
| D31 | Changing a preset strategy prop leaves the old strategy running                                              | src/react/presets.tsx:559 (Zone), src/react/presets.tsx:338 (Panel) |     – |     0 | medium   |
| D32 | Promoting a mounted Panel to a container throws                                                              | src/react/presets.tsx:340 (Panel)                                   |     – |     0 | medium   |
| D33 | A plain flow root publishes child coordinates relative to zero                                               | src/react/presets.tsx:906 (PresetShell)                             |     – |     0 | medium   |
| D34 | A CSS-flow container Panel uses the strategy's drop axis                                                     | src/react/presets.tsx:886 (PresetShell)                             |     – |     0 | medium   |
| D35 | A fitted nested Zone disappears from its parent's drop geometry                                              | src/react/presets.tsx:1027 (PresetShell)                            |     – |     0 | medium   |
| D36 | Measuring a flow container hides its direct children from DOM harvests                                       | src/react/presets.tsx:1012 (PresetShell)                            |     – |     0 | medium   |
| D37 | Enabling content measurement remounts existing pane content                                                  | src/react/presets.tsx:1012 (PresetShell)                            |     – |     0 | medium   |
| D38 | A Zone drops its title prop under the default kind                                                           | src/react/presets.tsx:961 (PresetShell)                             |     – |     0 | low      |
| D39 | A root Zone accepts a placement prop that always throws                                                      | src/react/presets.tsx:770 (makeReconciler)                          |     – |     0 | medium   |
| D40 | A partially rendered child list can undo declared sibling order                                              | src/react/presets.tsx:896 (PresetShell)                             |     – |     0 | medium   |
| D41 | Click-to-raise is missing from preset chrome                                                                 | src/react/presets.tsx:994 (PresetShell)                             |     – |     0 | medium   |
| D42 | Imperative panes rendered by a Zone cannot receive roving keyboard focus                                     | src/react/presets.tsx:1131 (AbsoluteWrapper)                        |     – |     0 | medium   |
| D43 | A reordered imperative pane stays visible beneath its drag overlay                                           | src/react/presets.tsx:696 (ZoneWithLayout)                          |     – |     0 | medium   |
| D44 | A draggable promoted Panel's children drop out of flow hit-testing                                           | src/react/presets.tsx:456 (PanelWithLayout)                         |     – |     0 | medium   |
| D45 | Switching a Zone between flow and placed rendering can throw a duplicate owner error                         | src/react/presets.tsx:593 (Zone)                                    |     – |     0 | medium   |
| D46 | Removing a Zone's config prop also clears config keys a gesture wrote (e.g. a stack's activeId)              | src/react/presets.tsx:563 (Zone)                                    |     – |     0 | medium   |
| D47 | A focusable child that exists only in the store, with no rendered element, can take the keyboard entry point | src/react/presets.tsx:642 (ZoneWithLayout)                          |     – |     0 | medium   |
| D48 | A pane keeps its old accessible name after its title changes in the store                                    | src/react/presets.tsx:1010 (PresetShell)                            |     – |     0 | medium   |
| D49 | Imperative children rendered by a Zone never report their natural size                                       | src/react/presets.tsx:704 (ZoneWithLayout)                          |     – |     0 | medium   |
| D50 | The lock prop's documentation says lock={true} locks hiding, which the code does not do                      | src/react/presets.tsx:140 (CommonBindingProps)                      |     – |     0 | low      |
| D51 | Toggling fit on a Zone remounts all of its descendants                                                       | src/react/presets.tsx:1027 (PresetShell)                            |     – |     0 | medium   |
