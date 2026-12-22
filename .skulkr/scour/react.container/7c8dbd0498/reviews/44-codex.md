## An active resize can carry over to a replacement container
- where: src/react/AffordanceHandle.tsx:85 (samePress)
- scenario: Hold a strip seam, then replace its parent registration in a store transaction while keeping the panes alive by rehoming them and moving them back to the replacement under the same parent ID. With the same strategy and pane order, the next move or release still passes the press check and can resize the replacement using the old press origin and bury capture. The press should end when its parent registration ends.
- evidence: read
- severity: low
- fix:
- size: function
- cause: press identity omits the parent registration
- confidence: sure

## An abandoned render can discard the committed DOM order of placed panes
- where: src/react/Container.tsx:714 (StoreContainer)
- scenario: In a raised placed layout, bring A to the front so store order differs from the retained DOM order. Start a React transition that removes A's chrome and suspends in the overlay. The suspended render deletes A from firstSeen, even though its pane stays mounted. A subsequent committed render with the original chrome puts A back at the end of the DOM without any change to the set of committed panes. This defeats the stable slots used to keep an actively pressed element in place.
- evidence: read
- severity: low
- fix:
- size: function
- cause: render mutates the committed slot map
- confidence: sure

## A replacement pane can inherit the wrapping width of the old registration
- where: src/react/Container.tsx:850 (StoreContainer)
- scenario: Remove and recreate a height-by-content pane under the same ID in one store transaction, replacing a narrow placed pane with a pane the strategy initially withholds. If the strategy supplies no unplaced measurement width, the new pane's first measurement wraps at the old pane's cached width, rather than the viewport fallback used for a clean registration. A bounded strategy can then keep rejecting text that would fit at the new pane's correct width.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cached width keyed by node ID without registration identity
- confidence: sure

## Portalled preset children stop following their declared sibling order
- where: src/react/ParentContext.tsx:232 (useChildRegistry.snapshot)
- scenario: Render two keyed Panel children of a preset Zone through a React portal into a separate DOM mount point. Reverse the panels in the portal's JSX while keeping their IDs and DOM elements. Their slots are never sorted by compareOrder because both elements are outside the bound host, and the bound snapshot discards the fresh render observations. An ordinary zone with default sorting keeps the stale store order after the declared order changes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: bound snapshots discard render order for out-of-host children
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 4 findings, files read: 6 -->
