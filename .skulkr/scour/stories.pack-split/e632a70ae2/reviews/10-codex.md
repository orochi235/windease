## An implicit pin can steal a later pane's explicit slot in generated JSX
- where: src/react/stories/presetCode.tsx:45 (nodeProps)
- scenario: Declare strip children A, B, C in that order with A pinned: true and C pinned: 0. presetToStore resolves C's explicit pin first, giving C slot 0 and A slot 1. The generated elements and unabridged listing pass A's boolean pin through unchanged. A's layout effect claims slot 0 before C runs, so C is routed around it and remains in slot 1. Later reconciliation still sees A holding slot 0.
- evidence: read
- severity: medium
- fix: src/react/stories/presetCode.tsx
- size: function
- cause: pins applied in declaration order
- confidence: sure

## Adding or removing initial focus remounts every pane in the preset
- where: src/react/stories/presetCode.tsx:76 (presetElement)
- scenario: Rerender the declarative tree in the same Provider with the same nodes after adding data.initialFocus to select an existing editor. The root changes from Zone to PresetInitialFocus, so React tears down the old subtree and registers it again, losing pane state and live layout edits such as resized gutters. Selecting an initial focus target only needs a focus write. Removing initialFocus causes the same remount.
- evidence: read
- severity: medium
- fix: src/react/stories/presetCode.tsx
- size: function
- cause: conditional wrapper changes root component type
- confidence: sure

## Abbreviated JSX can switch a stack to a different visible tab
- where: src/react/stories/presetCode.tsx:131 (presetJsx)
- scenario: Give a ten-tab stack no activeId and mark tabs 0 through 7 hidden. The full stack selects tab 8 as its first visible child. The default JSX listing keeps tabs 0 through 6 and tab 9, so mounting it selects tab 9. The listing's active-tab exception checks only the configured id and misses the fallback tab.
- evidence: read
- severity: medium
- fix: src/react/stories/presetCode.tsx
- size: function
- cause: fallback tab excluded from child selection
- confidence: sure

## Abbreviated JSX can leave a zoomed strip with no zoom target
- where: src/react/stories/presetCode.tsx:132 (presetJsx)
- scenario: Use the three-pane tmux-zoomed preset with presetJsx(preset, 2). The printed strip still declares zoom: 'tz-vim', but only the shell and logs panes are emitted. Mounting the snippet shows the regular strip with gutters instead of the editor filling it. The same failure occurs at the default budget when a longer strip's zoom target is in the omitted range.
- evidence: read
- severity: medium
- fix: src/react/stories/presetCode.tsx
- size: function
- cause: zoom target excluded from child selection
- confidence: sure

## The generated Amiga layout omits the controls that move and restack screens
- where: src/react/stories/presetCode.tsx:31 (nodeProps)
- scenario: Copy the JSX for amiga-workbench-screens into its Provider and strategy registry. The desktop config requests title-bar dragging and depth controls, but the generated Zone leaves affordances disabled. The user cannot slide the front screen down or use its depth button, both of which work in the story.
- evidence: read
- severity: medium
- fix: src/react/stories/presetCode.tsx
- size: line
- cause: affordances enabled only for strip
- confidence: sure

## The generated Chrome stack gives users no way to switch tabs
- where: src/react/stories/presetCode.tsx:68 (presetElement), src/react/stories/presetCode.tsx:97 (presetJsx)
- scenario: Mount the generated chrome-150-tabs JSX with the same strategy registry as the story. The stack strategy places the active page and reports the other pages as unplaced. Its header band is only geometry, and the generated Zone supplies no tab strip or activation handler. The band is empty and the user cannot select any of the other tabs included in the listing.
- evidence: read
- severity: medium
- fix: src/react/stories/presetCode.tsx
- size: design
- cause: generic zone omits stack tab chrome
- confidence: sure

## Files read
src/react/stories/NavigationPolicy.stories.tsx
src/react/stories/presetCode.tsx
src/react/stories/share-label.ts
<!-- done: 6 findings, files read: 3 -->
