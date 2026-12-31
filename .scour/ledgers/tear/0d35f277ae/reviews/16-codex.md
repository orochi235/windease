## Unsized transfers give the destination hook the source hook's obsolete fixed size
- where: src/tear/float.ts:205 (evaluateFloatPlacement)
- scenario: Use the fixed-size hook exercised in src/tear.layout-inputs.test.ts to float a pane with an original 240×160 size and a source-owned 400×300 size. Transfer it without a tear size to a tilted Warp desktop using `from`. Warp inverts the drop point using the incoming 400×300 size, then source cleanup restores 240×160. Tilt projects the smaller window's top-left away from the requested drop point.
- evidence: read
- severity: medium
- fix: src/tear/float.ts
- size: function
- cause: the incoming layout item is built before source-owned sizing is removed
- confidence: sure

## Replacing an implicitly positioned desktop window can apply hover swell twice
- where: src/tear/wrap.ts:122 (placeFloatSlot)
- scenario: Mount a desktop under a pointer-driven Warp swell pass. Stack the first cascaded window onto the second while the pointer is near the second. The wrapper now occupies the first cascade index, so slot restoration pins it to the old second window's drawn point. The slot lookup uses the live pointer, but the float hook receives none and treats that already-swelled point as flat coordinates. The next layout swells the coordinates again, shifting the wrapper from the old slot.
- evidence: read
- severity: medium
- fix: src/tear/wrap.ts
- size: function
- cause: pointer dropped between measuring and inverting the slot
- confidence: sure

## A promotion hook can redirect a tear before float placement writes to the wrong parent
- where: src/tear/float.ts:111 (floatNode)
- scenario: Tear one tab from a two-tab auto-unsplitting group into its mounted floating grandparent. The grandparent's `land` hook receives the promoted sibling and routes the torn tab to another container using the hook's store. The original installation and the tab's lifecycle both still match, so the tear patches the redirected tab as floating and saves its position in the grandparent where it is no longer a child.
- evidence: read
- severity: medium
- fix: src/tear/float.ts, src/store/move/move-node.ts
- size: function
- cause: arrival placement checks the strategy installation and node identity but omits current membership
- confidence: sure

## A hosted departure can apply the same float cleanup twice
- where: src/tear/departure.ts:32 (prepareRelease)
- scenario: Extend a floating strategy with a pure departure updater that deletes the child's saved position and increments a departure count, and use that updater in both `depart` for ordinary moves and `float.release` for headless docking. Dock a pane out of a mounted source with stored state. Its participant already stores the updater's result, and the changed state makes `prepareRelease` apply the updater again. The count increases by two for one departure, compared with one in the headless path.
- evidence: read
- severity: low
- fix: src/tear/departure.ts, src/store/participants.ts
- size: design
- cause: source participant departure and float release have overlapping ownership
- confidence: sure

## Files read

src/tear/departure.ts
src/tear/dock.ts
src/tear/float.ts
src/tear/hosts.ts
src/tear/metadata.ts
src/tear/types.ts
src/tear/wrap.ts

<!-- done: 4 findings, files read: 7 -->
