## Shrinking Blender’s main area overflows its Properties editor before the outer seam stops
- where: src/nuts/strip-scenarios/presets/blender.ts:84 (BLENDER_PRESETS)
- scenario: Open blender-layout-workspace and drag the divider above the Timeline upward until the main area is 40px tall. The parent permits the drag down to 26px. The Outliner and Properties each need 26px plus their 2px gap, so the right column lays out 54px of content in 40px. The outer divider should stop at the combined floor while both editors are present.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: parent height floor omits the stacked child floors and gap
- confidence: sure

## Acme’s sliver windows have no pointer-accessible reorder grip
- where: src/nuts/strip-scenarios/presets/acme.ts:56 (ACME_PRESETS)
- scenario: Open acme-column and try to move dat.h or fns.h using its tag, as for mkfile. Each window is 2px tall. Its full-width trailing seam is 4px high and has another 4px of hit padding on either side, so the resize overlay covers every point on the clipped tag. A press there goes to a resize seam instead of initiating the advertised window move. The preset needs a reachable grip even for windows it intentionally renders below the tag floor.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticStrip.stories.tsx
- size: function
- cause: overlapping resize hit area covers the only reorder handle
- confidence: sure

## Files read

src/nuts/strip-scenarios/helpers.ts
src/nuts/strip-scenarios/index.ts
src/nuts/strip-scenarios/pathological.ts
src/nuts/strip-scenarios/presets/acme.ts
src/nuts/strip-scenarios/presets/blender.ts
src/nuts/strip-scenarios/presets/bloomberg.ts
src/nuts/strip-scenarios/presets/emacs.ts
src/nuts/strip-scenarios/presets/firefox.ts
src/nuts/strip-scenarios/presets/index.ts
src/nuts/strip-scenarios/presets/obsidian.ts
src/nuts/strip-scenarios/presets/photoshop.ts
src/nuts/strip-scenarios/presets/slack.ts
src/nuts/strip-scenarios/presets/tmux.ts
src/nuts/strip-scenarios/presets/vscode.ts
src/nuts/strip-scenarios/presets/xcode.ts

<!-- done: 2 findings, files read: 15 -->
