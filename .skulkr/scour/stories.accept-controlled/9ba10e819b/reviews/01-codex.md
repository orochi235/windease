## Closing a focused pane transfers focus in the announcements story
- where: src/react/stories/Announcements.stories.tsx:136 (LiveRegion)
- scenario: Focus Editor and click “close focused” → unregistering Editor invokes the store’s focus-successor logic and focuses another pane. The story says focus stays put for all three actions and attributes all feedback to the event live region. Closing demonstrates a departure with a focus transfer.
- evidence: read
- severity: low
- fix: src/react/stories/Announcements.stories.tsx
- size: line
- cause: close behavior described as focus-preserving
- confidence: sure

## The keyboard-step input can disable the demo’s arrow keys
- where: src/react/stories/AffordanceTuning.stories.tsx:117 (Tuning)
- scenario: Clear the step field or type 0, then focus a seam and press Right → the story passes 0, and the handle consumes the key and returns without resizing. The input advertises a minimum of 1, but number input validity does not constrain the live value passed to the handle.
- evidence: read
- severity: low
- fix: src/react/stories/AffordanceTuning.stories.tsx
- size: line
- cause: unvalidated live number input
- confidence: sure

## Negative hit padding can remove the pointer hit area
- where: src/react/stories/AffordanceTuning.stories.tsx:106 (Tuning)
- scenario: Type -4 in the hit-pad field → the story forwards it despite the stated minimum of 0. The handle computes a width of 4 + 2 × -4 pixels, which CSS rejects, so the seam loses its usable pointer target. Out-of-range input should leave a valid hit area.
- evidence: read
- severity: low
- fix: src/react/stories/AffordanceTuning.stories.tsx
- size: line
- cause: unvalidated live number input
- confidence: sure

## The canvas paints at one backing pixel per CSS pixel on high-density displays
- where: src/react/stories/CanvasHost.stories.tsx:71 (Scene)
- scenario: Open the canvas host on a 2× display or move its browser window to one → the canvas still uses a 600 × 300 backing store for a 600 × 300 CSS-pixel surface, so text and the focus ring are upscaled and look soft. The backing store should follow the display ratio while layout and the focus proxies stay in CSS pixels.
- evidence: read
- severity: low
- fix: src/react/stories/CanvasHost.stories.tsx, src/react/stories/canvas-host.css
- size: function
- cause: backing store dimensions tied to logical viewport
- confidence: sure

## The sidebar can be resized out of reach while it still holds Files
- where: src/react/stories/CollapsePolicy.stories.tsx:115 (Workspace)
- scenario: With Files still in the sidebar, focus the workspace seam and press Home, or drag it all the way left → the sidebar has no width floor, so the strip stores a zero width even though the sidebar is occupied. Files can no longer be grabbed for the story’s opening drag until the seam is moved again. The resize range should keep an occupied sidebar wide enough to use.
- evidence: read
- severity: low
- fix: src/react/stories/CollapsePolicy.stories.tsx
- size: line
- cause: occupied sidebar has no resize floor
- confidence: sure

## Repeatedly adding rows hides the new content in the content-sizing demo
- where: src/react/stories/ContentSizing.stories.tsx:78 (ContentSizedDock)
- scenario: Keep clicking “add a row to Palette 1” with its size released → the intrinsic height eventually exceeds the fixed 420px dock. Strip squeezes the panes into the fixed viewport and the palette chrome clips overflow, so the button keeps creating rows the user cannot see or scroll to. The demo should provide access to the rows it creates or stop offering additions at its display limit.
- evidence: read
- severity: low
- fix: src/react/stories/ContentSizing.stories.tsx
- size: function
- cause: unlimited content growth in a bounded clipping layout
- confidence: sure

## Files read

src/react/stories/AcceptPolicy.stories.tsx
src/react/stories/AffordanceTuning.stories.tsx
src/react/stories/Announcements.stories.tsx
src/react/stories/CanvasHost.stories.tsx
src/react/stories/Channels.stories.tsx
src/react/stories/CollapsePolicy.stories.tsx
src/react/stories/ContentSizing.stories.tsx
src/react/stories/Controlled.stories.tsx

<!-- done: 6 findings, files read: 8 -->
