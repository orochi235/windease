## Docking preview marks a tab selected after its panel has disappeared
- where: src/react/stories/TearOut.stories.tsx:209 (PanelStackTabs)
- scenario: Tear Channels out, then drag its chip back over the stack and hold before releasing. The incoming-drop layout projects Channels as active because the stack uses show: 'dropped'. Container draws the incoming panel as an empty drag placeholder, while useStack builds its tabs from committed children and selects Layers as the fallback. Layers still has aria-selected="true", but its body is unplaced and PanelStackTabs omits the hidden stand-in for the selected tab, so its aria-controls points to a missing element. The strip should keep an existing, visible panel selected through the hover or represent the projected selection and its panel together.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: committed tab list combined with projected panel layout
- confidence: sure

## Themed cards with matching artwork fall through to the generic sigil
- where: src/react/stories/board-art.ts:592 (NOUN_ART)
- scenario: The board's theme pools produce The Unlabeled Bottle, A Bucket Under The Leak, Keys, Found At Last, and The Door Held Open. Their nouns already have bottle, bucket, key, and door motifs, but the lookup only registers compounds such as Hot Water Bottle, Mop Bucket, Radiator Key, and Storm Door. The theme's type names do not match either, so motifFor returns the generic sigil for each of these named objects.
- evidence: read
- severity: low
- fix:
- size: line
- cause: motif lookup omits nouns used by themed names
- confidence: sure

## Files read
src/react/stories/TearOut.stories.tsx
src/react/stories/Throttling.stories.tsx
src/react/stories/Workspace.stories.tsx
src/react/stories/board-art.ts
<!-- done: 2 findings, files read: 4 -->
