## Refused navigation can still scroll the story
- where: src/react/stories/NavigationPolicy.stories.tsx:138 (WrappingAtTheEnds)
- scenario: On a short browser viewport, scroll down, focus Bravo on the custom board, and press Up. The policy refuses the focus move, but FocusProvider returns before preventing the browser's default arrow-key scroll, so the page can move despite the story saying nothing happens.
- evidence: read
- severity: low
- size: line
- cause: demo prose conflates focus refusal with cancellation of the key event
- confidence: sure

## Both comparison boards overflow a narrow story viewport
- where: src/react/stories/NavigationPolicy.stories.tsx:101 (Board)
- scenario: Open the story at 390 CSS pixels, or zoom a desktop browser until the story area is that narrow. Each Container forces a 460-pixel width and the shared nonwrapping flex row puts the custom board to the right of the built-in board. The comparison requires horizontal scrolling and even one board cannot fit at once.
- evidence: read
- severity: low
- fix: src/react/stories/policies.css
- size: function
- cause: fixed-width boards in a nonwrapping row
- confidence: sure

## Generated preset JSX drops saved state on arrange-locked containers
- where: src/react/stories/presetCode.tsx:36 (nodeProps)
- scenario: Render the locked stack fixture from src/nuts/preset.test.ts via presetElement or its generated JSX. The zone installs lock.arrange before reconciling state, so the declared { saved: true } is skipped. presetToStore installs that state with force and leaves the arrange lock intact.
- evidence: read
- severity: medium
- fix: src/react/presets/zone/Zone.tsx
- size: function
- cause: saved state is supplied only through lock-gated reconciliation
- confidence: sure

## Generated JSX skips preset pins under a parent's arrange lock
- where: src/react/stories/presetCode.tsx:45 (nodeProps)
- scenario: Add lock: { arrange: true } to the root of the nine-pane pin fixture in src/react/stories/presetCode.test.ts, with pane-8 pinned to slot 8. presetToStore installs the pin with force. The generated tree passes it as a pinned prop after the parent is locked, so reconcilePinned skips it and the pane has no pin.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts, src/react/presets/reconcile.ts
- size: function
- cause: initial pin restoration uses lock-gated prop reconciliation
- confidence: sure

## Abbreviated pack listings omit the item that demonstrates the preset
- where: src/react/stories/presetCode.tsx:131 (presetJsx)
- scenario: Open JSX for Pinterest home feed. The retained seven leading cards and final card exclude the full-bleed shopping spotlight at index 9, so the example no longer exercises the masonry span described by the story. The Data tab's prefix-and-tail selection omits that item too.
- evidence: read
- severity: medium
- size: design
- cause: abbreviation selects by position without preserving scenario-defining items
- confidence: sure

## Abbreviated Mechanics and Data can describe incompatible trees
- where: src/react/stories/presetCode.tsx:317 (PresetCode)
- scenario: Copy the Mechanics and Data listings for excel-frozen-panes into a Preset. Mechanics shows only eight of the 300 cells, but Data still contains metadata for every original cell. presetTree rejects the first metadata key for an omitted cell before the example can load.
- evidence: read
- severity: medium
- size: design
- cause: the two listings abbreviate independently of node references
- confidence: sure

## The grid JSX example omits its resize handles
- where: src/react/stories/presetCode.tsx:31 (nodeProps)
- scenario: Render the JSX from excel-frozen-panes with the grid strategy registered. The grid declares resizable: true and its story enables Container affordances, but the generated Zone has no affordances prop. ZoneShell suppresses the grid seams, so the example cannot resize the tracks.
- evidence: read
- severity: medium
- size: line
- cause: affordances enabled only for strip
- confidence: sure

## JSX abbreviation can omit the pane selected by zoom
- where: src/react/stories/presetCode.tsx:132 (presetJsx)
- scenario: Extend the tmux-zoomed strip preset to ten panes and set zoom to the ninth pane. The JSX preserves that zoom ID but emits the first seven and the tenth pane. The strip cannot find the zoom target and lays out the row instead of opening the editor at full size. A stack's zoom target can be lost the same way.
- evidence: read
- severity: medium
- size: function
- cause: child retention checks stack activeId and initial focus but ignores zoom
- confidence: sure

## A valid root-only preset becomes a Panel that requires a parent
- where: src/react/stories/presetCode.tsx:67 (presetElement)
- scenario: Use the documented PresetNode shape for one standalone pane, with mechanics: { id: 'editor' } and no strategy or children. presetToStore registers a focusable root. presetElement renders a root Panel with no parent and its binding throws. The JSX listing emits the same invalid tree.
- evidence: read
- severity: low
- size: design
- cause: every strategy-free node is treated as a child Panel
- confidence: sure

## Generated stacks can choose the wrong fallback tab on mount
- where: src/react/stories/presetCode.tsx:50 (nodeProps)
- scenario: Render a stack with activeId: 'b', fallback: 'next', and children a, b (hidden), c, in that order, as in the state and visibility fixture in src/nuts/preset.test.ts. Each Panel binding runs its own show/hide in its layout effect. When b hides, a has been shown and c is still mounted, so fallback selects a. presetToStore shows every child before applying hidden flags, so it selects c.
- evidence: read
- severity: medium
- fix: src/react/presets/reconcile.ts, src/react/useNodeBinding.ts
- size: design
- cause: declarative lifecycle initialization interleaves show and hide per child
- confidence: sure

## A positive share can display as zero after a seam drag
- where: src/react/stories/share-label.ts:7 (shareLabel)
- scenario: In the 3840-by-2160 Trading Desk story, shrink Quote board to one layout pixel with its lower seam. That pane has no minimum height, and the strip stores the positive extent as a share of the 2144-pixel budget, about 0.000466. The readout says h 0.000, even though a zero share is ignored by strip and dragging all the way to zero writes a fixed pixel size instead.
- evidence: read
- severity: low
- size: line
- cause: fixed decimal rounding erases small positive shares
- confidence: likely

## Files read

src/react/stories/NavigationPolicy.stories.tsx
src/react/stories/presetCode.tsx
src/react/stories/share-label.ts

<!-- done: 11 findings, files read: 3 -->
