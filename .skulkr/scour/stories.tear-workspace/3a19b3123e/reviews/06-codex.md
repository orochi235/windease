## Tear-out tabs have no accessible panel relationship
- where: src/react/stories/TearOut.stories.tsx:116 (Tab)
- scenario: Select Channels with the arrow key using a screen reader. The button exposes its selected state, but it has no panel ID to point to and the newly shown body is a plain div. The selected tab should identify its tabpanel, and the panel should have the tab as its accessible label.
- evidence: read
- severity: low
- fix:
- size: function
- cause: tab roles added without corresponding tabpanel semantics
- confidence: sure

## Bounce keeps an unbounded transition log
- where: src/react/stories/Throttling.stories.tsx:144 (BounceDemo)
- scenario: Leave Bounce open and replay it repeatedly without clearing the log. Each replay after the first adds four permanent table rows, and both logging and resolving copy or scan the accumulated history. The demo should keep a bounded recent log so repeated use does not keep increasing DOM size and the cost of each bounce.
- evidence: read
- severity: low
- fix:
- size: function
- cause: append-only render history
- confidence: sure

## Bounce describes the wrong transition count on replay
- where: src/react/stories/Throttling.stories.tsx:211 (BounceDemo)
- scenario: With the default 150 ms dwell, finish a bounce then click Bounce again. The initial replay hide is in the same dwell episode as the three advertised transitions because it is only 40 ms before the next show. The result correctly lists three suppressed rows and one published row, but the instructions say all three truth transitions collapse to one, accounting for only two suppressed rows.
- evidence: read
- severity: low
- fix:
- size: line
- cause: first-run count applied to replay
- confidence: sure

## Pluralized card nouns can lose their assigned artwork
- where: src/react/stories/board-art.ts:722 (motifFor)
- scenario: The card generator can produce “Egg Cup of Reliquaries” by combining Egg Cup and the plural of Reliquary. The longest matching noun should be Reliquary and select the reliquary motif. The literal substring check misses Reliquary inside Reliquaries, so the card gets eggcup art instead. The same mismatch affects Effigies and Ossuaries.
- evidence: read
- severity: low
- fix:
- size: function
- cause: matching singular spellings against inflected card names
- confidence: sure

## Workspace toggle names describe the opposite of their pressed state
- where: src/react/stories/Workspace.stories.tsx:117 (Toggle)
- scenario: On opening the story with the sidebar visible, assistive technology receives “Hide sidebar, pressed.” After hiding it, it receives “Show sidebar, not pressed.” The labels announce the next action while the pressed state represents the current state. ResizeLock and ZoomToggle repeat this pattern with “Unlock sidebar size” and “Unzoom main” announced as pressed when the sidebar is locked or main is zoomed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: action labels combined with state-based aria-pressed
- confidence: sure

## The Unbroken Ring falls back to generic artwork
- where: src/react/stories/board-art.ts:722 (motifFor)
- scenario: The Provisions generator in src/react/stories/board-cards/themes/things.ts supplies “The Unbroken Ring.” The artwork table has a ring motif but only aliases “Napkin Ring” to it. The themed card misses the name lookup and its themed type line misses the type lookup, so it renders the generic sigil instead of the ring named on the card.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing alias for a generated card name
- confidence: sure

## Files read

src/react/stories/TearOut.stories.tsx
src/react/stories/Throttling.stories.tsx
src/react/stories/Workspace.stories.tsx
src/react/stories/board-art.ts

<!-- done: 6 findings, files read: 4 -->
