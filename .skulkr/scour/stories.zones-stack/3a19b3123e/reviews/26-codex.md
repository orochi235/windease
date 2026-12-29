## Dropping an inbox window on a desktop page button moves it to the current desktop
- where: src/react/stories/Pages.stories.tsx:203 (Desktops)
- scenario: With Page 1 showing, drag Photos from the inbox and release over the Page 2 button → the desk accepts the drop through its default resolver, and the page strategy assigns Photos to Page 1. The same switcher in Flowed reserves its buttons from drops, so releasing over a page control should leave the drag source in place.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: desk drop resolver covers the page controls
- confidence: sure

## Flowed tiles have no keyboard focus entry point
- where: src/react/stories/Pages.stories.tsx:296 (Flowed)
- scenario: Tab through the Paged tiles demo → focus reaches the section, page controls and Add a tile, while each tile wrapper has tabIndex=-1. An arrow from the section cannot reach a tile either. Flowed declares focusable tiles and handles Page Up and Page Down from a focused tile, but omits the FocusProvider that would let a keyboard visitor focus one.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing focus binding around the tile container
- confidence: sure

## The Pages stories put interactive content outside a phone-width viewport
- where: src/react/stories/Pages.stories.tsx:194 (Desktops), src/react/stories/Pages.stories.tsx:304 (Flowed)
- scenario: Open the previews at 360 CSS pixels wide → Desktops uses a fixed 760px row, putting the later page buttons and part of the drop target off-screen. Flowed lays out a fixed 440px launcher, with part of the fourth tile column and the switcher beyond the viewport. A user has to pan sideways to reach controls or drag destinations that the stories could lay out in the available width.
- evidence: read
- severity: low
- fix: src/react/stories/pages.css
- size: function
- cause: fixed-width pager hosts
- confidence: sure

## Playground controls repeat names without identifying their zones
- where: src/react/stories/Playground.stories.tsx:435 (ZoneControls)
- scenario: Tab through the Playground with a screen reader → Main, Sidebar and Dock each expose checkboxes named `lock.accept`, `lock.dragOut` and `allowsPinning`. Main and Sidebar also expose identical `maxItems` names. The visual title is a sibling header with no programmatic relationship to the controls, so a user hearing the focused control cannot tell which zone it changes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing named control group
- confidence: sure

## The Playground snapshot output has no accessible name
- where: src/react/stories/Playground.stories.tsx:347 (Playground)
- scenario: Activate Snapshot and tab to the generated JSON → the read-only textarea has no associated label or accessible name. A screen-reader user navigating by form controls cannot identify the field as the snapshot to copy.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unlabeled textarea
- confidence: sure

## Recursive split gutters extend beyond narrow previews
- where: src/react/stories/RecursiveSplit.stories.tsx:104 (SplitResize)
- scenario: Open SplitResize in a 360px preview → the canvas renders 720px wide at full scale. The outer gutter is about 360px from the canvas's left edge and the inner horizontal split's vertical gutter sits farther right. A visitor has to pan the page sideways to reach the controls that operate the demo.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed logical viewport displayed without fitting
- confidence: sure

## Files read
src/react/stories/Pages.stories.tsx
src/react/stories/ParallelZonesDnd.stories.tsx
src/react/stories/Playground.stories.tsx
src/react/stories/PresetInfo.tsx
src/react/stories/PresetPicker.tsx
src/react/stories/PresetStyle.tsx
src/react/stories/RecursiveSplit.stories.tsx

<!-- done: 6 findings, files read: 7 -->
