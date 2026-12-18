## Keyboard reorder disables the focused toolbar button
- where: src/react/stories/Announcements.stories.tsx:99 (Controls)
- scenario: Select Console, move keyboard focus to “send to front,” and press Enter. The reorder puts Console at index 0, so the same render disables the active button and the browser drops focus. The story says keyboard focus stays in the toolbar, but it provides no focus transfer to another toolbar control.
- evidence: read
- severity: low
- fix: e2e/announcements.spec.ts
- size: function
- cause: disabling the active control after a successful reorder
- confidence: sure

## Releasing a palette leaves a placement value that changes on JSON round-trip
- where: src/react/stories/ContentSizing.stories.tsx:80 (ReleaseSize)
- scenario: Drag the first gutter to pin Palette 1, then click its release button. The story writes size: { h: undefined } because the gutter only set h. The placement patch merges at the top level and keeps that nested property. serialize() includes it in memory, while encoding and parsing the snapshot drops it and leaves size: {}. Releasing the only explicit axis should delete size, and releasing h alongside an explicit w should store only w.
- evidence: read
- severity: low
- fix: src/react/stories/ContentSizing.stories.tsx
- size: line
- cause: using a top-level deletion sentinel inside a replacement object
- confidence: sure

## Files read

src/react/stories/AcceptPolicy.stories.tsx
src/react/stories/AffordanceTuning.stories.tsx
src/react/stories/Announcements.stories.tsx
src/react/stories/CanvasHost.stories.tsx
src/react/stories/Channels.stories.tsx
src/react/stories/CollapsePolicy.stories.tsx
src/react/stories/ContentSizing.stories.tsx
src/react/stories/Controlled.stories.tsx

<!-- done: 2 findings, files read: 8 -->
