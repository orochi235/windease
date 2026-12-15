## An abandoned preset render leaves an entry in its parent's child registry
- where: src/react/useNodeBinding.ts:313 (useNodeBinding)
- scenario: A mounted Zone contains a local Suspense boundary whose children change through state inside the boundary. Start a transition that renders a new keyed Panel before a later descendant suspends, then supersede it. The Panel records its ID during render but never installs the layout cleanup that forgets it. Repeating this with fresh document IDs grows the registry's observed set and the work of snapshotting it until the Zone itself renders and resets the registry.
- evidence: read
- severity: medium
- fix: src/react/ParentContext.tsx, src/react/presets/shell/PresetShell.tsx
- size: design
- cause: render-phase observation paired with commit-phase cleanup
- confidence: sure

## Separately rendered JSX children are destroyed instead of rehomed
- where: src/react/useNodeBinding.ts:284 (useNodeBinding)
- scenario: Render a worktree Zone with rehome pointing at a main Zone, and a sibling Panel that explicitly names the worktree as its parent. Remove only the worktree JSX. The Panel remains mounted, but matching the declared store parent puts it in DESTROY_BEFORE_REHOME as though it belonged to the removed JSX subtree. It loses its store node and waits for the removed worktree to come back instead of surviving in the main Zone.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: store parent declaration used as a proxy for JSX lifetime
- confidence: sure

## A recovered binding keeps waiting on its old parent after a prop change
- where: src/react/useNodeBinding.ts:198 (useNodeBinding)
- scenario: Keep an explicitly parented Panel mounted while removing its parent Zone with no rehome target. The recovery attempt waits for that parent. Later point the Panel's parentId at an existing Zone without changing the Panel's identity. The waiter is still registered under the old parent and the insertion effect does not rerun. The Panel's layout effect throws that the new parent has no container even though it does.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: parent wait registration outlives its parent input
- confidence: sure

## Failed duplicate hydration can unregister the live JSX owner
- where: src/react/useNodeBinding.ts:273 (useNodeBinding)
- scenario: Hydrate two independently server-rendered React roots with the default identifier prefix and share a Store between them. Put a Zone with the same explicit store ID at the same useId position in each root. Both bindings can derive the same owner token. The duplicate waits and reports an error, but its teardown matches the live Zone's owner token and unregisters that Zone and its children.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ownership inferred from a root-local hydration ID without checking successful registration
- confidence: likely

## Element bindings stop tracking a ref after a temporary detach
- where: src/react/useContainerLayout.ts:121 (useElementBinding)
- scenario: A persistent component calls useContainerLayout with a viewportRef assigned to a DOM element owned by a child with its own visibility state. Unmount that element for a frame. The observer sees the detach, disconnects, and finds the ref null. When the child mounts the element again without rerendering the hook's owner, no observer remains to connect it. The viewport stays null until a separate render happens to rebind it. The same problem occurs when the element first appears after the owner's initial commit.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: ref changes are discovered only on the consumer's commits and observations of an already-bound element
- confidence: sure

## Logical margins can trigger compensation for a margin the layout did not apply
- where: src/react/useContainerLayout.ts:515 (useOverflowOrigin)
- scenario: In a left-to-right scroller with existing left and right desktop overflow, add marginInlineStart: 24 to the Container's style. The new logical declaration overrides the existing physical marginLeft on the same side. As the desktop pane moves farther left, the hook still compensates for changes to the generated physical margin even though the applied margin is 24px, scrolling other panes away from their previous positions.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: margin override checks cover only physical properties
- confidence: sure

## A zoomed-out scrolling layout can scroll past its rendered content
- where: src/react/useContainerLayout.ts:490 (scrollExtentStyle)
- scenario: In a 300px-wide scroll wrapper, use a fixed viewport of 600px and view scale 0.5. A desktop layout that overflows 200px to the right gives the box a CSS width of 800px and paints it at 400px. CSS transforms can expand scrollable overflow but cannot shrink away the box's untransformed bounds. The scrollbar can therefore reach well past the last visible pane instead of stopping after the 100px of painted overflow.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/zone/ZoneShell.tsx
- size: design
- cause: unscaled layout box also establishes the scroller's extent
- confidence: likely

## Host positioning rules can keep a zoomed workspace root in normal flow
- where: src/react/styles.css:185 (zoomed workspace root rule)
- scenario: The host assigns a WorkspaceRoot an application class and positions it with a rule such as .dashboard .sidebar { position: relative } loaded after the library sheet. Both selectors have the same specificity. On zoom the host rule still wins, so the root stays in flow and the measured zoom frame's top and left are relative offsets instead of coordinates for an absolutely positioned overlay.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: line
- cause: required zoom positioning competes with the host's normal layout CSS
- confidence: sure

## Files read

src/react/renderWrites.ts
src/react/resize-gesture.ts
src/react/strategies.tsx
src/react/styles.css
src/react/useContainerLayout.ts
src/react/useGesture.ts
src/react/useNodeBinding.ts
src/react/useSettle.ts

<!-- done: 8 findings, files read: 8 -->
