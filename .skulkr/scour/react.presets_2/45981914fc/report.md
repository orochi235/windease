# react.presets_2: saturation

Repeated blind reviews of the area `react.presets_2` (6 files, 1033 lines) at the frozen commit
`45981914fc`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D92 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.32. `skulkr scour report react.presets_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        4 |   4 |        4 |   4 |   0 |          – |      – |        – | $0.72 |    $0.18 |     3.9 |
|   2 | codex  |        4 |   3 |        7 |   6 |   1 |       10.8 |    3.8 |    56.3% | $0.73 |    $0.21 |     4.3 |
|   3 | codex  |        4 |   0 |        7 |   3 |   3 |        8.0 |    1.0 |    12.5% | $0.62 |    $0.30 |     3.2 |
|   4 | codex  |        3 |   0 |        7 |   3 |   1 |        8.1 |    1.1 |    16.4% | $0.56 |    $0.38 |     3.3 |
|   5 | codex  |        5 |   4 |       11 |   7 |   1 |       19.4 |    8.4 |    32.7% | $0.64 |    $0.30 |     3.6 |
|   6 | codex  |        3 |   1 |       12 |   7 |   2 |       22.2 |   10.2 |    27.3% | $0.70 |    $0.33 |     4.2 |
|   7 | codex  |        3 |   3 |       15 |  10 |   2 |       36.4 |   21.4 |    36.1% | $0.55 |    $0.30 |     2.9 |
|   8 | codex  |        5 |   4 |       19 |  13 |   3 |       43.6 |   24.6 |    39.3% | $0.71 |    $0.28 |     3.7 |
|   9 | codex  |        3 |   1 |       20 |  13 |   3 |       45.0 |   25.0 |    36.1% | $0.52 |    $0.29 |     2.9 |
|  10 | codex  |        2 |   0 |       20 |  12 |   4 |       36.2 |   16.2 |    31.0% | $0.66 |    $0.32 |     3.3 |
|  11 | codex  |        3 |   1 |       21 |  13 |   3 |       46.6 |   25.6 |    31.9% | $0.61 |    $0.33 |     3.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |        9 |       15.0 |    6.0 |    34.6% |       – |
| all sources | Chao2     |        39 |       69 |       11.0 |   81.9 |    35.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id   | defect                                                                                                         | where                                                                                            | first | codex | severity |
|------|----------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1   | Adding a viewport or fit frame remounts the zone subtree                                                       | src/react/presets/zone/ZoneShell.tsx:177 (ZoneShell)                                             |     – |     0 | medium   |
| D2   | An imperative strategy switch can leave a zone or recursive panel stuck in CSS layout                          | src/react/presets/zone/Zone.tsx:123 (Zone)                                                       |     – |     0 | medium   |
| D3   | A CSS-laid-out preset keeps stale drop intent options after a store config update                              | src/react/presets/shell/PresetShell.tsx:64 (PresetShell)                                         |     – |     0 | medium   |
| D4   | The element split preview ignores a sticky pane's visible position                                             | src/react/presets/shell/SplitPreview.tsx:14 (SplitPreview)                                       |     – |     0 | medium   |
| D5   | Changing a zone's kind updates its CSS class while the store keeps its original kind                           | src/react/presets/zone/Zone.tsx:133 (Zone)                                                       |     – |     0 | low      |
| D6   | An acceptsDrops zone can keep its drop target attached to a detached element                                   | src/react/presets/shell/PresetShell.tsx:67 (PresetShell)                                         |     – |     0 | medium   |
| D7   | A hidden fitted root zone still takes up space in its frame                                                    | src/react/presets/shell/PresetShell.tsx:228 (PresetShell)                                        |     – |     0 | medium   |
| D8   | A stack preset laid out by CSS refuses drops as if it were drawing tabs                                        | src/react/presets/shell/PresetShell.tsx:70 (PresetShell)                                         |     – |     0 | medium   |
| D9   | Content-sized panes in an imperatively laid-out zone never receive their first placement                       | src/react/presets/zone/ZoneShell.tsx:120 (ZoneShell)                                             |     – |     0 | medium   |
| D10  | Presets ignore supplied placements when a custom LayoutScope omits its mode                                    | src/react/presets/shell/PresetShell.tsx:183 (PresetShell)                                        |     – |     0 | medium   |
| D11  | Flow-only Zone props are not checked for a required strategy when the zone changes to placed mode              | src/react/presets/zone/Zone.tsx:85 (Zone)                                                        |     – |     0 | low      |
| D12  | Click-to-raise keeps using the old parent config                                                               | src/react/presets/shell/PresetShell.tsx:127 (PresetShell)                                        |     – |     0 | medium   |
| D13  | A fitted zone clips overflowing content even when unclipped is true                                            | src/react/presets/zone/ZoneShell.tsx:84 (ZoneShell)                                              |     – |     0 | medium   |
| D14  | Flow presets still hit-test drops using the inactive strategy's axis                                           | src/react/presets/shell/PresetShell.tsx:69 (PresetShell)                                         |     – |     0 | medium   |
| D15  | An unplaced content-sized Zone hides its own measurement box                                                   | src/react/presets/shell/PresetShell.tsx:238 (PresetShell)                                        |     – |     0 | medium   |
| D16  | Element split previews can paint behind the pane they should shade                                             | src/react/presets/shell/SplitPreview.tsx:16 (SplitPreview)                                       |     – |     0 | medium   |
| D17  | An auto-pruned declarative Zone leaves a visible shell in the layout                                           | src/react/presets/shell/PresetShell.tsx:119 (PresetShell)                                        |     – |     0 | medium   |
| D18  | Switching a flow-only zone to a strategy remounts its panes                                                    | src/react/presets/zone/ZoneShell.tsx:79 (ZoneShell)                                              |     – |     0 | medium   |
| D19  | A non-fitted nested zone breaks direct-child CSS in a flow-only parent zone                                    | src/react/presets/shell/PresetShell.tsx:233 (PresetShell)                                        |     – |     0 | medium   |
| D20  | Flow presets ignore an explicitly given drop axis                                                              | src/react/presets/shell/PresetShell.tsx:75 (PresetShell)                                         |     – |     0 | medium   |
| D21  | A leaf panel can intercept drops meant for its enclosing zone                                                  | src/react/presets/shell/PresetShell.tsx:74 (PresetShell)                                         |     – |     0 | medium   |
| D22  | A nested Zone that is still registering exposes an empty placement bag                                         | src/react/presets/zone/Zone.tsx:102 (Zone)                                                       |     – |     0 | low      |
| D23  | A Zone set to flow explicitly ignores its view and fit props                                                   | src/react/presets/zone/Zone.tsx:158 (Zone)                                                       |     – |     0 | medium   |
| D24  | An imperative pane never sees the armed state of its bury gesture                                              | src/react/presets/zone/ZoneShell.tsx:137 (ZoneShell)                                             |     – |     0 | low      |
| D25  | The README's scrolling Zone clips overflow that its wrapper should scroll                                      | src/react/presets/zone/ZoneShell.tsx:184 (ZoneShell)                                             |     – |     0 | medium   |
| D26  | When a child component updates its own order, the update never reaches sibling reconciliation                  | src/react/presets/shell/PresetShell.tsx:138 (PresetShell)                                        |     – |     0 | medium   |
| D27  | Switching a Zone to flow unmounts children supplied through renderImperative                                   | src/react/presets/zone/ZoneShell.tsx:164 (ZoneShell)                                             |     – |     0 | medium   |
| D28  | A Zone applies fitted CSS even when it has no viewport to fit                                                  | src/react/presets/zone/ZoneShell.tsx:113 (ZoneShell)                                             |     – |     0 | medium   |
| D29  | A nested Zone loses its pan offset in focus geometry after the store switches it to flow                       | src/react/presets/zone/ZoneShell.tsx:219 (ZoneShell), src/react/presets/zone/Zone.tsx:163 (Zone) |     – |     0 | medium   |
| D30  | A flow Zone mounts its imperative content invisibly for a measurement that flow layout never uses              | src/react/presets/zone/ZoneShell.tsx:167 (ZoneShell)                                             |     – |     0 | low      |
| D31  | A tab that exists only in the store loses its mounted state each time another tab becomes active               | src/react/presets/zone/ZoneShell.tsx:168 (ZoneShell)                                             |     – |     0 | medium   |
| D32  | After a reorder, placed grid presets hit-test drop insertion against the old DOM order                         | src/react/presets/shell/PresetShell.tsx:82 (PresetShell)                                         |     – |     0 | medium   |
| D33  | The README child-order example mounts a Zone that throws in strategy validation                                | src/react/presets/zone/Zone.tsx:87 (Zone validateStrategy)                                       |     – |     0 | low      |
| D34  | Zone's prop type lets placed mode omit the required strategy, so the error only surfaces at runtime            | src/react/presets/zone/Zone.tsx:23 (ZoneProps)                                                   |     – |     0 | low      |
| D35  | An imperative editor that was withheld on the first render remounts, losing its state, when it is later hidden | src/react/presets/zone/ZoneShell.tsx:158 (ZoneShell)                                             |     – |     0 | medium   |
| D36  | Changing an imperative pane's content-sizing hint remounts its editor, losing its state                        | src/react/presets/zone/ZoneShell.tsx:200 (ZoneShell)                                             |     – |     0 | medium   |
| D37  | A retained preset whose node was destroyed still renders, or tries an illegal lifecycle transition             | src/react/presets/shell/PresetShell.tsx:148 (PresetShell)                                        |     – |     0 | medium   |
| D38  | A plain flow Zone reverts the keyboard reorder that flow layouts advertise                                     | src/react/presets/shell/PresetShell.tsx:194 (PresetShell)                                        |     – |     0 | medium   |
| D39  | In a flow Zone with explicit sorting, a focus raise is undone immediately                                      | src/react/presets/shell/PresetShell.tsx:197 (PresetShell)                                        |     – |     0 | medium   |
| D40  | A draggable panel keeps claiming touch scrolling (touch-action) even while its drag is locked                  | src/react/presets/shell/PresetShell.tsx:254 (PresetShell)                                        |     – |     0 | medium   |
| D41  | A Zone publishes focus geometry for a JSX pane that renders outside that Zone                                  | src/react/presets/zone/ZoneShell.tsx:170 (ZoneShell)                                             |     – |     0 | medium   |
| D42  | Live drop preview treats undrawn slots as valid split targets                                                  | src/react/presets/zone/ZoneShell.tsx:249 (ZoneShell)                                             |     – |     0 | medium   |
| D43  | A Zone reports an unknown placement status for panes it deliberately leaves undrawn                            | src/react/presets/zone/ZoneShell.tsx:152 (ZoneShell)                                             |     – |     0 | medium   |
| D44  | Custom Zone sort functions are not re-run when imperative or pinned children change                            | src/react/presets/shell/PresetShell.tsx:213 (PresetShell)                                        |     – |     0 | medium   |
| D45  | Plain flow zones do not re-render imperative children in their new order after a store reorder                 | src/react/presets/shell/imperative-children.tsx:32 (useImperativeChildren)                       |     – |     0 | medium   |
| D46  | In a preserveStoreOrder zone, a change to the JSX children moves a pane that was raised earlier                | src/react/presets/shell/PresetShell.tsx:231 (PresetShell)                                        |     – |     0 | medium   |
| D47  | CSS flow drop hit-testing can use the inactive strategy's axis                                                 | src/react/presets/shell/PresetShell.tsx:96 (PresetShell)                                         |     – |     0 | medium   |
| D48  | Children waiting for a locked panel's promotion render before their nodes exist in the store                   | src/react/presets/shell/PresetShell.tsx:160 (PresetShell)                                        |     – |     0 | medium   |
| D49  | A Zone pin deferred by its parent's arrange lock can stay unapplied after unlock                               | src/react/presets.tsx:589 (Zone)                                                                 |     – |     0 | medium   |
| D50  | Changing a preset strategy prop leaves the old strategy running                                                | src/react/presets.tsx:559 (Zone), src/react/presets.tsx:338 (Panel)                              |     – |     0 | medium   |
| D51  | A plain flow root publishes child coordinates relative to zero                                                 | src/react/presets.tsx:906 (PresetShell)                                                          |     – |     0 | medium   |
| D52  | A CSS-flow container Panel uses the strategy's drop axis                                                       | src/react/presets.tsx:886 (PresetShell)                                                          |     – |     0 | medium   |
| D53  | A fitted nested Zone disappears from its parent's drop geometry                                                | src/react/presets.tsx:1027 (PresetShell)                                                         |     – |     0 | medium   |
| D54  | Measuring a flow container hides its direct children from DOM harvests                                         | src/react/presets.tsx:1012 (PresetShell)                                                         |     – |     0 | medium   |
| D55  | Enabling content measurement remounts existing pane content                                                    | src/react/presets.tsx:1012 (PresetShell)                                                         |     – |     0 | medium   |
| D56  | A Zone drops its title prop under the default kind                                                             | src/react/presets.tsx:961 (PresetShell)                                                          |     – |     0 | low      |
| D57  | A partially rendered child list can undo declared sibling order                                                | src/react/presets.tsx:896 (PresetShell)                                                          |     – |     0 | medium   |
| D58  | Click-to-raise is missing from preset chrome                                                                   | src/react/presets.tsx:994 (PresetShell)                                                          |     – |     0 | medium   |
| D59  | A reordered imperative pane stays visible beneath its drag overlay                                             | src/react/presets.tsx:696 (ZoneWithLayout)                                                       |     – |     0 | medium   |
| D60  | A draggable promoted Panel's children drop out of flow hit-testing                                             | src/react/presets.tsx:456 (PanelWithLayout)                                                      |     – |     0 | medium   |
| D61  | Switching a Zone between flow and placed rendering can throw a duplicate owner error                           | src/react/presets.tsx:593 (Zone)                                                                 |     – |     0 | medium   |
| D62  | Removing a Zone's config prop also clears config keys a gesture wrote (e.g. a stack's activeId)                | src/react/presets.tsx:563 (Zone)                                                                 |     – |     0 | medium   |
| D63  | A focusable child that exists only in the store, with no rendered element, can take the keyboard entry point   | src/react/presets.tsx:642 (ZoneWithLayout)                                                       |     – |     0 | medium   |
| D64  | A pane keeps its old accessible name after its title changes in the store                                      | src/react/presets.tsx:1010 (PresetShell)                                                         |     – |     0 | medium   |
| D65  | Imperative children rendered by a Zone never report their natural size                                         | src/react/presets.tsx:704 (ZoneWithLayout)                                                       |     – |     0 | medium   |
| D66  | Toggling fit on a Zone remounts all of its descendants                                                         | src/react/presets.tsx:1027 (PresetShell)                                                         |     – |     0 | medium   |
| D67  | A Zone switching from CSS flow to a named strategy remounts its panes                                          | src/react/presets.tsx:640 (ZoneShell)                                                            |     – |     0 | medium   |
| D68  | Render-time pinning rejects a valid index because later JSX siblings have not registered yet                   | src/react/presets.tsx:795 (makeReconciler)                                                       |     – |     0 | medium   |
| D69  | Scrolling a CSS-flow Zone leaves its children's focus geometry at the old positions                            | src/react/presets.tsx:928 (PresetShell)                                                          |     – |     0 | medium   |
| D70  | Updating a Zone's kind prop changes its CSS chrome while the store keeps the old kind                          | src/react/presets.tsx:735 (ZoneShell)                                                            |     – |     0 | low      |
| D71  | Changing a Zone's viewport can remount the registered preset panes beneath it                                  | src/react/presets.tsx:748 (ZoneShell)                                                            |     – |     0 | high     |
| D72  | A fitted Zone keeps its CSS grid cell after it is hidden                                                       | src/react/presets.tsx:1023 (PresetShell)                                                         |     – |     0 | medium   |
| D73  | A preset stays in CSS flow after the store switches it to a registered strategy                                | src/react/presets.tsx:585 (Zone)                                                                 |     – |     0 | medium   |
| D74  | A fitted Zone marked unclipped still clips its content at the inner shell                                      | src/react/presets.tsx:657 (ZoneShell)                                                            |     – |     0 | medium   |
| D75  | Raising a pane on focus changes the DOM order of imperative panes                                              | src/react/presets.tsx:689 (ZoneShell)                                                            |     – |     0 | medium   |
| D76  | A nested Zone registers in the store before its declared placement is applied                                  | src/react/presets.tsx:556 (Zone)                                                                 |     – |     0 | low      |
| D77  | Reordering JSX Panels in a flow Zone changes their order in the store but not on screen                        | src/react/presets.tsx:758 (ZoneShell)                                                            |     – |     0 | medium   |
| D78  | Adding a viewport or fit to a mounted Zone can throw on its existing children                                  | src/react/presets.tsx:1062 (PresetShell)                                                         |     – |     0 | high     |
| D79  | Replacing a Zone's frame element leaves its drop target registered on the detached element                     | src/react/presets.tsx:905 (PresetShell)                                                          |     – |     0 | medium   |
| D80  | Turning on content measurement breaks the flex or grid layout of a nested flow zone                            | src/react/presets/shell/PresetShell.tsx:352 (PresetShell)                                        |     1 |     2 | medium   |
| D81  | A flow Zone that keeps the store's child order refuses keyboard reordering                                     | src/react/presets/shell/PresetShell.tsx:88 (PresetShell)                                         |     1 |     1 | medium   |
| D82  | When a fitted flow pane paints at its frame's depth, drop hit-testing uses the inner shell's depth instead     | src/react/presets/shell/PresetShell.tsx:301 (PresetShell)                                        |     1 |     4 | medium   |
| D83  | Fitting a Zone throws away its CSS grid and flex item placement in the parent                                  | src/react/presets/zone/ZoneShell.tsx:193 (ZoneShell)                                             |     1 |     5 | medium   |
| D84  | Reordered imperative panes paint in their original order in an overlapping strip                               | src/react/presets/shell/imperative-children.tsx:33 (useImperativeChildren)                       |     2 |     1 | medium   |
| D85  | A flow-only Zone ignores the documented drop axis override                                                     | src/react/presets/shell/PresetShell.tsx:95 (PresetShell)                                         |     2 |     3 | medium   |
| D86  | The split shade can paint over a pane that sits above the split target                                         | src/react/presets/shell/SplitPreview.tsx:14 (SplitPreview)                                       |     2 |     1 | medium   |
| D87  | Raising an imperative pane whose placement depth ties with a sibling's leaves it painted behind that sibling   | src/react/presets/shell/imperative-children.tsx:32 (useImperativeChildren)                       |     5 |     1 | medium   |
| D88  | Re-enabling pinning can leave an explicitly parented Zone unpinned                                             | src/react/presets/zone/Zone.tsx:146 (Zone)                                                       |     5 |     1 | medium   |
| D89  | A block-flow Zone changes store order without moving its JSX panes on screen                                   | src/react/presets/shell/PresetShell.tsx:287 (PresetShell)                                        |     5 |     2 | medium   |
| D90  | Changing a Zone's kind imperatively in the store leaves its old chrome classes in place                        | src/react/presets/zone/ZoneShell.tsx:173 (ZoneShell)                                             |     5 |     1 | low      |
| D91  | Explicit child sorting is skipped when the preset moves to a fresh store                                       | src/react/presets/shell/PresetShell.tsx:226 (PresetShell)                                        |     6 |     1 | medium   |
| D92  | Once the split preview opens, split hit-testing can switch to the pane the preview covers                      | src/react/presets/zone/ZoneShell.tsx:173 (readDrawnLayout)                                       |     7 |     5 | medium   |
| D93  | A flow zone with mixed children can show an order on screen that differs from its locked store order           | src/react/presets/zone/ZoneShell.tsx:144 (ZoneShell)                                             |     7 |     1 | low      |
| D94  | Turning on content measurement for a nested flow zone breaks its named CSS grid areas                          | src/react/presets/shell/PresetShell.tsx:366 (PresetShell)                                        |     7 |     1 | medium   |
| D95  | A placed Zone can render a JSX child that its strategy left out of the layout                                  | src/react/presets/shell/PresetShell.tsx:158 (PresetShell)                                        |     8 |     1 | medium   |
| D96  | A lower pane's drag handle can intercept presses meant for the pane painted above it                           | src/react/presets/shell/SplitPreview.tsx:44 (presetPlacedPaint)                                  |     8 |     3 | medium   |
| D97  | A split fallback shades the slot the dragged pane used to occupy                                               | src/react/presets/shell/SplitPreview.tsx:13 (presetSplitShade)                                   |     8 |     2 | medium   |
| D98  | A desktop window that is not drawn still has interactive controls                                              | src/react/presets/zone/ZoneShell.tsx:214 (ZoneShell)                                             |     8 |     1 | medium   |
| D99  | Flow reordering changes store order but leaves block-layout panes in their old on-screen positions             | src/react/presets/shell/PresetShell.tsx:297 (PresetShell)                                        |     9 |     1 | medium   |
| D100 | A Zone uses the vertical drop axis for a horizontal strip strategy registered under an alias                   | src/react/presets/shell/PresetShell.tsx:104 (PresetShell)                                        |    11 |     1 | medium   |
