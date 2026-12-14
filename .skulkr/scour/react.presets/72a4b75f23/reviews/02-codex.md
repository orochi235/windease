## Changing a zone between fixed and measured sizing remounts its children
- where: src/react/presets/zone/ZoneShell.tsx:177 (ZoneShell)
- scenario: A responsive zone removes its fixed viewport at a breakpoint. With neither viewport nor fit supplied, the frame div disappears above the shell and React remounts the children. An editor inside a child loses local state or an iframe reloads. Adding the fixed viewport back remounts them again.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx
- size: function
- cause: conditional ancestor around the shell
- confidence: sure

## An acceptsDrops zone can keep its drop target attached to a detached element
- where: src/react/presets/shell/PresetShell.tsx:67 (PresetShell)
- scenario: An acceptsDrops zone with a registered strip strategy removes its fixed viewport while keeping its strategy and drop options unchanged. Removing the frame replaces the element held by wrapperRef. The drop registration effect depends on the ref object and options, so it keeps sampling the old element and drops onto the replacement stop working.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: effect tracks ref identity instead of element identity
- confidence: sure

## Container panels keep using flow after the flow prop is removed
- where: src/react/presets/panel/Panel.tsx:95 (Panel)
- scenario: Start with the Flow Mode story's strip container panel and drop its hints.render declaration when switching back to strategy layout. The merge-patch reconcile leaves render: 'flow' in the store, so the strip stays off. A Zone with the same change explicitly clears the old hint and resumes placing children.
- evidence: read
- severity: medium
- fix: src/react/presets/reconcile.ts, src/react/presets/zone/Zone.tsx
- size: function
- cause: removal of a declared render hint is only handled by Zone
- confidence: sure

## Switching a container panel between flow and placed layout remounts child panes
- where: src/react/presets/panel/PanelShell.tsx:53 (PanelShell)
- scenario: A strip container Panel with JSX child panels changes hints.render to 'flow'. With no preserveChildBoxes in its layout scope, each child drops its AbsoluteWrapper as soon as the mode changes. Its rendered editor or other stateful content is remounted.
- evidence: read
- severity: medium
- fix: none beyond the cited file
- size: line
- cause: panel layout scope omits the stable-box flag
- confidence: sure

## Changing draggable remounts a panel's content
- where: src/react/presets/panel/PanelShell.tsx:94 (PanelShell)
- scenario: An editor panel disables dragging while editing. Switching draggable from true to false removes the DragHandle ancestor and remounts the editor, losing focus and any unsaved local input state. Enabling dragging also remounts the editor.
- evidence: read
- severity: medium
- fix: src/react/dnd/DragHandle.tsx
- size: function
- cause: conditional drag handle wraps the children
- confidence: sure

## A valid pin for the completed sibling list can throw during initial mount
- where: src/react/presets/reconcile.ts:37 (makeReconciler)
- scenario: Declare two sibling Panels and set pinned={1} on the first to hold the second slot. The first pane runs its reconcile as it registers, before the second pane exists. setPinned sees a one-child order and throws PinIndexError even though index 1 is valid for the declared pair.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts, src/react/presets/shell/PresetShell.tsx
- size: function
- cause: numeric pins reconcile before sibling registration finishes
- confidence: sure

## An overflowing measured preset can alternate between its viewport and content size
- where: src/react/presets/panel/PanelShell.tsx:71 (PanelShell)
- scenario: Give a container Panel a CSS class with height 100px and a vertical strip in scroll mode containing 200px of fixed-height panes. The host observes the same element whose inline extent the overflow result changes. It measures 100px, writes 200px inline, measures 200px with no overflow, removes the inline height, and measures 100px again. A Zone with a measured viewport uses the same feedback path.
- evidence: read
- severity: medium
- fix: src/react/presets/zone/ZoneShell.tsx
- size: design
- cause: the layout output resizes its own viewport measurement
- confidence: sure

## The placement control documentation tells callers to omit the prop that applies the result
- where: src/react/presets/panel/Panel.tsx:36 (PanelProps.onPlacementChange)
- scenario: A host follows "declare one or the other, not both" and supplies only onPlacementChange while keeping the new size in component state. The seam calls the handler, but the store write is intercepted and the Panel never receives the updated placement. Feeding that state back through placement alongside the callback is what makes the controlled seam move.
- evidence: read
- severity: low
- size: line
- cause: contradictory controlled placement instructions
- confidence: sure

## A hidden fitted root zone still occupies its frame's space
- where: src/react/presets/shell/PresetShell.tsx:228 (PresetShell)
- scenario: A fitted root zone with a designed viewport is one section of a page, and its host sets hidden to true to close the section. The inner shell is hidden, but the outer frame still has its fitted width and height. The surrounding page retains an empty section until the zone unmounts.
- evidence: read
- severity: medium
- size: line
- cause: concealment is applied inside the sizing frame
- confidence: sure

## Store strategy changes can leave a preset without a layout host
- where: src/react/presets/zone/Zone.tsx:123 (Zone)
- scenario: Mount a zone whose strategy is intentionally unregistered so CSS lays it out, then use store.setStrategy to select an already registered strategy. With the JSX and sizing hint unchanged, Zone has no subscription to the strategy id and its disabled layout hook has no host. The zone can stay in CSS layout until an unrelated render. Panel also reads its strategy without subscribing.
- evidence: read
- severity: medium
- fix: src/react/presets/panel/Panel.tsx
- size: line
- cause: the layout-host decision reads a store snapshot without subscribing
- confidence: sure

## A root zone silently accepts a forbidden pinned key in placement
- where: src/react/presets/reconcile.ts:33 (makeReconciler)
- scenario: Pass placement={{ pinned: 0 }} to a root Zone while migrating to the dedicated pinned prop. The membership guard skips the validator, so the invalid generic key is silently ignored. The same placement on a nested Zone throws the documented error.
- evidence: read
- severity: low
- size: function
- cause: prop validation is behind the membership guard
- confidence: sure

## A CSS-arranged stack preset gives up drops as if it were drawing tabs
- where: src/react/presets/shell/PresetShell.tsx:70 (PresetShell)
- scenario: An acceptsDrops Zone specifies a stack strategy and hints.render: 'flow', with CSS arranging its children. Put it inside an acceptsDrops splitOnDrop zone and drag over a child near the nested zone's edge. The stack-specific ceding callback can give the drop to the outer split even though the nested zone has no tab band or active stack layout and should be treated as the innermost flow target.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: line
- cause: stack ceding ignores whether the strategy is running
- confidence: sure

## Changing Zone kind updates the wrapper class and leaves the store kind stale
- where: src/react/presets/zone/Zone.tsx:90 (Zone)
- scenario: Rerender a nested Zone from kind="group" to a custom kind while keeping its id, then drag it into a target whose accepts.kinds lists that custom kind. The shell uses the new kind, but the drag reads the original group from the store, which Zone only sets in its factory. The target rejects it.
- evidence: read
- severity: low
- fix: src/store.ts
- size: function
- cause: presentation reads the current prop and the node reads only its initial value
- confidence: sure

## Files read

src/react/presets/defined.ts
src/react/presets/drop-bag.ts
src/react/presets/index.ts
src/react/presets/layout-hooks.ts
src/react/presets/panel/Panel.tsx
src/react/presets/panel/PanelShell.tsx
src/react/presets/props.ts
src/react/presets/reconcile.ts
src/react/presets/shell/AbsoluteWrapper.tsx
src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/types.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx
<!-- done: 13 findings, files read: 14 -->
