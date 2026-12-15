## Docking preview selects a body that the tab strip cannot represent
- where: src/react/stories/TearOut.stories.tsx:209 (PanelStackTabs)
- scenario: Tear Layers onto the canvas, then hold its floating chip over the dock before releasing. The destination preview applies `show: 'dropped'` to Layers, but `useStack` only enumerates current store children and falls back to marking Channels selected. Container renders the incoming placement as an empty preview box and withholds the Channels body, while the story omits the Channels placeholder because it believes Channels is active. The selected tab's `aria-controls` points to a hidden or missing panel during hover and the visible body goes blank. Keep the selected tab and panel paired throughout the preview.
- evidence: read
- severity: medium
- fix: src/react/stories/TearOut.stories.tsx
- size: function
- cause: tab selection mixes preview placement with committed membership
- confidence: sure

## The tear-out controls are outside the initial viewport on narrow screens
- where: src/react/stories/TearOut.stories.tsx:332 (TearOut)
- scenario: Open the story on a 390px-wide touch device. The story makes a 900px canvas area with the tab stack starting about 620px from the studio's left edge. The tab buttons are off-screen until the user pans the page horizontally, and the opening view offers no visible drag source. Fit the designed viewport to the story frame so both the source and target are available at ordinary mobile widths.
- evidence: read
- severity: medium
- fix: src/react/stories/TearOut.stories.tsx, src/react/stories/tear-out.css
- size: function
- cause: fixed unscaled studio width
- confidence: sure

## Flood wave guidance omits the parent record that consumes a batch slot
- where: src/react/stories/Throttling.stories.tsx:400 (FloodDemo)
- scenario: Configure staggerBatch to 24 and register 24 panels. The first wave publishes 23 panels because the changed zone record consumes the remaining slot, so the final panel waits staggerMs. The story presents the control beside a count of 24 without explaining why a batch of 24 needs a second wave or why 25 is needed to show all 24 at once.
- evidence: read
- severity: low
- fix: src/react/stories/Throttling.stories.tsx
- size: line
- cause: control guidance describes visible panels while the budget counts records
- confidence: sure

## Generated themed cards miss matching art already in the vocabulary
- where: src/react/stories/board-art.ts:723 (nounPattern)
- scenario: The Under the Sink theme generates The Unlabeled Bottle and Half A Bottle Of Something, and the Damp theme generates A Bucket Under The Leak. The title matcher only knows the compounds Hot Water Bottle and Mop Bucket, so all three titles fall back to a generic sigil despite naming objects already illustrated by the bottle and bucket motifs.
- evidence: read
- severity: low
- fix: src/react/stories/board-art.ts
- size: line
- cause: missing noun aliases for generated themed titles
- confidence: likely

## The sidebar readout shows the remembered width as if it were the current width
- where: src/react/stories/Workspace.stories.tsx:177 (Readout)
- scenario: In A Sized Root Left Alone, resize the sidebar to 250px and hide main. The sidebar fills the row as promised, while the readout still says `Sidebar w 250`. It reads the retained size hint even when Workspace suppresses its application. Label the number as the saved width or show the current fill state alongside it.
- evidence: read
- severity: low
- fix: src/react/stories/Workspace.stories.tsx
- size: function
- cause: readout conflates stored size hint with applied size
- confidence: sure

## Files read

src/react/stories/TearOut.stories.tsx
src/react/stories/Throttling.stories.tsx
src/react/stories/Workspace.stories.tsx
src/react/stories/board-art.ts

<!-- done: 5 findings, files read: 4 -->
