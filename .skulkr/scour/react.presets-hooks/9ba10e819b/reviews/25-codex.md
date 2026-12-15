## Native focus scrolling leaves a clipped Zone’s own panes at their old coordinates
- where: src/react/focus/usePublishGeometry.ts:262 (usePublishGeometry)
- scenario: A 300px Zone uses its default `overflow: hidden` shell, an explicit `style={{ width: 300 }}`, and a horizontal scroll-mode strip whose fixed-width panes total 600px. Tab into an input in a clipped pane. The browser scrolls the Zone itself to reveal focus. With no separate scroll wrapper, `layout.scroll` stays zero, and `scrolledSlots` excludes the shell. Even a synchronous geometry refresh continues reporting the pre-scroll coordinates, so navigation comparing a pane in this Zone with a pane in another Zone uses the wrong positions.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts
- size: function
- cause: shell scroll is excluded from both geometry offset paths
- confidence: sure

## A nested container across a shadow boundary loses its parent’s target position
- where: src/react/focus/usePublishGeometry.ts:245 (usePublishGeometry)
- scenario: A store-driven Container places a group whose chrome renders the group’s inner Container into a shadow root on a host inside the placement wrapper. React context still identifies the group as placed. During a normal settle animation, the parent publishes the group’s target rect, but `parentElement.closest` cannot see the slot outside the shadow tree. Even a keyboard refresh publishes the group’s children at the animated position while their peers are scored at their target positions.
- evidence: read
- severity: low
- fix: src/react/focus/usePublishGeometry.ts
- size: function
- cause: slot lookup stops at the shadow boundary
- confidence: sure

## Fractional shell borders shift published pane coordinates
- where: src/react/focus/usePublishGeometry.ts:243 (usePublishGeometry)
- scenario: Give a Zone a 1.5px border on a display that renders half CSS pixels, and set a fixed viewport. A placed pane begins at the border’s inner edge, but the publisher uses the rounded nonzero `clientLeft` and `clientTop`. The fractional computed border is used only when those integers are zero. The published rect therefore misses the drawn position, with the error multiplied by any view scale.
- evidence: read
- severity: low
- fix: src/react/focus/usePublishGeometry.ts, src/view-dom.ts
- size: function
- cause: rounded client inset overrides fractional border width
- confidence: sure

`src/react/presets.tsx` is absent from the frozen commit. Commit `4bf2f1c9` split it into the `src/react/presets/` directory. The replacement modules consulted for call context are outside the listed finding scope.

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx

<!-- done: 3 findings, files read: 4 -->
