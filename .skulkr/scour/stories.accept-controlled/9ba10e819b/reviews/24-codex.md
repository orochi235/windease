## An accepted drop at the end of Lenient gives no warning that the dragged pane will disappear
- where: src/react/stories/AcceptPolicy.stories.tsx:77 (Withheld)
- scenario: Drop Alpha into Lenient, then drag Bravo below both panes. The frame turns green and the prospective order puts Bravo third. Strip withholds Bravo, and the host falls back to the base layout because Bravo has no preview placement. The banner only reads that base layout, so it stays absent until release. The story promises to name the pane that would be withheld before release, including when that pane is the incoming one.
- evidence: read
- severity: medium
- size: function
- cause: the warning depends on a rendered preview placement
- confidence: sure

## Keyboard activation of “send to front” can eject focus from the toolbar
- where: src/react/stories/Announcements.stories.tsx:99 (Controls)
- scenario: Select Console, tab to “send to front” and press Enter. Console moves to index zero, so the button that currently holds keyboard focus immediately becomes disabled. In Chromium that drops DOM focus rather than retaining it in the toolbar as the story promises. This leaves no focused toolbar control from which to continue.
- evidence: read
- severity: medium
- size: function
- cause: the successful action disables its own focused button
- confidence: likely

## The sidebar can reopen wider than the stored width the story promises to restore
- where: src/react/stories/CollapsePolicy.stories.tsx:193 (SidebarThatShuts)
- scenario: Choose stay, move Files into Main, resize the empty sidebar to 48px, then drop Files back onto it. The readout still says 48, but the occupied sidebar's 72px minimum takes effect and it renders at 72px. The story says the sidebar comes back at the displayed width without qualifying it by the occupied minimum.
- evidence: read
- severity: low
- size: line
- cause: the explanation omits the occupied minimum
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

<!-- done: 3 findings, files read: 8 -->
