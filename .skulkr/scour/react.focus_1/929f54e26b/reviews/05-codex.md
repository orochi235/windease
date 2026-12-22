## A nested store can intercept another store's pane focus
- where: src/react/focus/domFocusAdapter.ts:63 (focusWrapper), src/react/focus/domFocusAdapter.ts:217 (focusOwner)
- scenario: Render a nested Store Provider without a nested FocusProvider, with its pane "editor" before the outer store's own "editor" inside the outer FocusProvider. Both wrappers pass the same DOM scope test. Presenting outer "editor" can focus the inner editor, and clicking the inner editor can select outer "editor" in the outer store. The renderer ownership check already used by the geometry path should also constrain DOM lookup and attribution.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: DOM focus matches ids without checking renderer ownership
- confidence: sure

## A boxless focus root can miss reattachment inside a shadow tree
- where: src/react/focus/ancestry-watch.ts:44 (watchAncestry)
- scenario: A host temporarily removes the mounted element containing a FocusProvider, lets the removal observer run, and inserts that element into an open shadow root. With the shipped display: contents styling, the watched provider has no box to deliver a ResizeObserver arrival, and a document subtree observer cannot see the insertion inside the shadow tree. The provider keeps its old ancestry and misses visibility changes on its new ancestors until another path happens to rescan.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shadow reattachment detection relies on the watched element having a box
- confidence: sure

## Multiple visible renderings of the entry pane each receive a Tab stop
- where: src/react/focus/FocusProvider.tsx:385 (FocusProvider)
- scenario: Render two visible Containers for the same parent inside one FocusProvider, as supported by the geometry ownership machinery, then select a pane that both draw. The binding gives each renderer the same selected node id, and both wrappers set tabIndex to 0. Pressing Tab from the first copy can land on the second copy instead of leaving the layout as documented.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/shell/PresetShell.tsx, src/react/presets/shell/imperative-children.tsx
- size: design
- cause: roving focus identifies a node without identifying its rendered wrapper
- confidence: sure

## Delayed CSS visibility changes leave the Tab stop on the wrong pane
- where: src/react/focus/FocusProvider.tsx:419 (FocusProvider)
- scenario: Put the focused pane inside a fixed-size wrapper that applies visibility: hidden after a CSS transition delay when a class changes. The class observer runs while computed visibility still reports visible. Once visibility switches, no DOM attribute or box size changes, and the provider has no transition completion listener. Its one Tab stop remains on the hidden pane until another update instead of moving to an available pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: visibility tracking stops at the initiating mutation
- confidence: likely

## Visibility observation misses the light DOM of slotted panes
- where: src/react/focus/FocusProvider.tsx:457 (FocusProvider), src/react/focus/pane-scopes.ts:65 (createPaneScopes)
- scenario: Mount FocusProvider in an open shadow root with a slot under its wrapper and portal panes into the host's light DOM, so they project through that slot. Set inert on the currently selected light-DOM pane while focus is outside the layout. The provider observes its DOM subtree and shadow trees, but none of those observations cover the slotted pane's attributes, and inert changes neither assignment nor box size. Tabbing into the layout can skip it entirely because the provider never assigns another entry pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: observation follows shadow roots without following the assigned elements
- confidence: likely

## Files read

src/react/focus/FocusProvider.tsx
src/react/focus/ancestry-watch.ts
src/react/focus/domFocusAdapter.ts
src/react/focus/geometry-owner.ts
src/react/focus/pane-scopes.ts

<!-- done: 5 findings, files read: 5 -->
