## A repeated title can receive an ID already issued for a numbered title
- where: src/nuts/tree-scenarios/presets/ids.ts:16 (idMint)
- scenario: Golden Layout tabs titled "Terminal", "Terminal 2", and "Terminal" yield terminal, terminal-2, and terminal-2. presetToStore throws on the last tab instead of restoring three tabs. The i3 translator uses the same allocator.
- evidence: read
- severity: medium
- size: function
- cause: counters track requested bases without checking all issued IDs
- confidence: sure

## Different Emacs buffers can receive the same ID
- where: src/nuts/tree-scenarios/presets/emacs.ts:57 (emacsFrame)
- scenario: Side buffers named "README.md" and "README-md" in distinct slots both become readme-md. The second title overwrites the first and presetToStore throws on the duplicate.
- evidence: read
- severity: medium
- fix: src/nuts/tree-scenarios/presets/ids.ts
- size: function
- cause: lossy slugs used as unique IDs
- confidence: sure

## Emacs wrappers can reuse IDs already present in the main tree
- where: src/nuts/tree-scenarios/presets/emacs.ts:68 (emacsFrame)
- scenario: Pass a main strip with ID frame, a natural name for a standalone layout. emacsFrame nests it inside its own frame and presetToStore throws on the duplicate instead of building the wrapper.
- evidence: read
- severity: medium
- size: function
- cause: generated wrapper IDs are not reserved against the supplied subtree
- confidence: sure

## Emacs discards a side fraction specified on a later slot
- where: src/nuts/tree-scenarios/presets/emacs.ts:45 (emacsFrame)
- scenario: Give the bottom side slot 0 with no fraction and slot 1 with fraction 0.35. The side receives a 20% share and the explicitly requested 35% frame fraction has no effect.
- evidence: read
- severity: medium
- size: line
- cause: fraction read exclusively from the first sorted slot
- confidence: sure

## Dockview panel IDs can collide with generated group or branch IDs
- where: src/nuts/tree-scenarios/presets/dockview.ts:64 (fromDockview)
- scenario: A group numbered 1 contains a panel whose application-chosen ID is group-1. The generated stack and its tab share the same ID, so presetToStore throws instead of restoring the layout.
- evidence: read
- severity: medium
- size: function
- cause: generated container IDs share the namespace of imported panel IDs
- confidence: sure

## Dockview silently drops the saved active group
- where: src/nuts/tree-scenarios/presets/dockview.ts:97 (fromDockview)
- scenario: Restore DOCKVIEW_LAYOUT with activeGroup '2' and util.ts active there. Its editor tab is shown, but presetToStore leaves store.focusedId unset. A restore should distinguish this saved layout from the same layout with group '1' active.
- evidence: read
- severity: low
- fix: src/nuts/preset.ts
- size: design
- cause: active group and its selected tab are never translated into initial focus
- confidence: sure

## Dockview loses title metadata for the panel ID __proto__
- where: src/nuts/tree-scenarios/presets/dockview.ts:60 (fromDockview)
- scenario: A panel with ID "__proto__" and title "Prototype" is supplied in a parsed JSON layout. Assigning nodes[v] changes the accumulator's prototype. presetTree checks for an own property, so the panel loses its title.
- evidence: read
- severity: low
- size: line
- cause: arbitrary imported IDs are assigned to a normal object
- confidence: sure

## A hidden layout root still produces a subtree
- where: src/nuts/tree-scenarios/layout-tree.ts:56 (layoutTree)
- scenario: Hide the root of a populated preset with store.hideNode and call layoutTree on it. The helper still runs its strategy and returns descendant boxes, while NodeRenderer skips the hidden root and all descendants.
- evidence: read
- severity: medium
- size: line
- cause: traversal checks container capability without checking the root lifecycle
- confidence: sure

## Strategy initialization gets different children and fields from layout
- where: src/nuts/tree-scenarios/layout-tree.ts:62 (layoutTree)
- scenario: Lay out a floating-strip container with a visible child marked placement.floating and a registered child awaiting showNode. initialState sees both as plain IDs and seeds neither as floating. The layout call sees only the visible floating child with its placement. ContainerHost passes the same full visible projection to both calls.
- evidence: read
- severity: medium
- size: function
- cause: state initialization independently constructs a reduced item list
- confidence: sure

## A pending parent update can pair old strategy state with new options
- where: src/nuts/tree-scenarios/layout-tree.ts:56 (layoutTree)
- scenario: With notifyMs publication throttling, switch a parent from floating to strip and update its config to the new strip settings. Lay it out before the parent record publishes. layoutTree chooses the old floating strategy and state from getNode, while runStrategyForContainer supplies the new strip config from getNodeTruth. ContainerHost reads strategy, state and config from truth together.
- evidence: read
- severity: medium
- size: function
- cause: strategy and state use a different store projection from options
- confidence: sure

