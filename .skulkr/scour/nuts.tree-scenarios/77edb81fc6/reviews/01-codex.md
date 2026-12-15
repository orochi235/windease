## Tree layout initializes strategies with a different set of children than it lays out
- where: src/nuts/tree-scenarios/layout-tree.ts:62 (layoutTree)
- scenario: Register a child but leave it unshown. An initializer that saves its input IDs sees the child, while the layout callback excludes it. Initialization should exclude the same invisible children that layout excludes.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: initialization excludes only hidden children
- confidence: sure

## Tree layout strips sizing and placement from strategy initialization
- where: src/nuts/tree-scenarios/layout-tree.ts:65 (layoutTree)
- scenario: Register floatingStrategy with a stateful inner strategy that seeds a slot per tiled item. A child with placement.floating set to true is counted as tiled at initialization and omitted from the tiled layout pass. The saved slots should be seeded from the same tiled children that the inner strategy will lay out.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ID-only layout item projection
- confidence: sure

## Dockview panel IDs can collide with generated container IDs
- where: src/nuts/tree-scenarios/presets/dockview.ts:64 (fromDockview)
- scenario: Deserialize a layout whose group ID is 1 and whose panel ID is group-1. The translator assigns group-1 to both, and presetToStore throws while building the tree. Distinct source entities should get distinct store IDs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: generated container IDs share the raw panel namespace
- confidence: sure

## Emacs side windows with colliding buffer slugs cannot be restored
- where: src/nuts/tree-scenarios/presets/emacs.ts:57 (emacsFrame)
- scenario: Put buffers TODO and todo in different side slots, or show *Help* to the side of a main window with ID help. The generated window IDs collide, side metadata can replace another window's title, and presetToStore throws. Each window should keep its own ID and data.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: slugs used as unique IDs without reserving existing IDs
- confidence: sure

## The ID mint can issue an ID it already issued for another base
- where: src/nuts/tree-scenarios/presets/ids.ts:16 (idMint)
- scenario: Translate Golden Layout tabs titled Editor, Editor, and Editor 2 without explicit IDs. The second Editor takes editor-2 and Editor 2 also takes editor-2, so presetToStore throws. All three should have unique IDs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: suffixes are tracked per input base instead of reserving emitted IDs
- confidence: sure

## Golden Layout drops weights from fractional sizes
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:27 (goldenShare)
- scenario: Import a row with two panes sized 1fr and 2fr. Both sizes fall through with no share and the row splits evenly. The panes should take one third and two thirds of the row.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only percentages and legacy numeric dimensions are parsed
- confidence: sure

## i3 loses saved shares in a default horizontal split
- where: src/nuts/tree-scenarios/presets/i3.ts:37 (fromI3Layout)
- scenario: Translate a workspace node with layout omitted and two children with percent 0.25 and 0.75. The workspace draws as splith but neither child gets a share, giving each half of the width. It should use the saved 25/75 split.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: parent share projection bypasses the layout default
- confidence: sure

## Trading desk restores its saved quote, chart, and ladder sizes as equal splits
- where: src/nuts/tree-scenarios/presets/trading-desk.ts:62 (TRADING_DESK_PRESET)
- scenario: Restore at 3840×2160. Time & sales claims over half the quote column, so the unshared Quote board and News take its mean share and all three end up about 717px tall. Charts similarly becomes about 1078px tall, and the 420px ladders become 363px wide alongside Order book. The preset should restore its saved 1200px, 1440px, and 420px extents. Its quote and center share denominators also subtract eight pixels of padding those strips do not have.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unshared siblings trigger mean-share normalization and nested budgets use root padding
- confidence: sure

## A hidden root still produces layout passes for its subtree
- where: src/nuts/tree-scenarios/layout-tree.ts:57 (layoutTree)
- scenario: Hide the root of the Dockview preset and call layoutTree with its ID. The helper still returns passes and pane rectangles. NodeRenderer skips the hidden root and all its descendants.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: recursive layout never checks the visited node's lifecycle
- confidence: sure

## Tree layout runs a strategy for native-flow containers
- where: src/nuts/tree-scenarios/layout-tree.ts:59 (layoutTree)
- scenario: Set hints.render to flow on a strip container. ContainerHost skips its strategy because the host owns native flow, but layoutTree synthesizes placements and gutters for it and recursively uses those synthetic extents. It should skip the strategy pass for a flow container.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: tree layout omits the flow-mode check
- confidence: sure

## Prototype keys bypass the missing-strategy check
- where: src/nuts/tree-scenarios/layout-tree.ts:60 (layoutTree)
- scenario: Call with a plain registry that lacks the container's strategy ID constructor, a valid string ID. The lookup returns Object's constructor and layoutTree eventually throws that strategy.layout is not a function. It should report the missing strategy by ID.
- evidence: read
- severity: low
- fix:
- size: line
- cause: registry lookup accepts inherited properties
- confidence: sure

