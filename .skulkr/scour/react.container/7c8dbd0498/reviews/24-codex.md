## Switching the handler for an existing chrome kind can change a mounted component's hook order
- where: src/react/NodeRenderer.tsx:54 (ChromeSlot)
- scenario: A node keeps kind `panel` while its owner switches between two role maps for view and edit mode. The view handler calls `useState` once and the edit handler calls it twice. The slot explicitly supports handlers using hooks, but both maps give the slot the same key, so it invokes the edit handler in the view handler's existing hook list and React throws instead of mounting the new editor.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: handler hooks share a slot whose identity only tracks kind
- confidence: sure

## Flow containers with click-to-raise can apply the wrong bulk child order
- where: src/react/Container.tsx:606 (StoreContainer)
- scenario: Start a CSS flow container with `raise: 'click'` and panes A, B, C, D. The host sets child order to B, D, C, A. The store emits reorder events for B, D and A, in that order, after installing the complete permutation. The handler moves B before D, D before C, then A to the end, drawing D, C, B, A. An explicit bulk reorder should draw B, D, C, A.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: flow slots only follow per-pane reorder events
- confidence: sure

## A drop can leave a pane in its old CSS slot after a sibling is raised
- where: src/react/Container.tsx:470 (StoreContainer)
- scenario: In horizontal flow with `raise: 'click'` and `reorder: 'handle'`, click A in the visible row A, B, C. A stays first visually but moves last in store order, which becomes B, C, A. Drag C to the visible seam before A. Hit testing anchors the seam to A and translates it to index 1 in B, A. C already occupies that store index, so there is no reorder event and the visible row stays A, B, C instead of becoming C, A, B.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts, src/dnd/seamIndex.ts
- size: design
- cause: visual slots and paint rank share a single commit index
- confidence: sure

## Prepending a child can put it behind memoized siblings in strategy layout
- where: src/react/ParentContext.tsx:94 (useChildRegistry)
- scenario: A component inside a declarative strip Zone renders stable keyed elements A and B, then prepends X through its own state. A and B can bail out and keep their committed entries. X reports on commit and schedules the parent's reconciliation. That render resets the observations, while the child component can bail out with its just-committed list. With no observed anchor, snapshot fills the old slots first and appends X, reconciling the strip to A, B, X instead of the declared X, A, B.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx
- size: design
- cause: render observations cannot locate an insertion relative to bailed-out children
- confidence: likely

## Preview hit testing can target panes with no chrome
- where: src/react/Container.tsx:471 (StoreContainer)
- scenario: Enable stacking on a placed container with a ChromeMap for kind `panel` and no default. Child A has matching chrome, but visible child B has another kind and occupies an empty layout slot. An incoming drag first starts an insert preview. During the preview the target reads the base layout supplied here, reconstructs hit rectangles for all visible members including B, and can resolve a stack onto B in the empty slot. Before the preview, B cannot be hit because the target scans the drawn panes.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: base layout passed to hit testing contains placements excluded from rendering
- confidence: sure

## A resize press can strand the handle when the browser never grants pointer capture
- where: src/react/AffordanceHandle.tsx:325 (AffordanceHandle)
- scenario: Press a resize gutter whose padded hit area reaches an overlay scrollbar, in the WebKit sequence documented and covered for RevealHandle in `src/react/seam-reveal.test.tsx`. The press reaches the handle, but capture does not take effect and the release lands elsewhere. This handle watches the window only when setPointerCapture throws. If the browser swallows the remaining events without a throw or a lost-capture event, the stored pointer stays active, settle stays disabled and the next press is ignored.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the window release listener assumes capture failure always throws
- confidence: likely

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 6 findings, files read: 6 -->