## Prototype names bypass the missing-strategy check
- where: src/nuts/tree-scenarios/layout-tree.ts:60 (layoutTree)
- scenario: Use an ordinary strategy record with no entry for a preset's strategy ID "constructor". Lookup resolves Object.prototype.constructor, passes the missing-strategy guard and fails on a call to its nonexistent layout method.
- evidence: read
- severity: low
- size: line
- cause: inherited registry entries are treated as registered strategies
- confidence: sure

## An i3 split loses its child percentages when layout is omitted
- where: src/nuts/tree-scenarios/presets/i3.ts:37 (fromI3Layout)
- scenario: Import a container without layout and two children with percent 0.25 and 0.75. The parent defaults to splith, but the child translation checks the raw optional layout field. The panes end up half-width instead of one-quarter and three-quarters.
- evidence: read
- severity: medium
- size: function
- cause: split sizing and child placement resolve the parent's default differently
- confidence: sure

## Golden Layout discards fractional sizing weights
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:27 (goldenShare)
- scenario: Import two stacks in a row with v2 sizes "1fr" and "2fr". Both shares become undefined and the stacks occupy equal widths instead of one-third and two-thirds.
- evidence: read
- severity: medium
- size: function
- cause: size parser handles percentages and legacy dimensions only
- confidence: sure

## Golden Layout drops every per-item minimum size
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:59 (fromGoldenLayout)
- scenario: A row contains an editor stack with minSize "240px". Translation gives the stack no sizing hint, so its divider can make it narrower than the configured minimum.
- evidence: read
- severity: medium
- size: function
- cause: declared minSize is never read
- confidence: sure

## Golden Layout's global minimums do not constrain the split seams
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:59 (fromGoldenLayout)
- scenario: Restore GOLDEN_IDE_CONFIG and drag the root divider until the right stack is narrower than minItemWidth 80. The chats and preview tabs receive an 80px hint, but the root strip resizes their parent stack, which has no hint.
- evidence: read
- severity: medium
- size: function
- cause: sizing floors are applied to tabs below the strip's direct children
- confidence: sure

## Golden Layout accepts nested stack content and erases its descendants
- where: src/nuts/tree-scenarios/presets/golden-layout.ts:87 (fromGoldenLayout)
- scenario: Pass a GoldenItem stack whose content includes a row with two components. The public type accepts the tree, but children.map(leaf) converts the whole row to one generic panel and discards the components. If only component tabs are supported, the stack's content type should express that.
- evidence: read
- severity: low
- size: design
- cause: the recursive item type allows structures the stack translator cannot represent
- confidence: sure

## Trading desk share fallback changes the saved pane sizes at 4K
- where: src/nuts/tree-scenarios/presets/trading-desk.ts:62 (TRADING_DESK_PRESET)
- scenario: Lay out the unchanged preset at its own 3840x2160 viewport. The Time & sales share is 1200/2144, leaving less than the mean stated share for the two unsized siblings. Strip assigns those siblings the mean and normalizes, making all three roughly 715px high. The charts and ladders also start equally sized because the unsized ladders receive the charts' share, replacing the requested 1440px chart height with 1074px. Set explicit shares for the intended remainder panes to retain the saved proportions.
- evidence: read
- severity: medium
- size: function
- cause: unsized siblings invoke strip's mean-share fallback
- confidence: sure

## Emacs sides lose their declared frame fractions when they occupy most of an axis
- where: src/nuts/tree-scenarios/presets/emacs.ts:65 (emacsFrame)
- scenario: Set one left and one right side window to fraction 0.4 each and give main no share. The strip sees a 20% remainder smaller than its mean declared share of 40%, assigns the main area the mean and renders three equal columns instead of 40%, 20%, 40%.
- evidence: read
- severity: medium
- size: function
- cause: the main area's intended remainder is left to strip's mean-share fallback
- confidence: sure

## i3 floating containers are silently converted to tiled panes
- where: src/nuts/tree-scenarios/presets/i3.ts:42 (fromI3Layout)
- scenario: Supply a split containing a regular terminal and a floating_con wrapping a dialog. The published I3Node type accepts both, but the dialog's wrapper becomes an ordinary child strip and consumes a tiled slot. If this translator only supports tiling, accepting floating_con silently misrepresents the supported input.
- evidence: read
- severity: low
- size: design
- cause: accepted floating container type has no translation or validation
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

<!-- done: 19 findings, files read: 9 -->
