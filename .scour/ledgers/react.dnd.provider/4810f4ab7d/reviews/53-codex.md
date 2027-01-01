## Changing touch-hold timing cancels a pending mouse or pen drag
- where: src/react/dnd/useDragHandle.ts:137 (useDragHandle)
- scenario: Press a title-bar DragHandle with a mouse, then let the app update DragProvider's touchHold delay before the pointer crosses the drag threshold. The effect cleanup disposes the mouse press, so further movement cannot start the drag. Touch-hold timing applies only to touch presses in hold mode and should leave this mouse press intact.
- evidence: read
- severity: low
- fix: src/react/dnd/useReorderSources.ts
- size: function
- cause: touch-only settings included in cleanup dependencies for every press
- confidence: sure

## A pending press can start a drag after its target is unslotted in a closed shadow root
- where: src/react/dnd/pointerDrag.ts:89 (currentGripPath)
- scenario: A boxed DragHandle wraps a custom element with a closed shadow root and a named slot. Press a light-DOM child assigned to the slot, then let the component change the child's slot name so it no longer renders before crossing the threshold. Outside the closed root the captured path omits the slot, and composedParent still reports the light-DOM parent. The visible outer grip satisfies gripShows, so the press can drag even though the original connected target has left the rendered grip.
- evidence: read
- severity: low
- fix:
- size: function
- cause: closed-slot ownership is inferred from light-DOM ancestry
- confidence: likely

## The fallback ghost ignores a popover opening in a watched root
- where: src/react/dnd/overlayMount.ts:238 (onToggle)
- scenario: The app cancels the ghost's manual popover open in beforetoggle, which puts it on the supported fallback path. Start a drag with the fallback mounted on body, then open an app popover in the same document over the pointer. The captured toggle calls raise, which immediately returns in fallback mode. The frame loop also skips mount resolution when there was no front layer, so the ghost stays behind the app popover. The event is received in a watched root, so this does not depend on discovering unrelated shadow roots.
- evidence: read
- severity: low
- fix:
- size: function
- cause: popover toggle only refreshes the native overlay path
- confidence: sure

## Files read

src/react/dnd/DragContext.ts
src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/overlayMount.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 3 findings, files read: 9 -->
