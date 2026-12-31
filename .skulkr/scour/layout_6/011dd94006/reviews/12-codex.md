## Splitting a hidden zoom target activates zoom on its visible wrapper
- where: src/layout/zoom.ts:23 (renamedZoom)
- scenario: In an x-axis strip with visible panes A and B, set zoom to A and hide A. B is now drawn because the zoom is dormant. Split hidden A on the y-axis with a group ID and one new pane. Slot replacement puts A back in the rename input and marks it in the separate hidden list. The zoom rename sees an ordinary uncollapsed item and transfers zoom to the new visible group, so B disappears. The split should leave the dormant zoom inactive, as it does when the outgoing target is collapsed.
- evidence: read
- severity: medium
- fix: src/layout/strip/strategy.ts, src/layout/stack.ts
- size: function
- cause: zoom rename ignores the outgoing item's hidden status
- confidence: likely

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 1 findings, files read: 3 -->
