## Disabling Minimize can leave the window shaded until it is maximized
- where: src/react/stories/DesktopControls.stories.tsx:90 (useControlsStore)
- scenario: Minimize Notes, then turn off the Minimize story control while leaving Zoom enabled. The story keeps Notes shaded. Zoom is now the only way to reveal its body without changing the story controls, and pressing it maximizes the window instead of restoring the prior size. Restore the shaded window when its Minimize toggle is removed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: zoom treated as equivalent to minimize restore
- confidence: sure

## The story promises a shrinking split preview in CSS flow
- where: src/react/stories/DropOnEdge.stories.tsx:183 (SplitOnDrop)
- scenario: Enable CSS flow, leave splitPreview on its default layout setting, and hover Alpha over Bravo's top edge. Bravo stays full height and only the overlay appears. The story says Bravo shrinks to show the actual post-drop geometry, and the CSS-flow browser spec explicitly checks that Bravo stays full height.
- evidence: read
- severity: low
- fix:
- size: line
- cause: preview explanation omits CSS flow behavior
- confidence: sure

## The deal documentation gives the wrong rule for which drops a row accepts
- where: src/react/stories/ExoticBoard.stories.tsx:156 (DEAL)
- scenario: Follow the comment to predict where the opening hand's land can go. The comment says the kinds specify what a band will take, so Your units should refuse it. Dropping it there succeeds, as the browser spec for drop targeting expects. The kinds only filter the initial deal.
- evidence: read
- severity: low
- fix:
- size: line
- cause: deal filter documented as drop policy
- confidence: sure

## The card toggle exposes no tapped state to assistive technology
- where: src/react/stories/ExoticBoard.stories.tsx:763 (CardFace)
- scenario: Focus a land and press Enter to tap it. The visual rotation and the data attribute change, but the focused button has the same accessible name, role and state before and after. A screen reader user should be able to tell whether Enter tapped the card or untapped it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: tapped state exposed only through presentation and a test hook
- confidence: sure

## Closing and reopening a window with the keyboard loses focus
- where: src/react/stories/DesktopControls.stories.tsx:139 (ControlsDesktop)
- scenario: Tab to Close Notes and press Enter under the default Hide action. The focused affordance disappears, and focus falls back to the page instead of moving to Reopen Notes or another relevant control. Activating Reopen Notes by keyboard removes that focused button with no transfer back to the restored window. Confirm has the same problem when either answer removes the focused confirmation button.
- evidence: read
- severity: low
- fix:
- size: function
- cause: removing the focused control without handing off focus
- confidence: sure

## Files read

src/react/stories/DesktopControls.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx
<!-- done: 5 findings, files read: 3 -->
