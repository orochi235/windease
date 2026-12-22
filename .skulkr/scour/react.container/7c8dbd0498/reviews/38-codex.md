## Changing a seam from destroy to hide mid-drag loses the original sizes
- where: src/react/AffordanceHandle.tsx:92 (samePress)
- scenario: Start dragging a strip seam configured with overshoot 'destroy', resize the panes, then switch its config to overshoot 'hide' while the pointer is still down. The same handle and pane identities pass revalidation. Pushing past the clamp now arms a hide, but the press never captured the pre-resize sizes. Release hides the pane with its dragged-down size, which it still has when shown again. A change of action should invalidate the old press or preserve the pre-drag sizes for the new action.
- evidence: read
- severity: low
- fix: src/react/AffordanceHandle.tsx
- size: function
- cause: press identity omits bury mode
- confidence: sure

## Hiding a store parent leaves its declarative Container contents visible
- where: src/react/Container.tsx:349 (DeclarativePaint)
- scenario: Register and show a root container imperatively, mount a declarative Container for it with Panel children, then call store.hideNode on the root. DeclarativePaint sees the new parent record but still returns the children in a visible wrapper. Each panel can remain live and visible under its own lifecycle, so the hidden root's UI stays on screen. The store-driven Container for the same parent hides its frame.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: function
- cause: declarative wrapper ignores the parent's lifecycle
- confidence: sure

## Binding the child registry stops tracking JSX order for portaled panes
- where: src/react/ParentContext.tsx:227 (useChildRegistry.snapshot)
- scenario: Give a Zone three keyed Panel children rendered through portals into an external overlay. Reorder their JSX from A, B, C to C, A, B while retaining the portal targets and panel keys. The registry sees the new render order, but the bound branch discards those observations and compareOrder leaves every out-of-host entry in its previous slot. The parent's arrangement still receives A, B, C even though its child declaration changed.
- evidence: read
- severity: low
- fix: src/react/ParentContext.tsx
- size: function
- cause: bound snapshot discards render order for shells outside the host
- confidence: likely

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 3 findings, files read: 6 -->
