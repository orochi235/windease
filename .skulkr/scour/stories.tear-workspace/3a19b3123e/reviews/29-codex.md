## Switching the Zoom Frame preset control keeps the wrong store
- where: src/react/stories/ZoomFrame.stories.tsx:200 (InScrollers)
- scenario: Open with preset enabled and turn it off → the store-driven containers have no seeded roots or panels, so the zoom cases lose their tiles. Switching from the default in the other direction reuses IDs already seeded for the store-driven path instead of giving the presets an empty store.
- evidence: read
- severity: medium
- fix: src/react/stories/ZoomFrame.stories.tsx
- size: line
- cause: Provider captures its initial store and has no key tied to preset
- confidence: sure

## The shadow-root Zone case loses the preset stylesheet
- where: src/react/stories/ZoomFrame.stories.tsx:171 (ShadowHost)
- scenario: Open In Scrollers with preset enabled and compare the shadow case with the ordinary 150% width case → the shadow case pulls in the sizing rule from Scroller's local style tag, but the document stylesheet cannot reach its Zone or Panels. The Zone loses its baseline overflow clipping at scale 1 and the Panels lose their full-size chrome.
- evidence: read
- severity: low
- fix: src/react/stories/ZoomFrame.stories.tsx
- size: function
- cause: ShadowHost portals JSX without installing the preset stylesheet in the shadow root
- confidence: sure

## A keyboard tear can paint over an existing Dock button
- where: src/react/stories/TearOut.stories.tsx:290 (PanelStackTabs)
- scenario: In body mode, put the first two floating palettes near layout x=60 and x=370 with their top edges at y=0, then use Shift+Enter on the final tab → both Dock buttons are near the top and their horizontal spacing leaves no gap wide enough for a 280-by-450 palette in the searched area. The fallback at x=40, y=30 paints over the first palette's Dock button, so it cannot be clicked until a palette is moved. The story should keep the Dock controls operable after keyboard tear.
- evidence: read
- severity: low
- fix: src/react/stories/TearOut.stories.tsx, src/react/stories/tear-spot.ts
- size: function
- cause: placement fallback ignores the protected controls when there is no clear full-palette rectangle
- confidence: likely

## Nearest-tile insertion uses the wrong side in a reflected layout
- where: src/react/stories/nearestDropRect.ts:30 (nearestInsertIntent)
- scenario: Use the Exotic Pack row drop callback in a horizontally mirrored host. Drop just to the screen-right of a tile's midpoint → that is its leading half in the container's insertion order, yet the callback inserts after it. The container supplies the reversed direction to custom resolvers and its built-in resolver uses it.
- evidence: read
- severity: low
- fix: src/react/stories/nearestDropRect.ts
- size: function
- cause: hard-coded ascending screen-coordinate test ignores the direction in DropIntentContext
- confidence: sure

## Files read

src/react/stories/TearOut.stories.tsx
src/react/stories/Throttling.stories.tsx
src/react/stories/Workspace.stories.tsx
src/react/stories/ZoomFrame.stories.tsx
src/react/stories/board-art.ts
src/react/stories/map-insets.tsx
src/react/stories/nearestDropRect.ts

<!-- done: 4 findings, files read: 7 -->
