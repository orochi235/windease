## A drop can follow a stale stack or split target into another zone
- where: src/dnd/DragEngine/accept/check.ts:46 (checkAccept)
- scenario: A React zone still renders a pane under a throttled published snapshot just after the store reparents it to a different zone. The resolver can still return that pane from the original zone's displayed geometry. Admission redirects to the pane's new truth parent even if that parent is outside the hovered branch and has no drop registration. Release then restructures the other zone. A structural offer should still refer to a pane in the hovered branch.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: redirect resolves the current parent without validating its relationship to the hit
- confidence: sure

## A tear can accept a floating destination that the same move dissolves
- where: src/dnd/DragEngine/accept/check.ts:59 (checkAccept)
- scenario: A nested floating container has autoUnsplit and holds one autoPrune stack with one tab and tear set to float. Tear that tab onto the floating container. The drop is accepted and writes the float position, then moving the tab prunes the empty stack. The floating container now has one child and unsplits, lifting the tab to its grandparent and replacing the placement written at the cursor. Admission should refuse a tear whose floating destination disappears under the move.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: tear admission omits destination coalescence
- confidence: sure

## A late change to floating placement can make new-stack admission and commit disagree
- where: src/dnd/DragEngine/commit/drop.ts:54 (commitDrop)
- scenario: Use a headless DragEngine with a strategy lookup and no ContainerHost. With stackConfig.tear set to float, drop a tiled child of floatingStrategy(inner) onto another pane to create a stack. A transaction.begin listener for stackDrop sets the source's floating placement to true. Live admission now evaluates the docked placement with floating metadata removed, but dropStack received undefined for the source float strategy before the listener ran. Without a mounted float host or a prior floatNode call to supply the store's fallback lookup, the new tab retains a floating flag that the accepted proposal omitted.
- evidence: read
- severity: medium
- fix: src/dnd/structuralDrop.ts
- size: function
- cause: source docking strategy is captured before the transaction
- confidence: sure

## A retained collapse input can answer for a later drag
- where: src/dnd/DragEngine/engine.ts:265 (tryBegin)
- scenario: A host retains the CollapseDrag for pane A until its next layout. Cancel A, start pane B, and hover target T, which admits B's kind but refuses A's. The old CollapseDrag still lists A in ids, but its accepts(T) consults the shared current candidate with B as the source and returns true. The answer for a retained input should stay bound to the drag it describes.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: an old closure reads the current drag's candidate and source
- confidence: sure

## A synchronously cancelled drag still reports that it started
- where: src/dnd/DragEngine/engine.ts:280 (tryBegin)
- scenario: A headless host subscribes to drag state and cancels a newly started drag in the first notification, for example when it discovers the source view has been detached. The drag is cleared during emit, then tryBegin still returns true. A host using the return value to install input capture gets a success result for a gesture that already ended. The React pointer host independently checks state after tryBegin.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: begin result ignores synchronous subscriber teardown
- confidence: sure

## Edge scrolling repeatedly schedules frames for a clipped box with no scroll travel
- where: src/dnd/DragController.ts:183 (scrollAxis)
- scenario: A registered scrollEl has overflowing children and switches from overflow auto to overflow clip, such as when the host disables scrolling while retaining the box and its ref. At the trailing edge, the box can retain scrollWidth greater than clientWidth but refuses programmatic scrolling. Each attempted step reads the same scrollLeft, treats it as subpixel rounding, and returns continues true, so the controller repeats sampling and scrolling every frame while the pointer is stationary.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: overflow dimensions are treated as proof of a scrollable axis
- confidence: sure

## Resizing a stack through a reused viewport object leaves the cached tear size stale
- where: src/dnd/DragEngine/commit/tear.ts:159 (tearSizeReader)
- scenario: A headless host registers layoutExtent as a callback returning its reusable viewport object. Hover over the float target to cache the tab's body size, resize the source stack by updating that object's width and height, then drop. The cached extent points to the updated object, so both comparisons say nothing changed and the tab floats at the old body size.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: cache stores an aliased extent instead of its measured values
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/prospective.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts

<!-- done: 7 findings, files read: 8 -->
