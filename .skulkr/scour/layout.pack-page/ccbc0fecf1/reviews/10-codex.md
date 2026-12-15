## A truncated justified gallery loses its ragged last-row rule
- where: src/layout/justified.ts:206 (layout)
- scenario: A 300×150 bounded gallery with a 100px target, a 160px gap and aspects 0.5, 0.5 and 2.5 chooses the first two photos for row one and cannot fit row two. The final visible row stays at the 140px fill height, although those two photos fit at the 100px target and justifyLast is off. The bounded search finds that 100px row but its result is discarded because it places the same number of photos.
- evidence: read
- severity: low
- fix:
- size: line
- cause: last-row marker changes only when more items fit
- confidence: sure

## Flat desktop icon configuration rejects overflow values the icon layout honors
- where: src/layout/inner-config.ts:81 (compositeSpec)
- scenario: Configure desktop(grid) with the supported legacy flat config, including overflowMode 'squeeze' or 'unplaced' for the icons. The grid receives the flat bag and uses the value, but the composite config checker reports it as invalid because only the desktop's 'clip' and 'scroll' values survived in the spec.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: function
- cause: outer field spec overwrites the flat inner field spec
- confidence: sure

## Nested assigned pagers overwrite the outer page when a child arrives
- where: src/layout/page.ts:604 (land)
- scenario: Attach a host for page(page(grid)), with both wrappers in assigned mode, outer page 1 selected and inner page 0 selected. Move a child from another container. The outer land hook writes page 1 and the forwarded inner land hook writes page 0 into the same placement key. The arrival disappears from the displayed outer page instead of appearing there.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: wrappers share one persistent page key
- confidence: sure

## The bottom page bar creates overflow inside the viewport
- where: src/layout/page.ts:522 (compose)
- scenario: On a 100px-tall assigned desktop with a 20px bottom bar, a window from y=70 to y=90 is 10px past the inner body's edge but still inside the viewport. Page raises the switcher above the window yet forwards the 10px as bottom overflow, so scroll styles grow the canvas to 110px even though no placement passes the viewport edge.
- evidence: read
- severity: low
- fix:
- size: function
- cause: bottom overflow stays relative to the inner body
- confidence: sure

## A same-parent reorder can preview a page change it never commits
- where: src/layout/page.ts:241 (paginate)
- scenario: Start dragging a child from assigned page 0, then switch to page 1 with a keyboard command and drop it back in the same container. The preview removes the child from page 0 and displays it on page 1. The commit only reorders the child, since the parent did not change, so the child stays on page 0 and disappears from the page that showed the preview.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reorder preview treated as a cross-parent arrival
- confidence: sure

## An inner wrapper's config suppresses warnings for ignored flat options
- where: src/layout/inner-config.ts:65 (compositeSpec)
- scenario: Configure floating(page(grid)) with pages: 4 alongside inner: { pages: 2 }. Floating uses only the nested bag, so the effective count is two. The composite should warn that flat pages is ignored. Because the wrapped page strategy also declares an inner key, the generated conflicts say that inner is ignored when inner is set. The resulting dependency cycle keeps inner from acting as the blocker for pages, so the warning never appears.
- evidence: read
- severity: low
- fix:
- size: line
- cause: reserved inner key included in the flat-key conflicts
- confidence: sure

## Files read

src/layout/inner-config.ts
src/layout/item-place.ts
src/layout/justified.ts
src/layout/layer.ts
src/layout/pack.ts
src/layout/page.ts
src/layout/placement-of.ts
src/layout/preview-items.ts
src/layout/repel.ts
src/layout/resize.ts

<!-- done: 6 findings, files read: 10 -->
