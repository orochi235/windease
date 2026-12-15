## Pixel-ratio observation reads the DOM from a core module
- where: src/pixel-ratio.ts:23 (observePixelRatio)
- scenario: A canvas host follows the README and subscribes to changes → the core entry point reads window.devicePixelRatio and installs a MediaQueryList listener from a non-adapter module. Those browser operations belong in a DOM adapter.
- evidence: read
- severity: low
- fix: src/index.ts
- size: function
- cause: browser observer implemented in a core module
- confidence: sure

## Switching a declared scalar config to an object can store deletion markers
- where: src/reconcile.ts:106 (reconcileContainerConfig)
- scenario: A custom strategy uses a scalar config in one mode and an object in another. Once its live config is scalar, a later declaration can switch back to an object while the previous declaration is still an object (for example after an imperative mode change). If the new declaration drops an option, configPatch emits an own undefined key for the option. The Store replaces its scalar with the patch verbatim, so the strategy receives an object with an option that should be absent and snapshots can omit it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: merge patch used for replacement
- confidence: sure

## A saved keyboard transfer can move a pane out of a hidden group
- where: src/move.ts:200 (applyMove)
- scenario: Resolve a cross-container move for a visible panel nested in a group. Hide the group before applying the plan. Hiding the group leaves the panel's own lifecycle visible, so applyMove still transfers it into the open destination even though the source can no longer be reached. The saved move should become inert as it does when the panel itself hides.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: source visibility check omits ancestors
- confidence: sure

## A saved reorder can run in the opposite direction after a sibling-order change
- where: src/move.ts:205 (applyMove)
- scenario: In a row ordered [A, B, C], resolve Right for A and hold the plan to show a preview. Before committing, the host sets child order to [C, B, A]. B still occupies the saved slot, so applyMove moves A to its left, producing [C, A, B]. A plan for moving right should be discarded once the source is already past its target.
- evidence: read
- severity: low
- fix:
- size: function
- cause: saved plan checks target slot without source position or direction
- confidence: sure

## A saved transfer can target a tab that has left the rendered layout
- where: src/move.ts:226 (applyMove)
- scenario: Resolve a move into a stack using its active tab as the destination occupant, then select a different tab before applying. The original tab retains its childOrder index, focus capability and visible lifecycle, so the saved plan commits against an occupant the stack now withholds. Resolving against the new layout cannot choose that tab.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: apply checks lifecycle focusability without strategy visibility
- confidence: sure

## A strategy can declare required state without an initializer and crash at first layout
- where: src/layout-types.ts:538 (LayoutStrategy)
- scenario: A custom LayoutStrategy with state { offset: number } reads state.offset and omits the optional initialState hook. It typechecks, but a freshly created container passes undefined at first layout and throws. The interface should require an initializer for state types excluding undefined, or expose the absence in the hook input.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: optional initializer with unconditionally typed state
- confidence: sure

## Layout hooks promise an options record while the public node config can supply a scalar
- where: src/layout-types.ts:554 (LayoutStrategy.layout)
- scenario: A headless app stores a legitimate string mode in a container's config, then switches its strategy to a custom strategy that uses 'gap' in options, which typechecks against Record<string, unknown>. setStrategy leaves config in place and ContainerHost casts it to a record, so the layout throws on the string. Either the host needs to supply a record or the hook type needs to require narrowing.
- evidence: read
- severity: low
- fix: src/container-host/compute.ts, src/container-host/strategy-calls.ts
- size: design
- cause: unchecked config cast at strategy boundary
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts
src/move.ts
src/node.ts
src/paint-rank.ts
src/pinning.ts
src/pixel-ratio.ts
src/policies.ts
src/reconcile.ts
src/same-config.ts
<!-- done: 7 findings, files read: 13 -->
