## Holding Enter can activate a reveal after focus moves onto it
- where: src/react/RevealHandle.tsx:211 (RevealHandle)
- scenario: Hold Enter on a focused control and move focus to a hidden pane's reveal button while the key is still down → the next repeat shows the pane even though the new button never received the initial press. The click affordance in the same layer explicitly suppresses repeats that began on another control.
- evidence: read
- severity: low
- fix:
- size: line
- cause: keydown activation ignores repeat
- confidence: sure

## Fitted styles break variable-backed margin shorthands when a logical margin is present
- where: src/react/container-layout/logical.ts:43 (physicalEdges)
- scenario: Fit a container with `margin: 'var(--card-margin)'`, `marginInlineStart: 6`, and an inherited `--card-margin: 8px 16px` → splitting the shorthand copies the unresolved variable into each physical margin. The two-value substitution is invalid in a longhand, so the frame loses its top, right, and bottom margins in LTR. The browser would resolve the shorthand first and override only the left margin.
- evidence: read
- severity: low
- fix: src/react/container-layout/styles.ts, src/react/container-layout/overflow.ts
- size: design
- cause: shorthand expansion happens before variable substitution
- confidence: sure

## A scroll ref can stay unbound after its element mounts in a separate commit
- where: src/react/container-layout/binding.ts:58 (useElementBinding)
- scenario: A mounted store-driven Container receives an object scrollRef whose target is rendered by a sibling that first shows its overflow wrapper after local state changes. While the ref is empty the binding installs no observer, and the sibling's commit does not rerender the Container. The Container keeps measuring its own box and never observes the scroller until the Container renders again. The same gap can recur when an existing target is removed and replaced in separate sibling commits.
- evidence: read
- severity: medium
- fix: src/react/container/store.tsx, src/react/container/props.ts
- size: design
- cause: attachment detection only observes an already attached element
- confidence: likely

## A variable-backed transform origin can disable the entire container view
- where: src/react/container-layout/styles.ts:35 (viewedStyle)
- scenario: Set a nonidentity view, an authored rotate transform, and `transformOrigin: 'var(--pivot)'` with `--pivot: right bottom`. The generated transform embeds the unresolved variable as one length in a translate and in a calc. After substitution the declaration is invalid, so the authored rotation and the view both disappear while the layout still reports its nonidentity view.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: parsing authored origin before CSS variable substitution
- confidence: sure

## Checking overflow margins can cancel an unrelated CSS transition
- where: src/react/container-layout/overflow.ts:129 (stylesheetMargins)
- scenario: A negative-overflow container already has a generated leading margin while its own opacity is transitioning. An ancestor attribute change triggers a style check. The check sets `transition: none !important` and forces style resolution to read the margins, which cancels the opacity transition and can snap the container to its target opacity.
- evidence: read
- severity: low
- fix:
- size: function
- cause: suppressing all transitions during a margin probe
- confidence: likely

## Workspace dispatch acknowledges a custom resize before an outer transaction commits
- where: src/react/Workspace.tsx:515 (Workspace)
- scenario: A custom affordance dispatches a resize with an onDispatched callback inside store.transact, then a later operation throws. The workspace invokes the callback and marks dragResized before the transaction outcome is known. The sizes and journaled writes roll back, but the callback has already reported success and the added resize markers survive. ContainerHost dispatch defers the callback to successful settlement and journals its drag log updates.
- evidence: read
- severity: low
- fix: src/workspace.ts, src/drag-log.ts
- size: function
- cause: eager callback and unjournaled resize markers
- confidence: sure

## Files read

src/react/RevealHandle.tsx
src/react/Workspace.tsx
src/react/affordance-hit.ts
src/react/affordances.tsx
src/react/container-controls.ts
src/react/container-layout/binding.ts
src/react/container-layout/layout.ts
src/react/container-layout/logical.ts
src/react/container-layout/overflow.ts
src/react/container-layout/styles.ts
src/react/container/Container.tsx
src/react/container/declarative.tsx
src/react/container/flow.tsx
src/react/container/props.ts
src/react/container/store.tsx
src/react/css-length.ts
<!-- done: 6 findings, files read: 16 -->
