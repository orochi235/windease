## A docking preview leaves a selected tab without its panel
- where: src/react/stories/TearOut.stories.tsx:247 (PanelStackTabs)
- scenario: Tear Layers out, then hold its chip over the stack before releasing. The stack previews the incoming Layers as its sole placed body because `show` is `dropped`. Container draws an empty preview box for that external node, while the tab strip only lists actual children and falls back to selecting a docked tab. Its hidden panel stub is omitted even though its real panel is also unplaced. The selected tab should retain a corresponding panel during the preview.
- evidence: read
- severity: low
- fix:
- size: function
- cause: selected-tab placeholders assume selection implies rendered chrome
- confidence: sure

## Bounce describes suppression even when throttling is off
- where: src/react/stories/Throttling.stories.tsx:230 (BounceDemo)
- scenario: Leave dwellMs at 150, turn throttled off, then click Bounce. The caption promises that just the final visible transition publishes, but the passthrough store publishes all three. The explanation of what the selected settings do should account for the throttled toggle.
- evidence: read
- severity: low
- fix:
- size: line
- cause: static caption ignores throttled mode
- confidence: sure

## Swiping on a worktree panel cannot scroll to offscreen worktrees
- where: src/react/stories/Workspace.stories.tsx:105 (CHROME)
- scenario: Add enough worktrees on a touchscreen to overflow the row. A horizontal swipe starting over a panel starts dragging the panel instead of scrolling because the full-size DragHandle claims touch movement. Users should be able to scroll the row from the panel area and still have a way to drag panels, such as a hold gesture.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the drag grip fills the horizontally scrolling content and claims touch swipes
- confidence: sure

## Generated cards miss motifs for objects that already have artwork
- where: src/react/stories/board-art.ts:718 (nounVariants construction)
- scenario: The themed generator emits “The Unlabeled Bottle”, “A Bucket Under The Leak”, and “Keys, Found At Last”. The lookup only adds plurals of existing keys such as “Hot Water Bottle”, “Mop Bucket”, and “Radiator Key”, so none of those titles matches. Their themed type labels also miss, so all three get the generic sigil despite existing bottle, bucket, and key motifs.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the noun map lacks standalone aliases for existing motifs
- confidence: sure

## Files read

src/react/stories/TearOut.stories.tsx
src/react/stories/Throttling.stories.tsx
src/react/stories/Workspace.stories.tsx
src/react/stories/board-art.ts
<!-- done: 4 findings, files read: 4 -->
