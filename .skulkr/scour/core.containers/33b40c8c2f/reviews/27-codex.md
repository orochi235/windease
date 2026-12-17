## Collapse projection loses arrivals into a container that is promoted by the same drop
- where: src/collapse.ts:177 (projectCollapseNodes)
- scenario: An autoUnsplit group contains a panel and a container with an empty sidebar. Drop the panel into that container. The drop adds the panel to the container and promotes the container out of the group. During admission or preview, a sidebar collapse policy that checks its parent's children via getNode sees the promoted container's old child order without the panel. Committed layout sees the panel and can choose a different extent.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts, src/layout-node-adapter.ts
- size: function
- cause: promoted record overrides projected arrival parent
- confidence: sure

## A prospective collapse parent can disagree with the parent record exposed to the policy
- where: src/collapse.ts:212 (resolveCollapseFor)
- scenario: Split an empty container into a new strip using a strict size check. A policy that follows getNode(id).membership.parentId and checks the parent's container config cannot find the new strip during preflight, even though the resolver has its prospective ID and config. The same policy finds the strip after commit. A policy that collapses only under a horizontal strip can consequently leave the pane expanded during the fit check and reject a split that fits when collapsed. During split drag preview the record instead identifies the existing outer parent while input.parent describes the inner strip.
- evidence: read
- severity: medium
- fix: src/split.ts, src/layout-node-adapter.ts
- size: design
- cause: prospective strategy and membership are projected without the corresponding parent record
- confidence: sure

## Departure projection loses the floating size that unsplit gives a surviving pane
- where: src/drop-departure.ts:72 (projectPromotion)
- scenario: Float an autoUnsplit group in a desktop container at 400 by 300, then drag one of its two panels out. Give the survivor a smaller preferred size. The projected survivor gets the group's placement but retains the smaller hints and the group's float size record. The committed unsplit gives the survivor the group's floating preferred size and rewrites the record to restore the survivor's own size when docked. Admission and drop preview can therefore use a smaller pane than the one the desktop lays out.
- evidence: read
- severity: medium
- fix: src/split.ts, src/tear.ts
- size: design
- cause: projected promotion copies placement but omits floating size transfer
- confidence: sure

## DropConfig accepts a fit rule that silently has no effect without cell selection
- where: src/container-config.ts:43 (DropConfig)
- scenario: Configure a grid with drop: { fit: 'refuse' } to require a valid cell and room for a dropped panel's span, as the fit field describes. The object typechecks. Container and PresetShell only set requireCell when cell selection is separately enabled, so an ordinary insertion can proceed without the requested fit check. The type should require an enabled cell mode when fit is specified, or the fit setting should enable cell selection itself.
- evidence: read
- severity: low
- size: design
- cause: fit is independently optional despite depending on cell mode
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drop-departure.ts

<!-- done: 4 findings, files read: 6 -->
