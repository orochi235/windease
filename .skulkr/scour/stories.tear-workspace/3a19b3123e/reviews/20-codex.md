## Sidebar readout shows its saved width while the sidebar fills the row
- where: src/react/stories/Workspace.stories.tsx:177 (Readout)
- scenario: In A Sized Root Left Alone, drag the sidebar to 250px and hide main. The sidebar fills the 800px row as described, while its readout still says `Sidebar w 250`. The readout should identify that width as saved or report that the sidebar is filling the row.
- evidence: read
- severity: low
- fix: e2e/workspace.spec.ts
- size: function
- cause: readout treats the saved size hint as the applied workspace size
- confidence: sure

## A dock hover leaves the selected tab without its associated panel
- where: src/react/stories/TearOut.stories.tsx:254 (PanelStackTabs)
- scenario: Tear out Layers, then hover its chip over the strip without releasing. The incoming preview places only Layers because the stack uses `show: 'dropped'`, but Layers is still absent from the real tab list. The selected incumbent still references its panel ID, while its real panel is unmounted and the placeholder is skipped because the incumbent is selected. Keep an associated tabpanel in the DOM throughout the hover.
- evidence: read
- severity: low
- size: function
- cause: placeholder rendering follows selected ID instead of rendered panel presence
- confidence: sure

## Tearing a tab out drops keyboard focus from the tab interface
- where: src/react/stories/TearOut.stories.tsx:240 (PanelStackTabs)
- scenario: Press the Layers tab and drag it onto the canvas in a browser that focuses pressed buttons. The focused button unmounts from the strip, the replacement palette chip is a nonfocusable div, and no story code transfers focus to the remaining selected tab. Following the pointer gesture, arrow keys no longer navigate the remaining tabs until the user reenters the strip.
- evidence: read
- severity: low
- size: function
- cause: no focus handoff when the focused tab leaves the stack
- confidence: sure

## A right-to-left tab strip inserts at the opposite end
- where: src/react/stories/TearOut.stories.tsx:171 (PanelStack)
- scenario: Render the story under an Arabic or Hebrew host with `dir="rtl"`. Flex lays the tab labels from right to left. Drag Paths just to the right of Layers, the visual start of the strip. Both remaining midpoints are left of the pointer, so the resolver returns index 2 and puts Paths at the visual end. Count slots in the direction of the rendered tab order.
- evidence: read
- severity: low
- size: function
- cause: midpoint comparison hard-codes left-to-right order
- confidence: sure

## The turnip motif draws its leaves disconnected from the root
- where: src/react/stories/board-art.ts:559 (MOTIFS.turnip)
- scenario: A generated Turnip Field land draws the stem down to y=44 and starts the root at y=46. No silhouette path bridges those coordinates, so a visible strip of background separates the leaves and stem from the vegetable. The stem should meet the root.
- evidence: read
- severity: low
- size: line
- cause: stem and root paths stop short of one another
- confidence: sure

## Files read

src/react/stories/TearOut.stories.tsx
src/react/stories/Throttling.stories.tsx
src/react/stories/Workspace.stories.tsx
src/react/stories/board-art.ts

<!-- done: 5 findings, files read: 4 -->
