## A cell drag can be rejected on the highest assigned page when its source is the only child there
- where: src/layout/page.ts:139 (shownWithSource)
- scenario: Use an assigned page grid with inner config { cols: 2, maxItems: 2 }, no explicit pages count, two tiles on page 0, and a single tile on page 1. Show page 1 and drag that tile to its free second cell with cell drops enabled. cellAt finds the free cell on page 1, but canAccept excludes the source from the page count, clamps page 1 down to page 0, and rejects the three items it then counts on the two-cell page. The tile keeps its page on a same-parent cell drop.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/layout-types.ts
- size: design
- cause: acceptance cannot distinguish an incumbent from an arrival
- confidence: sure

## A bottom page bar inflates the reported overflow
- where: src/layout/page.ts:522 (pageStrategy compose)
- scenario: Wrap desktop in an assigned page sized 100×100 with a 20px bottom bar and a window at y=70 with height 25. The window ends at y=95, inside the outer container, but desktop reports 15px of body overflow and page publishes it unchanged as outer overflow. A window ending at y=110 similarly reports 30px rather than 10px.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: overflow translation accounts only for the leading bar
- confidence: sure

## Insert previews displace siblings whose child-order slots are pinned
- where: src/layout/preview-items.ts:22 (withPreviewItem)
- scenario: In a one-row grid with order A, P, B, pin P to slot 1 and drag a new tile into slot 0. The engine correctly reports the incoming tile's final index as 0. The grid's fast preview splices it before A, drawing New, A, P, B. The committed move reserves P's slot and draws New, P, A, B instead.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts, src/layout-node-adapter.ts, src/layout-types.ts
- size: design
- cause: a projected insertion index carries no incumbent pin routing
- confidence: sure

## Focus succession can select a tile on a withheld flowed page
- where: src/layout/page.ts:549 (pageStrategy.shownChildren)
- scenario: Mount a flowed grid with maxItems: 2, focusable children A, B, C and a nonfocusable child D, in that order. Show page 1, focus C, then hide C. After C leaves, page 1 still exists and shows D. Succession checks backward and selects B on page 0 because the page strategy supplies no visibility filter. Keyboard focus should stay on a rendered child or leave the container.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/container-host/host.ts, src/layout-types.ts
- size: design
- cause: flowed pagination supplies no visibility information to focus succession
- confidence: sure

## Flat inner options can be used by layout and rejected by config validation
- where: src/layout/inner-config.ts:81 (compositeSpec)
- scenario: Configure desktopStrategy(shelfStrategy) with the supported flat icon configuration and overflowMode: 'unplaced' to keep icons inside their bin. With no nested inner bag, shelf receives that option and applies it. The composed config spec uses desktop's enum for the same key and reports the value as invalid, even though it activates shelf's bounded packing.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: design
- cause: outer field spec replaces an active flat inner field spec
- confidence: sure

## Files read

src/layout/inner-config.ts
src/layout/item-place.ts
src/layout/justified.ts
src/layout/layer.ts
src/layout/pack.ts
src/layout/page.ts
src/layout/placement-of.ts
src/layout/preview-items.ts
src/layout/repel.ts
src/layout/resize.ts

<!-- done: 5 findings, files read: 10 -->
