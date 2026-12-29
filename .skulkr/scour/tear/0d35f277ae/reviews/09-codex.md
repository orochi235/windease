## An unsized refloat in a warped desktop inverts the corner using the zoomed size
- where: src/tear/float.ts:204 (evaluateFloatPlacement)
- scenario: Zoom a normal desktop window in a Warp with a size-dependent pass such as tilt, then call floatNode in the same desktop with at and no size. FloatHook.place gets the incumbent with the zoomed placement.size and Warp inverts at using that extent. The patch then restores the pre-zoom extent, so the projected corner of the window that is actually drawn misses at.
- evidence: read
- severity: medium
- fix: src/tear/float.ts
- size: function
- cause: float geometry precedes zoom cleanup
- confidence: sure

## A wrapper can take a different size from the floating slot it replaces
- where: src/tear/wrap.ts:27 (wrapSize)
- scenario: Float a tab at 300×200 in floatingStrategy, then write a fixed placement.size of 500×300 and stack another tab onto it. The original still draws at 300×200 because floating's sizeOf gives the active tear record precedence. The slot replacement uses itemSize, which gives fixed placement precedence, and installs a new wrapper tear record and preferred size of 500×300. The replacement grows even though it is supposed to occupy the floated tab's slot.
- evidence: read
- severity: medium
- fix: src/tear/wrap.ts
- size: function
- cause: slot sizing ignores the floating strategy's size precedence
- confidence: sure

## Docking can seed float state with measurements from a host that has never drawn the container
- where: src/tear/hosts.ts:32 (containerStateFor)
- scenario: Attach two ContainerHosts for the same float strategy, with an older host drawing a content-sized resident at 210px and a newer host that has a 55px natural measurement but no viewport. Use a strategy whose initialState records resident sizes and whose release removes the departed entry, as in src/tear.test.ts. With no persisted state, dock a sibling out. The release persists 55px for the remaining resident because containerStateFor seeds from layoutContextOf's newest attached host. Floating into the same container, and float slot capture, select the measured host and seed with 210px.
- evidence: read
- severity: low
- fix: src/tear/hosts.ts
- size: function
- cause: release seeding selects host inputs differently from float placement
- confidence: sure

## Files read

src/tear/departure.ts
src/tear/dock.ts
src/tear/float.ts
src/tear/hosts.ts
src/tear/metadata.ts
src/tear/types.ts
src/tear/wrap.ts

<!-- done: 3 findings, files read: 7 -->
