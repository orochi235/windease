## The generated strip example has no resize handles
- where: src/react/stories/presetCode.tsx:23 (nodeProps)
- scenario: Copy the JSX under Exotic Strip's Blender or Acme preset into a provider with the strip strategy registered → the panes lay out, but there are no seams to grab. The live story enables affordances, while the generated Zone relies on the default that suppresses them, so the example cannot demonstrate the preset's resize behavior.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: affordance rendering omitted from generated zone props
- confidence: sure

## The code tabs leave keyboard users without a dependable way to scroll the listing
- where: src/react/stories/presetCode.tsx:213 (PresetCode)
- scenario: Select Data for a pack preset with a long listing, then press Tab to enter the content → the capped overflow panel has neither a tab stop nor focusable descendants. In browsers that require an explicit tab stop for scroll containers, focus leaves the widget, so keyboard scrolling cannot reach the rest of the listing.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: scrollable tab panel omitted from tab order
- confidence: sure

## Abbreviated JSX can throw when mounting its final pinned pane
- where: src/react/stories/presetCode.tsx:91 (presetJsx)
- scenario: Build a nine-window Emacs side strip with emacsFrame, which generates consecutive pin indices zero through eight, and copy its JSX listing → the listing keeps the first seven windows and the final window, which still declares pinned={8}. The parent now has eight children, so reconciling the last window throws PinIndexError. A shortened listing should still mount when copied.
- evidence: read
- severity: low
- fix:
- size: function
- cause: child elision keeps absolute pin indices from the full sibling list
- confidence: sure

## A viewport override gives the map and the example different sizes
- where: src/react/stories/presetCode.tsx:222 (PresetCode)
- scenario: Pass a 600px viewport override to display a pack preset designed for 960px → the strategy map uses 600px, the Properties table reports 960px, and the JSX root still declares 960px. The three views should agree on the viewport being presented, especially when the width changes the number of packed columns.
- evidence: read
- severity: low
- fix:
- size: function
- cause: viewport override reaches only the strategy map
- confidence: sure

## Printed preset data loses an own property named __proto__
- where: src/react/stories/presetCode.tsx:144 (literal)
- scenario: Name a preset pane __proto__ and supply its label with titles, which builds an own entry for that ID → evaluating the Data tab's generated object literal sets the nodes object's prototype instead of creating that entry. presetTree checks for an own entry and the rebuilt pane loses its label.
- evidence: read
- severity: low
- fix:
- size: line
- cause: object-literal prototype setter emitted for an ordinary data key
- confidence: sure

## A leaf-only preset prints a Panel that cannot mount
- where: src/react/stories/presetCode.tsx:58 (presetElement)
- scenario: Give a preset a single standalone node as its mechanics, for example { id: 'status', meta: { title: 'Status' } }. presetToStore creates a visible root with focus, but presetElement and the printed JSX produce a Panel without a parent. Panel throws on mount.
- evidence: read
- severity: low
- fix:
- size: design
- cause: leaf capability mapped unconditionally to a parent-required binding
- confidence: sure

## Files read

src/react/stories/board-cards.ts
src/react/stories/presetCode.tsx
src/react/stories/share-label.ts

<!-- done: 6 findings, files read: 3 -->
