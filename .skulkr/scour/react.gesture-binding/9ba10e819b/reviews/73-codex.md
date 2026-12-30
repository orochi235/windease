## A Space press can trigger a desktop control after Enter changes its action
- where: src/react/affordances.tsx:746 (ClickAffordance)
- scenario: Focus a desktop minimize button, hold Space, press and release Enter, then release Space. Enter replaces the held Space record and its keyup clears the record. The browser's Space click is then treated as assistive activation with no recorded press. If Enter changed the button's action, the stale Space press can act on that changed action. Holding both keys should preserve each press's identity through its own release.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: one keyboard press slot shared by two activation keys
- confidence: likely

## A variable transform origin can cancel the entire view transform
- where: src/react/container-layout/styles.ts:42 (viewedStyle)
- scenario: Set a container view with scale 2 and provide `style={{ rotate: '10deg', transformOrigin: 'var(--pivot, 25% 75%)' }}`. The origin itself is valid CSS, but the code treats the entire variable as one coordinate and interpolates it into a generated `calc()` and `translate()`. The two-value substitution makes the generated transform invalid, so the host still uses view scale 2 while the box is drawn without that scale. The authored origin and the view should compose.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: unresolved CSS origin used as numeric coordinates
- confidence: sure

## Fitted containers lose logical margin shorthands supplied through custom properties
- where: src/react/container-layout/logical.ts:56 (physicalEdges)
- scenario: Give a fitted container `style={{ marginInline: 'var(--gutters, 8px 24px)' }}`. Before the browser substitutes the variable, the splitter sees one token and assigns it to both physical margin longhands. Each longhand then receives two lengths and computes to zero. The fitted frame should keep the 8px inline-start margin and the 24px inline-end margin.
- evidence: read
- severity: medium
- fix: src/react/container-layout/styles.ts, src/react/container-layout/overflow.ts
- size: design
- cause: logical shorthand expanded before custom property substitution
- confidence: sure

## Explicit zero stylesheet margins are overridden by overflow compensation
- where: src/react/container-layout/overflow.ts:131 (stylesheetMargins)
- scenario: A container's class explicitly sets `margin-left: 0` to keep its origin flush. Drag a desktop window past its left edge so the layout requests a 40px leading margin. The stylesheet reader treats the resolved zero as an absent declaration and writes a 40px inline margin, with corresponding scroll compensation when a scroller is supplied. The authored margin should take precedence just as `style={{ marginLeft: 0 }}` does.
- evidence: read
- severity: low
- fix:
- size: function
- cause: computed zero used as a test for declaration presence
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

<!-- done: 4 findings, files read: 16 -->