## A Dockview panel named __proto__ loses its title
- where: src/nuts/tree-scenarios/presets/dockview.ts:60 (fromDockview)
- scenario: Import a JSON layout with a panel ID __proto__ and title Diagnostics. Assignment updates the prototype of the metadata object instead of creating an own record, so presetTree gives the pane no title. The title should survive the import.
- evidence: read
- severity: low
- fix:
- size: line
- cause: assigning raw source IDs into a normal object
- confidence: sure

## Dockview discards the saved active group
- where: src/nuts/tree-scenarios/presets/dockview.ts:99 (fromDockview)
- scenario: Restore the bundled Dockview layout, whose active group is 2 and whose active tab there is util.ts. The group shows util.ts, but the translated preset does not designate it for focus, so changing the save's activeGroup has no effect and the restored store has no focused pane.
- evidence: read
- severity: medium
- fix: src/nuts/preset.ts
- size: design
- cause: activeGroup is accepted but no initial focus reaches the preset
- confidence: sure

## Golden Layout minimums are attached below the panes that need them
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:59 (fromGoldenLayout)
- scenario: Put two bare components in a row with minItemWidth 80 and resize the seam toward one edge. The strip sees two stack wrappers with no minimums and can shrink one below 80px. Its wrapped tab carries the hint but stack layout does not enforce it, so the visible pane loses the configured floor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hints live on tabs while the parent strip sizes wrappers
- confidence: sure

## Golden Layout ignores an item's explicit minimum size
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:63 (fromGoldenLayout)
- scenario: Import a split containing a stack with minSize set to 200px. Its split pane has no corresponding minimum and can be resized below 200px. The importer should carry the accepted per-item setting to the pane's split-axis floor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: declared minSize field is never read
- confidence: sure

## Emacs side windows lose their requested frame fractions when both sides are wide
- where: src/nuts/tree-scenarios/presets/emacs.ts:69 (emacsFrame)
- scenario: Request left and right sides each at fraction 0.4 with an unshared main window. Strip assigns the middle the mean share 0.4 because 0.2 is below the mean, then normalizes all three to thirds. The sides should each take 40% of the frame and the main should take 20%.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: main is left unshared instead of reserving the complementary fraction
- confidence: sure

## Emacs silently drops fractions on all but the first side slot
- where: src/nuts/tree-scenarios/presets/emacs.ts:45 (emacsFrame)
- scenario: Specify a bottom slot 0 with the default fraction and slot 1 with fraction 0.3. The whole bottom uses the default 0.2, and setting the option on slot 1 has no effect. If the side has one shared thickness, the input should express that once or define how the individual windows' settings resolve it.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: side-wide thickness is accepted as a per-window option
- confidence: sure

## i3 floating containers are accepted and laid out as tiled panes
- where: src/nuts/tree-scenarios/presets/i3.ts:42 (fromI3Layout)
- scenario: Pass a floating_con with a child window alongside a tiled editor in the supplied workspace nodes. The converter ignores the floating type and puts its subtree in a horizontal strip, taking space from the editor. If the converter supports only tiled layouts, its input should reject floating containers.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: floating node type is accepted but never read
- confidence: sure

## Golden Layout's fractional pane can take part of a saved percentage
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:101 (fromGoldenLayout)
- scenario: Import a row containing 80% and 1fr panes. The converter leaves the fractional pane unshared. Strip considers its 20% remainder too small, gives it the mean share of 80%, and makes both panes half-width. The percentage pane should keep 80% and the fractional pane should fill the remainder.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Golden Layout's remaining-space flex is delegated to strip's mean-share fallback
- confidence: sure

## Tree layout can combine the old strategy with the new strategy's options
- where: src/nuts/tree-scenarios/layout-tree.ts:57 (layoutTree)
- scenario: During a throttled publication, change a container from strip to grid and set the grid's columns. While its published record is still the strip, layoutTree selects strip and its old state, then runStrategyForContainer passes in the grid options from truth. ContainerHost selects the strategy, state, and options from truth together.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: strategy selection and layout options read different versions of the parent
- confidence: sure

## Files read

src/nuts/tree-scenarios/index.ts
src/nuts/tree-scenarios/layout-tree.ts
src/nuts/tree-scenarios/presets/dockview.ts
src/nuts/tree-scenarios/presets/emacs.ts
src/nuts/tree-scenarios/presets/golden-layout.ts
src/nuts/tree-scenarios/presets/i3.ts
src/nuts/tree-scenarios/presets/ids.ts
src/nuts/tree-scenarios/presets/index.ts
src/nuts/tree-scenarios/presets/trading-desk.ts

<!-- done: 20 findings, files read: 9 -->
