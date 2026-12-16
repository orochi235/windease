## A filtered pinned sibling can make a fast drag preview show the wrong order
- where: src/container-host/compute.ts:143 (compute)
- scenario: A grid host filters out P through includeChild, but the store order is X, A, P, B with P pinned at slot 2. Preview a same-parent move of X to visible seam 2 with setPreview and no explicit insertOrder. The fast path cannot see P and draws A, X, B after translating the seam. Pin settlement puts X at slot 3 and produces A, B, P, X, so the host should draw A, B, X.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pin eligibility checked after child filtering
- confidence: sure

## Asynchronously changing intrinsic widths can leave content-sized panes at their old size
- where: src/container-host/dom.ts:155 (observeNatural)
- scenario: A width-by-content pane contains a block image with a fixed CSS height and intrinsic width. Its source finishes loading after the first measurement. The measurement wrapper still fills the pane and has the same height, and loading the source does not mutate the DOM. Neither observer takes another max-content measurement, so the pane retains the pre-load width instead of growing with the image.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: intrinsic measurement watches only wrapper size and DOM mutations
- confidence: sure

## Replacing a natural measurement can install observers after the host is destroyed
- where: src/container-host/dom.ts:131 (observeNatural)
- scenario: Measure a child, read the layout, and then replace its observed element on the same host. A headless binding subscribed to layout changes synchronously destroys the host when removing the old measurement invalidates it. destroyDom clears naturalObserver; observeNatural resumes, installs the new target and its optional observers, then throws calling observe on null. The replacement should stop once the binding has been torn down.
- evidence: read
- severity: low
- fix:
- size: function
- cause: registration resumes after synchronous invalidation teardown
- confidence: sure

## Reusing a preview request can leave nested sizing changes out of the layout
- where: src/container-host/inputs.ts:92 (setPreview)
- scenario: Extend the reusable request pattern in container-host.insert-preview.test.ts to supply an incoming horizontal strip pane with insertItem.placement.size.w of 80 in a viewport that fits either width. Read the preview, update that width in place to 160, and submit the same request again. The saved request shares the nested placement, so the change compares equal and layout still returns the cached 80-pixel placement. Resubmitting should reflect the new width just as resubmitting a changed insertIndex does.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shallow copy aliases nested preview inputs
- confidence: sure

## A stationary pointer keeps stale coordinates when a transform leaves the same bounds
- where: src/container-host/dom.ts:217 (observePointer)
- scenario: Hold the pointer off center over a layout element while a CSS keyframe animation flips an ancestor horizontally using a step from scaleX(1) to scaleX(-1) about its center. The flip changes which layout point is under the cursor but leaves the bounding rectangle intact. CSS animation does not mutate the class or style attribute at the step, and the frame loop skips reprojection, so the strategy keeps the old point until another pointer or scroll event.
- evidence: read
- severity: low
- fix:
- size: function
- cause: bounding rectangle used as the full coordinate mapping
- confidence: sure

## Width-by-content reports border-box width for a border-box measurement element
- where: src/container-host/dom.ts:33 (maxContentWidth)
- scenario: A direct observeNatural caller uses an inner element with box-sizing: border-box and 10 pixels of padding on each side, plus a separate chrome element. For 100 pixels of intrinsic content, max-content reads 120 pixels, while ResizeObserver's ordinary width reads 100 and reportNatural independently adds chrome. Switching on max-content therefore changes which decorations count even for content that never wraps. Both paths should measure the inner content box and add the supplied chrome consistently.
- evidence: read
- severity: low
- fix:
- size: function
- cause: computed CSS width and observer width use different boxes
- confidence: sure

## A promoted empty container's preview ignores changes to drag acceptance
- where: src/container-host/inputs.ts:116 (collapseKey)
- scenario: In a strip using collapse({ to: 0, dragTo: 80 }), preview dragging a leaf out of a two-child autoUnsplit group into its parent. The survivor is an empty container that initially accepts the drag. The preview lays the survivor out at 80 pixels in the group's slot. Change the drag's acceptance of the survivor to false and call setDrag while keeping the preview. The cache key still examines the original nonempty group and the incoming leaf, so the survivor's preview stays at 80 instead of collapsing to 0.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts
- size: function
- cause: collapse invalidation ignores projected survivors
- confidence: sure

## Files read

src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts

<!-- done: 7 findings, files read: 5 -->
