## A diagonal construction segment expands the bounds of an SVG fill
- where: src/react/path-bounds.ts:115 (pathBounds)
- scenario: A motif path with a filled rectangle followed by a stray diagonal pen segment, such as `M0 0 H40 V30 H0 Z M200 200 L300 300`, fills only the rectangle. The second subpath has positive width and height but its implicit closing edge retraces the line, so it adds no ink. The bounds still extend to (300, 300), which makes motif grounding in `src/react/stories/board-art.ts` use the invisible segment as its baseline.
- evidence: read
- severity: low
- fix:
- size: function
- cause: axis-aligned bounds used as a test for nonempty fill
- confidence: sure

## A wrapper hides an inner strategy replacement from held seams
- where: src/react/press-binding.ts:63 (strategyDefinition)
- scenario: Hold a strip gutter forwarded through `floatingStrategy(warp(stripStrategy, ...))` and change the inner Warp tilt while the same pane IDs and gutter remain. Warp changes its press signature, but the floating wrapper records the inner strategy under the symbol used by `withInnerStrategy`. The wrapper's enumerable string-keyed hook sources still match and its signature is absent, so a later pointer sample continues the old press in the replacement projection.
- evidence: read
- severity: medium
- fix: src/layout/inner-config.ts
- size: function
- cause: strategy identity omits the wrapped strategy
- confidence: sure

## A strategy implemented with prototype methods can change under a held seam
- where: src/react/press-binding.ts:63 (strategyDefinition)
- scenario: A registry swaps between two class instances with the same own `name` and the same gutter output, but with different prototype `reduce` methods, for example one that moves both neighboring panes and one that moves one. Both instances structurally implement the strategy interface. The held resize still matches because the fingerprint sees only own enumerable fields. The next move dispatches the replacement reducer from the old press.
- evidence: read
- severity: low
- fix:
- size: function
- cause: strategy hook fingerprint ignores prototype methods
- confidence: sure

## A signature change leaves a custom seam's armed gesture alive
- where: src/react/press-binding.ts:251 (bindingKey)
- scenario: Use the README's custom seam pattern with `useGesture` and its direct `commitBury` on release. Arm a pane, then replace the strategy with one having the same hooks and control IDs but a different `pressSignature`, for example by changing the tilt of a warped strip. `sameBinding` detects the change and the wrapper retires its old callbacks, but the React key stays the same and the seam's own Gesture remains armed. Releasing can still hide or destroy the pane through the direct store call. The old press should end when the strategy signature changes.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: function
- cause: custom component key omits press signature changes
- confidence: sure

## A placed width-only pane can feed its allocated height back to a packer as its natural height
- where: src/react/measure.tsx:74 (MeasuredContent)
- scenario: Give a shelf card `sizing: { w: 'content' }` and a preferred fallback of 120 by 60 pixels, with content whose natural height is 100 pixels. The preferred size lets the shelf place it before the first observation. The measuring box now fills the 60-pixel slot, so the observer reports the slot height and the shelf's natural-size input never sees the actual 100-pixel height. This can leave the card clipped or make subsequent shelves overlap its content. The card can fill its allocated box while the packer receives an independent natural height.
- evidence: read
- severity: medium
- fix: src/container-host/dom.ts
- size: design
- cause: observed height is the layout output on a strategy that consumes both measured axes
- confidence: sure

## Files read

src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/node-registration-key.ts
src/react/path-bounds.ts
src/react/placement-hosts.ts
src/react/press-binding.ts

<!-- done: 5 findings, files read: 7 -->
