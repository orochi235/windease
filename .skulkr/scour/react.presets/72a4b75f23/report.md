# react.presets: saturation

Repeated blind reviews of the area `react.presets` (14 files, 1248 lines) at the frozen commit
`72a4b75f23`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.28, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.17. `skulkr scour report react.presets` rewrites this file from the ledger.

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
|   6 | codex  |        8 |   7 |       35 |  20 |   4 |       76.7 |   41.7 |    27.6% | $0.51 |    $0.09 |     2.3 |
|   7 | codex  |       10 |   5 |       40 |  20 |   9 |       59.0 |   19.0 |    22.6% | $0.59 |    $0.09 |     2.1 |
|   8 | codex  |       10 |   3 |       43 |  20 |   8 |       64.9 |   21.9 |    20.6% | $0.58 |    $0.10 |     2.5 |
|   9 | codex  |       11 |   3 |       46 |  21 |   8 |       70.5 |   24.5 |    19.6% | $0.64 |    $0.10 |     2.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |         9 |       46 |        9.0 |   24.5 |    19.6% |       – |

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
| D23 | Flow-only Zone props are not checked for a required strategy when the zone changes to placed mode            | src/react/presets/zone/Zone.tsx:85 (Zone)                           |     3 |     2 | low      |
| D24 | Promoting a panel remounts its existing content                                                              | src/react/presets/panel/PanelShell.tsx:80 (PanelShell)              |     4 |     1 | medium   |
| D25 | Removing the lock prop leaves the old lock permissions in force                                              | src/react/presets/reconcile.ts:36 (makeReconciler)                  |     4 |     1 | medium   |
| D26 | Click-to-raise keeps using the old parent config                                                             | src/react/presets/shell/PresetShell.tsx:127 (PresetShell)           |     4 |     1 | medium   |
| D27 | A fitted zone clips overflowing content even when unclipped is true                                          | src/react/presets/zone/ZoneShell.tsx:84 (ZoneShell)                 |     5 |     1 | medium   |
| D28 | Flow presets still hit-test drops using the inactive strategy's axis                                         | src/react/presets/shell/PresetShell.tsx:69 (PresetShell)            |     5 |     2 | medium   |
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
| D52 | Removing an empty Panel's container prop throws while its arrange lock is held                               | src/react/presets/panel/Panel.tsx:119 (Panel)                       |     6 |     4 | medium   |
| D53 | Updating a mounted Panel's kind leaves its initial drop-policy identity in the store                         | src/react/presets/panel/Panel.tsx:86 (Panel)                        |     6 |     4 | medium   |
| D54 | A suspended Panel promotion mutates the live store before the render commits                                 | src/react/presets/panel/Panel.tsx:135 (Panel)                       |     6 |     4 | medium   |
| D55 | Stack and split hit-tests can pick a pane behind the one under the cursor                                    | src/react/presets/shell/AbsoluteWrapper.tsx:77 (AbsoluteWrapper)    |     6 |     4 | medium   |
| D56 | An unplaced content-sized Zone hides its own measurement box                                                 | src/react/presets/shell/PresetShell.tsx:238 (PresetShell)           |     6 |     3 | medium   |
| D57 | Element split previews can paint behind the pane they should shade                                           | src/react/presets/shell/SplitPreview.tsx:16 (SplitPreview)          |     6 |     2 | medium   |
| D58 | An auto-pruned declarative Zone leaves a visible shell in the layout                                         | src/react/presets/shell/PresetShell.tsx:119 (PresetShell)           |     6 |     1 | medium   |
| D59 | Switching a flow-only zone to a strategy remounts its panes                                                  | src/react/presets/zone/ZoneShell.tsx:79 (ZoneShell)                 |     7 |     3 | medium   |
| D60 | A non-fitted nested zone breaks direct-child CSS in a flow-only parent zone                                  | src/react/presets/shell/PresetShell.tsx:233 (PresetShell)           |     7 |     2 | medium   |
| D61 | The README flow example uses unbranded panel IDs                                                             | src/react/presets/props.ts:11 (CommonBindingProps)                  |     7 |     1 | low      |
| D62 | Flow presets ignore an explicitly given drop axis                                                            | src/react/presets/shell/PresetShell.tsx:75 (PresetShell)            |     7 |     1 | medium   |
| D63 | A leaf panel can intercept drops meant for its enclosing zone                                                | src/react/presets/shell/PresetShell.tsx:74 (PresetShell)            |     7 |     1 | medium   |
| D64 | A nested Zone that is still registering exposes an empty placement bag                                       | src/react/presets/zone/Zone.tsx:102 (Zone)                          |     8 |     1 | low      |
| D65 | A Zone set to flow explicitly ignores its view and fit props                                                 | src/react/presets/zone/Zone.tsx:158 (Zone)                          |     8 |     2 | medium   |
| D66 | An imperative pane never sees the armed state of its bury gesture                                            | src/react/presets/zone/ZoneShell.tsx:137 (ZoneShell)                |     8 |     1 | low      |
| D67 | Adding a container prop and an arrange lock to a mounted Panel in the same render throws                     | src/react/presets/panel/Panel.tsx:136 (Panel)                       |     9 |     1 | medium   |
| D68 | The README's scrolling Zone clips overflow that its wrapper should scroll                                    | src/react/presets/zone/ZoneShell.tsx:184 (ZoneShell)                |     9 |     1 | medium   |
| D69 | When a child component updates its own order, the update never reaches sibling reconciliation                | src/react/presets/shell/PresetShell.tsx:138 (PresetShell)           |     9 |     1 | medium   |
| D70 | Changing whether a Panel hosts layout remounts its child panes                                               | src/react/presets.tsx:411 (PanelShell)                              |     – |     0 | high     |
| D71 | A Zone switching from CSS flow to a named strategy remounts its panes                                        | src/react/presets.tsx:640 (ZoneShell)                               |     – |     0 | medium   |
| D72 | Render-time pinning rejects a valid index because later JSX siblings have not registered yet                 | src/react/presets.tsx:795 (makeReconciler)                          |     – |     0 | medium   |
| D73 | A root Zone silently ignores a forbidden pinned key in placement instead of rejecting it                     | src/react/presets.tsx:791 (makeReconciler)                          |     – |     0 | low      |
| D74 | Scrolling a CSS-flow Zone leaves its children's focus geometry at the old positions                          | src/react/presets.tsx:928 (PresetShell)                             |     – |     0 | medium   |
| D75 | An imperative pane lacks the warning that releasing its armed seam will close it                             | src/react/presets.tsx:1168 (AbsoluteWrapper)                        |     – |     0 | medium   |
| D76 | Updating a Zone's kind prop changes its CSS chrome while the store keeps the old kind                        | src/react/presets.tsx:735 (ZoneShell)                               |     – |     0 | low      |
| D77 | Changing a Zone's viewport can remount the registered preset panes beneath it                                | src/react/presets.tsx:748 (ZoneShell)                               |     – |     0 | high     |
| D78 | A fitted Zone keeps its CSS grid cell after it is hidden                                                     | src/react/presets.tsx:1023 (PresetShell)                            |     – |     0 | medium   |
| D79 | A preset stays in CSS flow after the store switches it to a registered strategy                              | src/react/presets.tsx:585 (Zone)                                    |     – |     0 | medium   |
| D80 | An invalid placement prop can leave a ghost Panel node in the store                                          | src/react/presets.tsx:325 (Panel)                                   |     – |     0 | medium   |
| D81 | Unlocking and promoting a Panel in the same update throws                                                    | src/react/presets.tsx:366 (Panel)                                   |     – |     0 | medium   |
| D82 | The controlled Panel example in the docs treats an unknown placement value as a typed size                   | src/react/presets.tsx:253 (PanelProps.onPlacementChange)            |     – |     0 | low      |
| D83 | Flow Panels still apply their children's strategy measurement styles                                         | src/react/presets.tsx:416 (PanelShell)                              |     – |     0 | medium   |
| D84 | A fitted Zone marked unclipped still clips its content at the inner shell                                    | src/react/presets.tsx:657 (ZoneShell)                               |     – |     0 | medium   |
| D85 | Removing the container prop leaves the Panel registered as a container in the store                          | src/react/presets.tsx:363 (Panel)                                   |     – |     0 | medium   |
| D86 | Raising a pane on focus changes the DOM order of imperative panes                                            | src/react/presets.tsx:689 (ZoneShell)                               |     – |     0 | medium   |
| D87 | A nested Zone registers in the store before its declared placement is applied                                | src/react/presets.tsx:556 (Zone)                                    |     – |     0 | low      |
| D88 | Natural-sized panels can stay hidden until their content has been measured for the first time                | src/react/presets.tsx:1152 (AbsoluteWrapper)                        |     – |     0 | medium   |
| D89 | Removing a Panel's flow hint leaves its layout strategy disabled                                             | src/react/presets.tsx:340 (Panel)                                   |     – |     0 | medium   |
| D90 | Reordering JSX Panels in a flow Zone changes their order in the store but not on screen                      | src/react/presets.tsx:758 (ZoneShell)                               |     – |     0 | medium   |
| D91 | Declaring a container on a Panel that was promoted imperatively can leave the old strategy active            | src/react/presets.tsx:345 (Panel)                                   |     – |     0 | medium   |
| D92 | Adding a viewport or fit to a mounted Zone can throw on its existing children                                | src/react/presets.tsx:1062 (PresetShell)                            |     – |     0 | high     |
| D93 | Replacing a Zone's frame element leaves its drop target registered on the detached element                   | src/react/presets.tsx:905 (PresetShell)                             |     – |     0 | medium   |
