## Refused arrow keys can still scroll the page
- where: src/react/stories/NavigationPolicy.stories.tsx:137 (WrappingAtTheEnds)
- scenario: Tab into the custom board on a scrollable Ladle or guide page and press Up with room to scroll. The policy returns null and FocusProvider exits before preventing the default action, so the page scrolls even though the story says nothing happens. The explanation should distinguish refusing focus navigation from consuming the key.
- evidence: read
- severity: low
- size: line
- cause: focus refusal described as keyboard event suppression
- confidence: sure

## The comparison boards overflow narrow story viewports
- where: src/react/stories/NavigationPolicy.stories.tsx:115 (WrappingAtTheEnds)
- scenario: Open the story on a phone-width viewport or narrow the Ladle preview. The two 460 px containers, their frames, and the flex gap demand over 960 px in a row that cannot wrap. Even the first board is wider than a typical phone. The comparison should remain visible and operable at narrow widths.
- evidence: read
- severity: low
- fix: src/react/stories/policies.css
- size: function
- cause: fixed board width in a nonwrapping row
- confidence: sure

## Generated JSX drops the controls of interactive grid and desktop presets
- where: src/react/stories/presetCode.tsx:31 (nodeProps)
- scenario: Mount the generated JSX for the resizable Grafana grid or the Amiga desktop with its depth control. The strategy config requests those controls, but Zone defaults affordances to false and the generator only enables them for strip. The generated layout should expose the controls configured by the preset.
- evidence: read
- severity: medium
- size: function
- cause: affordance opt-in hard-coded to strip
- confidence: sure

## Generated JSX clips scrolling grids without mounting a scrollport
- where: src/react/stories/presetCode.tsx:37 (nodeProps)
- scenario: Mount the generated Excel frozen-panes JSX with a child limit large enough to retain all rows. It uses the 360 by 125 viewport and the standard clipped Zone without a scroll wrapper or scrollRef. The offscreen rows and columns are unreachable, and the frozen cells cannot respond to scrolling as they do in the story.
- evidence: read
- severity: medium
- size: design
- cause: scroll strategy config emitted without its React scroll binding
- confidence: sure

## The Excel Mechanics and Data excerpts cannot be loaded together
- where: src/react/stories/presetCode.tsx:197 (literal)
- scenario: Combine the displayed Excel frozen-panes Mechanics and Data literals. Mechanics keeps the first seven grid children and the last, while Data still names omitted cells such as cell-G. presetTree throws on the unknown data.nodes key. The excerpts should use the same retained IDs if they are meant to be used together.
- evidence: read
- severity: low
- size: function
- cause: child abbreviation leaves the matching data map intact
- confidence: sure

## An arrange lock suppresses the preset's saved state in JSX
- where: src/react/stories/presetCode.tsx:36 (nodeProps)
- scenario: Render the locked stack fixture from src/nuts/preset.test.ts with lock.arrange true and state { saved: true }. presetToStore seeds the state with force, while Zone reconciles its state prop after installing the lock and skips it. The JSX starts without the saved state.
- evidence: read
- severity: medium
- size: design
- cause: using live prop reconciliation for locked initial state
- confidence: sure

## Implicit JSX pins can occupy an explicitly reserved slot
- where: src/react/stories/presetCode.tsx:46 (nodeProps)
- scenario: Use the supported pinned: true toolbar declaration from src/nuts/preset.test.ts as the first child, followed by a pane with pinned: 0. The imperative loader reserves slot zero for the numeric pin before taking implicit pins. The generated JSX pins the toolbar on its layout effect first, so the second child's pin goes around slot zero. The two trees should agree on which pane holds the reserved slot.
- evidence: read
- severity: medium
- size: function
- cause: implicit and numeric pins applied in JSX declaration order
- confidence: sure

## The focus wrapper accepts a hidden initial focus target
- where: src/react/stories/presetCode.tsx:82 (PresetInitialFocus)
- scenario: Combine the initialFocus and hidden declarations exercised in src/nuts/preset.test.ts by setting initialFocus to a hidden editor. presetToStore rejects the preset before registration. presetElement mounts the tree and calls focusNode on the hidden editor, which can set the focus record without a visible target. The generated path should enforce the same initial-focus eligibility.
- evidence: read
- severity: low
- size: function
- cause: initial focus applied without validating the merged tree
- confidence: sure

## JSX hides an active tab before its next fallback is visible
- where: src/react/stories/presetCode.tsx:67 (presetElement)
- scenario: Render the stack from src/nuts/preset.test.ts with children a, hidden b, and c, activeId b, and fallback next. Each Panel runs its show or hide lifecycle in JSX order. When b is hidden, a is visible and c is still mounted, so the store falls back to a and leaves it active when c is shown. presetToStore shows all three before hiding b and correctly selects c.
- evidence: read
- severity: medium
- size: design
- cause: declarative initialization interleaves showing and hiding siblings
- confidence: sure

## Files read

src/react/stories/NavigationPolicy.stories.tsx
src/react/stories/presetCode.tsx
src/react/stories/share-label.ts

<!-- done: 9 findings, files read: 3 -->
