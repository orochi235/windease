## Resizing a workspace root horizontally can shrink its height
- where: src/react/Workspace.tsx:654 (WorkspaceRoot)
- scenario: Give a root in a horizontal workspace seam `style={{ height: 100, padding: 10 }}` with the default content-box sizing. Its outer height is 120px. The first horizontal seam drag adds a saved width and switches the entire root to border-box, shrinking the unchanged 100px height declaration to a 100px outer height. The horizontal drag should preserve the authored height and its box model.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: axis-specific size override changes both axes' box model
- confidence: sure

## Replacing a hidden scroll element can strand its bindings on the old element
- where: src/react/container-layout/binding.ts:59 (useElementBinding)
- scenario: Pass an already-mounted scroller's object ref as `scrollRef`, hide that scroller with `display: none`, and let the zero-size observation settle. Replace it from the scroller owner's local state with a visible scroller using the same ref and a memoized Container below it. The bound Container need not render, and detaching an already non-rendered box need not deliver a new ResizeObserver entry. The hook watches only the old element, leaving layout measurements and scroll tracking bound there until an unrelated Container commit.
- evidence: read
- severity: low
- fix:
- size: design
- cause: ref replacement detection depends on a size change on the old element
- confidence: likely

## A shared scroller makes keyboard navigation select the wrong layout host
- where: src/react/container-layout/layout.ts:223 (useDropContainerLayout)
- scenario: Draw two views of the same parent with different viewports inside one scroll wrapper, passing its ref to both Containers. Both install the same parent ID on the scroll element, while neither installs it on its own pane wrapper. An arrow key in the first view supplies the second view's host to focus resolution. If the second view unmounts, lookup loses the first host too because the entry was overwritten. The pane's own renderer should determine the host.
- evidence: read
- severity: medium
- fix: src/react/container-layout/binding.ts
- size: function
- cause: host lookup is keyed by the measurement surface instead of the pane surface
- confidence: sure

## Reveal travel uses the magnification from the start of the press
- where: src/react/RevealHandle.tsx:110 (RevealHandle.step)
- scenario: Hold a hidden pane's reveal handle in a fitted Container, then resize the window so the fit scale drops from 1 to 0.5. Move 15 screen pixels toward opening a pane whose threshold is 24 layout pixels. The visible scale makes that move 30 layout pixels, but the handle counts 15 and leaves the pane hidden on release. The ordinary resize handle samples the current frame on every move.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the reveal session freezes its coordinate transform for the whole press
- confidence: sure

## A Space press can perform the opposite desktop action if the window changes while held
- where: src/react/affordances.tsx:633 (ClickAffordance)
- scenario: Hold Space on a desktop window's Minimize button, then have the application minimize that window to a shade before Space is released. The same native button and affordance ID now mean Restore. The binding comparison still matches because the store, parent, strategy and child lifecycle have stayed the same, so the release restores the window. A press that began on Minimize should not activate the replacement Restore action.
- evidence: read
- severity: low
- fix:
- size: function
- cause: press identity excludes the control's current action
- confidence: sure

## Files read

src/react/RevealHandle.tsx
src/react/Workspace.tsx
src/react/affordance-hit.ts
src/react/affordances.tsx
src/react/container-layout/binding.ts
src/react/container-layout/layout.ts
src/react/container-layout/overflow.ts
src/react/container-layout/styles.ts
src/react/container/Container.tsx
src/react/container/declarative.tsx
src/react/container/flow.tsx
src/react/container/props.ts
src/react/container/store.tsx
src/react/css-length.ts

<!-- done: 5 findings, files read: 14 -->
