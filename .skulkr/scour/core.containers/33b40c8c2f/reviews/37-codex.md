## Collapse projection keeps a stale stack selection when the active tab is replaced
- where: src/collapse.ts:212 (projectCollapseNodes)
- scenario: A stack has an activeId naming an unregistered tab and visibly falls back to its first tab G. Moving a pane out of G auto-unsplits G and lifts its remaining pane S. A collapse policy consulting the projected stack config reads the stale activeId, while the committed stack rename writes S because the saved tab does not exist and G is the effective active item.
- evidence: read
- severity: medium
- fix: src/layout/stack.ts
- size: function
- cause: explicit selection used without checking child membership
- confidence: sure

## Rotated scroll viewports supply the wrong clipping bounds to drag hit-testing
- where: src/element-frame.ts:82 (clientBox)
- scenario: Rotate a 200×100 scrolling container 90 degrees and give it a 20px left border. That border occupies the top 20 screen pixels of the turned box. clientBox instead applies clientLeft along screen x using the width gain, leaving the border in the reported viewport and cutting a strip off the actual scrollable content. DragController uses that viewport for clipping and edge scrolling.
- evidence: read
- severity: medium
- fix: src/react/element-frame.test.ts
- size: function
- cause: axis-aligned inset math applied to a rotated box
- confidence: sure

## Core element-frame entry points read browser geometry directly
- where: src/element-frame.ts:96 (elementFrame)
- scenario: The core index exports elementFrame from this non-adapter file. Calling it requires a DOM element and reads getBoundingClientRect and scroll metrics immediately. The repository's core boundary places DOM measurement in adapters, with geometry calculations in the DOM-independent core.
- evidence: read
- severity: low
- fix: src/index.ts, src/dnd/DragController.ts, src/container-host/dom.ts
- size: design
- cause: browser measurement and frame arithmetic share a core entry point
- confidence: sure

## Departure projection loses the desktop position of a cascaded group
- where: src/drop-departure.ts:76 (projectPromotion)
- scenario: In a desktop with a measured viewport, give an auto-unsplitting group a default cascaded position by omitting placement x and y. Move one of its two panes away. The committed slot transfer measures the old position and writes explicit x and y to the surviving pane through the desktop float hook. The projected survivor only copies the group's original placement bag, so a collapse policy reading the projected survivor's position through getNode sees missing coordinates where the committed records have numbers.
- evidence: read
- severity: low
- fix: src/store/replace-slot.ts, src/tear.ts
- size: design
- cause: projection copies placement without applying the slot transfer
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drop-departure.ts
src/element-frame.ts

<!-- done: 4 findings, files read: 7 -->
