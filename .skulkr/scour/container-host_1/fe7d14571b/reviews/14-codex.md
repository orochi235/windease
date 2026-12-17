## Nested content-width measurements can trap the browser in a mutation observer loop
- where: src/container-host/dom.ts:193 (observeNatural)
- scenario: Nest a placed container sized to its content width around another content-width pane using the React measurement wrappers. An inner width reading temporarily edits its style and queues the outer observer through its subtree watch. The outer reading edits its own style and queues the inner observer through its ancestor watch. Each discards only its own records. The observers keep waking each other even when the measured sizes are unchanged, preventing the browser from reaching the next frame.
- evidence: read
- severity: high
- size: function
- cause: measurement style writes feed other measurement observers
- confidence: sure

## A hand-set preview retains every distinct split trial until the preview is cleared
- where: src/container-host/compute.ts:93 (runHostPreview)
- scenario: A headless editor keeps a hand-set split preview visible while a user scrubs its prospective gap or padding. Each distinct config generates a new plan key and a retained trial reader in DropTrials. With the store unchanged, revisiting or leaving those values never evicts the old readers, so a long-lived preview can grow without bound.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/accept/outcomes.ts
- size: function
- cause: unbounded per-version trial cache for continuous hand-preview inputs
- confidence: sure

## A split preview scrolls a sticky pane's halves out of view
- where: src/container-host/outcome-preview.ts:255 (previewLayout)
- scenario: In a scrollable strip, split onto a sticky pane after scrolling beyond its original position. The split wrapper inherits the pane's sticky placement, but the preview flattens it to the two pane IDs and drops the wrapper's sticky entry. React applies no sticky offset to either half, so the preview can jump out of view. After the drop, the wrapper sticks at the leading edge.
- evidence: read
- severity: medium
- size: design
- cause: wrapper flattening discards the wrapper's shared scroll offset
- confidence: sure

## The layout inside a prospective split ignores drag-aware collapse
- where: src/container-host/outcome-preview.ts:195 (previewLayout)
- scenario: Configure collapse({ to: 0, dragTo: 48 }) and split onto an empty group that would accept the dragged pane. The ordinary layout opens the group during the drag, but the preview sizes the group at zero inside the new split because the inner layout receives no drag. The preview thus depicts a collapsed target while the drag still qualifies it to open.
- evidence: read
- severity: medium
- fix: src/container-host/inputs.ts
- size: function
- cause: prospective wrapper layout and collapse cache omit the wrapper children's drag-dependent extents
- confidence: sure

## Hand-set previews reuse arrival state computed for an old viewport
- where: src/container-host/compute.ts:93 (runHostPreview)
- scenario: A custom strategy's documented land hook uses its container width to save an arriving pane's position at the midpoint. Preview the same insert before and after resizing the host from 400 to 800 pixels. setViewport invalidates the layout but the cached trial still puts the pane at 200. A fresh trial or the actual arrival at the new width puts it at 400.
- evidence: read
- severity: medium
- fix: src/container-host/inputs.ts, src/container-host/wire.ts, src/dnd/DragEngine/accept/outcomes.ts
- size: design
- cause: trial cache keys omit host inputs available to move participants
- confidence: sure

## Content measurements go stale when the measured element is also its chrome
- where: src/container-host/dom.ts:173 (observeNatural)
- scenario: A headless DOM binding passes the same padded inner element as both the measurement target and its chrome so the reported natural height includes padding. Increase its vertical padding through a class while its content-box dimensions stay fixed. The initial report includes the padding, but only the content box is observed in this case, so the host keeps the old height after the padding change.
- evidence: read
- severity: low
- size: line
- cause: chrome observation is skipped for the same element despite using two box models
- confidence: sure

## Flattened split previews lose the wrapper's visual channels
- where: src/container-host/outcome-preview.ts:253 (previewLayout)
- scenario: Use a channel-driven dimming strategy like the one in Channels.stories.tsx and split a pane in a dimmed slot. The strategy assigns opacity to the prospective wrapper, but the preview discards that entry when it replaces the wrapper with its children. A host drawing from the returned channels shows the two preview panes without the slot's dimming, which returns when the committed wrapper is drawn.
- evidence: read
- severity: low
- size: design
- cause: channel remapping drops values attached to flattened wrappers
- confidence: sure

## Files read

src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/outcome-preview.ts

<!-- done: 7 findings, files read: 6 -->
