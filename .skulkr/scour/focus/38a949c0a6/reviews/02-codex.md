## Hiding a focused tab can transfer focus to an inactive tab
- where: src/focus/successor.ts:55 (chooseSuccessor)
- scenario: In a stack ordered A, B, C with B active and focused, set fallback to 'prev' and hide B. hideNode applies the stack fallback to A before choosing the focus successor. The successor picks C because C comes after B and still has a visible lifecycle, but the stack places A and withholds C. Focus should go to a pane the user can reach.
- evidence: read
- severity: medium
- fix: src/store.ts
- size: design
- cause: lifecycle visibility used as stack presentation
- confidence: sure

## Succession overlooks a visible focusable panel with an empty container
- where: src/focus/successor.ts:28 (firstLeafDepthFirst)
- scenario: Two roots each contain one visible focusable panel. The second panel also has an empty child tray. Hide or close the first panel while focused. The fallback skips the second panel solely because it has a container, and clears focus even though the second panel is a leaf that can take focus.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: container capability used in place of child count
- confidence: sure

## An expanded focusable container drops out of navigation when its last child is hidden
- where: src/focus/navigable.ts:38 (navigableLeaves)
- scenario: A shown panel with its own container and a positive rect has a single child. With the default collapse behavior, hide that child. The panel stays drawn and can take focus, but F6 and geometric navigation cannot reach it. Unregistering the same hidden child makes the panel navigable again without changing its layout.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: child count includes hidden and destroyed children
- confidence: sure

## Move announcements can use a position of zero under throttling
- where: src/focus/announcer.ts:22 (positionIn)
- scenario: With notifyMs enabled, let focus on Editor and an empty Sidebar publish, then move Editor into Sidebar. The synchronous node.moved listener sees the old published Sidebar order and announces position 0 of 0. The move event already reports the committed change, so the announcement should give position 1 of 1.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: synchronous store event read through published order
- confidence: sure

## A policy refusal is announced as an empty workspace
- where: src/focus/announcer.ts:50 (bindAnnouncer)
- scenario: Set successorPolicy to return null, keep another visible focusable pane open, and close the focused Editor. The announcer says "Editor closed. Nothing left to focus", although the policy deliberately cleared focus and the other pane remains available.
- evidence: read
- severity: low
- fix:
- size: line
- cause: null successor conflates refusal and exhaustion
- confidence: sure

## Reverse focus cycling skips panes when focusing raises them
- where: src/focus/resolve.ts:136 (builtinResolve)
- scenario: Put A, B, and C in a desktop with raise: 'focus'. Focus C in order A, B, C and repeatedly press Shift+F6. The first press focuses B and raises it, giving A, C, B. The second focuses C and restores A, B, C. The cycle alternates between B and C indefinitely even though A remains visible.
- evidence: read
- severity: medium
- fix: src/store.ts
- size: design
- cause: focus cycle order doubles as stacking order
- confidence: sure

## Backward cycling enters at the forward end when the source is outside the ring
- where: src/focus/resolve.ts:139 (builtinResolve)
- scenario: Focus the wrapper of a recursive panel that contains two navigable leaves A and B. The wrapper itself is absent from the leaf ring. Both F6 and Shift+F6 choose A, even though backward entry should reach the last leaf, B.
- evidence: read
- severity: low
- fix:
- size: line
- cause: shared entry index for both directions
- confidence: sure

## Navigation overrides can focus a descendant of a hidden container
- where: src/focus/resolve.ts:111 (builtinResolve), src/focus/resolve.ts:186 (resolveNavigation)
- scenario: Configure a navigation policy with a preferred destination Editor, then hide its containing group. The Editor's own lifecycle stays visible, so the policy result wins and the React binding calls focusNode on a pane whose subtree is not rendered. The geometric path filters the group and could choose a visible pane instead. A strategy override returning that Editor passes the same check.
- evidence: read
- severity: medium
- fix: src/focus/successor.ts
- size: function
- cause: override target validation ignores ancestor visibility
- confidence: sure

## A strategy receives hidden panes as navigation items
- where: src/focus/resolve.ts:96 (builtinResolve)
- scenario: A custom grid strategy computes a neighbor from the same item sequence it packs in layout. With child order A, hidden B, C, and D and two columns, layout packs A and C in its first row and D below A. A Down navigation hook recomputes against A, B, C, and D and returns C instead of D. C passes focus validation, so geometry never corrects the decision.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: navigation bypasses layout's visible-item projection
- confidence: sure

## Navigation in one store suppresses the policy of another store
- where: src/focus/resolve.ts:173 (resolveNavigation)
- scenario: A host with two layouts uses the main layout's policy to ask a second store which pane it wants before handing focus across layouts. The second store has a policy returning null to refuse navigation. Its resolveNavigation call skips that policy while the first store's policy runs and returns a geometric target instead.
- evidence: read
- severity: low
- fix:
- size: function
- cause: module-wide recursion guard
- confidence: sure

## The intent type documents traversal beyond the current sibling list
- where: src/focus/types.ts:11 (NavIntent)
- scenario: A headless host uses 'next' to walk document order as documented. From the last panel in the first group, with another visible panel in a later group, the resolver stops. The implementation and keyboard design use sibling-relative navigation, so the type documentation should state that boundary.
- evidence: read
- severity: low
- fix:
- size: line
- cause: document order described without sibling scope
- confidence: sure

## Navigation omits an empty pane that layout opened for the current drag
- where: src/focus/navigable.ts:46 (navigableLeaves)
- scenario: Use collapse({ dragTo: 32 }) on an empty focusable sidebar that accepts the dragged item. The React ContainerHost receives the active drag and lays out the sidebar at 32 pixels. The navigation walk asks the same policy without the drag and discards the sidebar before checking its current positive geometry.
- evidence: read
- severity: low
- fix: src/focus/resolve.ts, src/react/focus/FocusProvider.tsx
- size: design
- cause: collapse policy called without the layout's drag input
- confidence: sure

## Keyboard traversal can use a sibling reorder before it appears on screen
- where: src/focus/navigable.ts:38 (navigableLeaves)
- scenario: With notifyMs enabled, publish visible siblings A, B, C and focus A. Move C immediately after A, then invoke cycleNext inside the coalescing window. The traversal reads the published nodes and geometry, but getChildren supplies truth order A, C, B, so it chooses C while the published order still shows B next.
- evidence: read
- severity: medium
- fix: src/focus/resolve.ts
- size: function
- cause: published node reads mixed with truth child order
- confidence: sure

## A whitespace-only title suppresses the accessible-name fallback
- where: src/focus/name.ts:13 (accessibleName)
- scenario: A host binds a panel's title to a text field and the user clears its text with spaces. accessibleName returns the spaces, which the pane's aria-label cannot use as a meaningful name, and structural announcements say only things like " closed". The pane still has its kind and sibling index available for a fallback.
- evidence: read
- severity: low
- fix:
- size: line
- cause: nonempty string check accepts blank titles
- confidence: sure

## A focus raise is announced as a separate pane move
- where: src/focus/announcer.ts:59 (bindAnnouncer)
- scenario: Enable raise: 'focus' on a desktop with several panes and use an arrow key to focus one below the top of the stack. focusNode first changes focus, then emits node.reordered for the raise. The announcer also says the newly focused pane "moved to position N of N", even though keyboard navigation changed focus and the pane's screen rect stayed fixed.
- evidence: read
- severity: low
- fix: src/store.ts
- size: design
- cause: raise and structural reorder share an indistinguishable event
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 15 findings, files read: 7 -->
