## Page scrolling leaves a host’s visible rect at the old offset
- where: src/container-host/dom.ts:382 (observeScroll)
- scenario: A host binds observeScroll(document.scrollingElement) while the page starts at the top. Scrolling the window by 200px changes the scrolling element’s scrollTop, but the page scroll event targets the document and the adapter listens for scroll on the element. With no pointer observer currently tracking a pointer, the layout keeps its old visible rect and sticky offsets until a resize or another sample.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: listening on the element for a document scroll
- confidence: sure

## A preview with an extra inner depth can paint over an outer sibling at the same depth
- where: src/container-host/outcome-preview.ts:478 (reservePreviewDepths)
- scenario: An outer strategy gives two overlapping slots the same z and the render order places the second on top. The first becomes a new wrapper whose registered inner strategy emits two depths. The first wrapper’s highest inner pane and the later sibling get the same flattened z, so drawing the incoming preview pane after the existing panes puts it above that sibling. The corresponding committed wrapper stacks as a unit below the sibling.
- evidence: read
- severity: low
- fix:
- size: function
- cause: adjacent equal-depth slots share the last reserved depth
- confidence: likely

## A max-content probe misses text edits in an assigned slot
- where: src/container-host/dom.ts:321 (watchIntrinsicWidth)
- scenario: A measurement element inside a web component’s open shadow root wraps a slot. Its width is constrained to 160px, and the assigned light-DOM span changes from one unbroken label wider than 160px to a longer unbroken label. The measured box remains 160px wide and one line high. The content observer watches the measurement element and its DOM descendants, which excludes the assigned span, and changing its text does not change the slot assignment. The host keeps the old unwrapped width.
- evidence: read
- severity: low
- fix:
- size: function
- cause: intrinsic width observation follows DOM descendants only
- confidence: sure

## Preview affordances keep a stale live target check after a collapse policy changes
- where: src/container-host/outcome-preview.ts:533 (livePreviewHandles)
- scenario: A headless host uses a collapse policy backed by application state and a strategy that changes a seam’s affected panes when a child collapses. It shows a drop preview with the seam, then the app changes the policy’s answer and calls setDrag again with the same drag input. The host can detect the changed row and recompute the preview, but its live-affordance memo still has the same store version, input key, drag identity and measurements. The preview compares against the old affected panes, while dispatch lays out the live row with the new ones.
- evidence: read
- severity: medium
- fix: src/container-host/inputs.ts
- size: function
- cause: memoized affordances omit a collapse policy dependency
- confidence: sure

## Natural measurement leaves its chrome offsets in the element after teardown
- where: src/container-host/dom.ts:198 (observeNatural)
- scenario: A headless DOM binding observes an element with a chrome shell and sizes its inner box using the chrome custom properties written by the adapter. It disconnects and reuses the element without chrome. The old padding and border deductions are still set on the element, and a new binding without chrome never writes them, so the reused content box keeps the old shell’s deductions.
- evidence: read
- severity: low
- fix:
- size: function
- cause: teardown disconnects observers without restoring inline properties
- confidence: sure

## Files read

src/container-host/ancestry.ts
src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/outcome-preview.ts

<!-- done: 5 findings, files read: 7 -->
