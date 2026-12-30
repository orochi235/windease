## Shared ceiling fitting can widen a sidebar unnecessarily when root IDs change
- where: src/workspace-sizes.ts:149 (solveConnectedSizes)
- scenario: Two 500px rows share a left sidebar, with a separate right sidebar in each row. All three saved widths are 100px. The upper center has a 200px ceiling and the lower center has a 100px ceiling. If the upper center's ID sorts first, the proportional pass first widens the upper pair to 150px each, then widens the shared sidebar and the lower right sidebar to 200px each. It keeps the upper right sidebar at 150px even though the shared sidebar now supplies all the extra width the upper row needs. If the lower center's ID sorts first, the upper right sidebar stays at its saved 100px. Renaming a root should preserve the layout and leave the upper center at 200px with its right sidebar at 100px.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the feasible fast path retains growth made redundant by later rows
- confidence: sure

## A zero-width sidebar can borrow room from a different track
- where: src/workspace.ts:346 (groupColumns)
- scenario: A 300px center at its 300px minimum has two sized-after x seams to vertically staggered sidebars. The upper sidebar occupies x=300–380 and the lower is saved at zero at x=380, in the next track. The zero-width exception merges both sidebars into one column despite their different track starts. Dragging the lower seam left 40px writes a width of 40px as if it spent none of the center's room. With separate tracks, the 80px upper sidebar already spends the entire available budget, so the lower width should stay zero.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zero measured extent bypasses track position checks
- confidence: sure

## A resize listener can reverse the drag log's write order
- where: src/workspace.ts:1024 (dispatchWorkspaceSeam)
- scenario: A headless host keeps one drag log for a seam. A one-shot node.hintsChanged listener drains the next queued resize sample for that same gesture using the same log. Starting at 100px, the first sample writes 120px, then the listener writes and logs 130px before the first call logs 120px. Cancel sees 130px as a change made after the gesture's last recorded size, so it leaves 130px instead of restoring 100px. The standalone path needs the size and its drag ownership recorded before listeners receive the size change, as the sibling-write path already does.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: standalone resize commits before recording drag ownership
- confidence: sure

## Files read

src/workspace-sizes.ts
src/workspace.ts

<!-- done: 3 findings, files read: 2 -->
