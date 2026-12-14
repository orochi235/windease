## Changing tear size only changes the caption
- where: src/react/stories/TearOut.stories.tsx:222 (TearOut)
- scenario: Switch the default body-size story to Fixed, then tear out Layers. The caption promises 240×200, but the unkeyed Provider captures the first store and the stack still uses its body size.
- evidence: read
- severity: medium
- fix: src/react/stories/TearOut.stories.tsx
- size: line
- cause: Provider captures its initial store
- confidence: sure

## Keyboard users can only select the already-active tear-out tab
- where: src/react/stories/TearOut.stories.tsx:120 (Tab)
- scenario: Tab into the initial Layers button and press Right Arrow to reach Channels. The story has no tab navigation handler and removes Channels and Paths from the tab order, so keyboard users cannot select those pages.
- evidence: read
- severity: medium
- fix: src/react/stories/TearOut.stories.tsx
- size: function
- cause: roving tab index without keyboard navigation
- confidence: sure

## Truth vs Published misses truth changes until a publish happens
- where: src/react/stories/Throttling.stories.tsx:539 (TvpDemo)
- scenario: Start churn at the defaults. The first truth flip is held for 150 ms, but the table receives no notification for that flip and can miss its entire divergence before the first publication. At 20 ms churn and 400 ms dwell, each node changes roughly every 80 ms, and the supposedly live truth column can stay at its initial values until the starvation cap forces a publish.
- evidence: read
- severity: medium
- fix: src/react/stories/Throttling.stories.tsx
- size: function
- cause: truth readout subscribes only to published updates
- confidence: sure

## Replaying Bounce retains completed timeout handles
- where: src/react/stories/Throttling.stories.tsx:209 (BounceDemo)
- scenario: Replay Bounce repeatedly and clear the log between runs. The component still retains two expired timeout handles per run until unmount, so memory and unmount cleanup grow with replay count even after clearing the visible history.
- evidence: read
- severity: low
- fix: src/react/stories/Throttling.stories.tsx
- size: function
- cause: append-only timeout bookkeeping
- confidence: sure

## Send to main can move the previously focused panel
- where: src/react/stories/Workspace.stories.tsx:156 (FocusedRoot)
- scenario: Click Files, wait for the readout to show Sidebar, then click Outline in the same sidebar and press Send to main. The subscription snapshot is still the same sidebar ID, so the button retains the Files ID from its previous render and moves Files instead of Outline.
- evidence: read
- severity: medium
- fix: src/react/stories/Workspace.stories.tsx
- size: function
- cause: subscription tracks root identity while the action captures panel identity
- confidence: sure

## Bounce reports a reset as published even when it never lands
- where: src/react/stories/Throttling.stories.tsx:145 (BounceDemo)
- scenario: Turn throttling off, complete a bounce, then bounce again. To reset, the click synchronously hides and shows the visible panel before the store notifies subscribers. The table labels the reset to hidden as published immediately even though the React view never shows it. With throttling on and dwellMs set to 0, those same two transitions share one publish and the reset is suppressed despite the caption's promise.
- evidence: read
- severity: medium
- fix: src/react/stories/Throttling.stories.tsx
- size: function
- cause: replay reset and first show occur in the same notification window
- confidence: sure

## The tear-out instructions promise a drop position the default size cannot use
- where: src/react/stories/TearOut.stories.tsx:238 (TearOut)
- scenario: In the default Body mode, release Layers halfway down the canvas. The panel is about 450 pixels tall in a 480-pixel viewport, so the floating strategy clamps its top to about 30 pixels from the top. The instructions promise that the panel floats where the cursor releases it.
- evidence: read
- severity: low
- fix: src/react/stories/TearOut.stories.tsx
- size: line
- cause: caption omits the floating strategy's viewport clamp
- confidence: sure

## The drawer motif paints its handle in the same fill as the drawer body
- where: src/react/stories/board-art.ts:97 (MOTIFS.drawer)
- scenario: View a generated Sock Drawer or Junk Drawer card. The handle path is entirely within the drawer body and both are rendered with the same fill and no stroke, so the handle contributes no visible pixels. The horizontal accent bands leave room for the handle between them.
- evidence: read
- severity: low
- fix: src/react/stories/board-art.ts
- size: line
- cause: handle path is in the silhouette layer
- confidence: sure

## Files read
src/react/stories/TearOut.stories.tsx
src/react/stories/Throttling.stories.tsx
src/react/stories/Workspace.stories.tsx
src/react/stories/board-art.ts

<!-- done: 8 findings, files read: 4 -->
