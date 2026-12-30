## Tab selection misses the flowed page in a view with a separate strategy instance
- where: src/focus/arrangement.ts:401 (pageStateFor)
- scenario: Attach two hosts of one container using separately constructed `pageStrategy(stackStrategy)` instances under the same ID. Set flowed mode, put First and Second on separate pages in the first host, and let the default host admit First only. Calling `store.setActiveChild(root, second)` accepts Second as a tab, but the page lookup skips the host that draws it because its strategy object differs. The selection writes Second as active while leaving the first host on page zero, where it still draws First.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: host admission and page selection use different strategy matching rules
- confidence: sure

## Reusing a container ID can silence a move to a replacement container
- where: src/focus/announcer.ts:226 (bindAnnouncer)
- scenario: In one transaction move the focused Editor out of its one-pane root, unregister the empty root, register a newly titled root with the same ID, and move Editor into it. The deferred announcement treats the destination as the original parent. Editor is still first of one in both projections, so the move to the replacement root is silent.
- evidence: read
- severity: low
- fix:
- size: function
- cause: round-trip detection compares parent IDs without registration identity
- confidence: sure

## Directional fallback can start from a pane the geometry source says is unplaced
- where: src/focus/resolve.ts:49 (directional)
- scenario: A headless host uses a custom dock without a visibility hook. Its geometry reports Editor's cached rectangle and `isPlaced(Editor) === false` after the dock pages Editor out, while Logs is still visible directly to its right. With currency unspecified, Right from the model selection uses Editor's old box and returns Logs. An unplaced pane should have no origin for a directional search, as it does when the strategy supplies the same unplaced answer.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: source rectangle validation skips explicit placement exclusion
- confidence: sure

## One stale measurement can reverse the cycle order of other roots
- where: src/focus/resolve.ts:155 (cycleOrder)
- scenario: Register standalone focusable roots A, B, and C in that order. The host draws B above A and keeps both measurements current. If C's measurement is stale after a layout change, the cycle order becomes A, B, C. From B, Cycle Next skips the still-current A and selects C. B and A have comparable current page coordinates and should retain their spatial order.
- evidence: read
- severity: low
- fix:
- size: function
- cause: a stale leaf switches the entire tree to structural order
- confidence: sure

## Flowed tab selection paginates with the pointer in the wrong coordinate space
- where: src/focus/arrangement.ts:449 (pageStateFor)
- scenario: A headless host wraps a pointer-aware stack strategy in a flowed pager with a 24px top bar. The inner strategy fits one item per page when its local pointer y is below 20, and fits three otherwise. With a host pointer at y=32 and three tabs, the rendered pager uses y=8 and puts the third tab on page 2. Selecting the third tab through `setActiveChild` paginates with y=32, finds it on page 0, and leaves the rendered pager on the first tab.
- evidence: read
- severity: low
- fix:
- size: function
- cause: page selection changes the viewport but leaves the pointer in outer coordinates
- confidence: sure

## Files read

src/focus/announced-order.ts
src/focus/announcer.ts
src/focus/arrangement.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts

<!-- done: 5 findings, files read: 8 -->
