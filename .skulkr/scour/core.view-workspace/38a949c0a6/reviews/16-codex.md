## Importing core tracing reads browser storage
- where: src/trace.ts:107 (readInitialConfig)
- scenario: Import the core package in a browser without a trace environment variable or global override → import reads window availability and synchronously queries localStorage before the caller configures any tracing. Browser trace discovery belongs at the adapter boundary under the core's DOM-independent contract.
- evidence: read
- severity: low
- fix: src/index.ts
- size: design
- cause: browser configuration discovery in a core module initializer
- confidence: sure

## Restoring a spy installed before the first event recorder disables future recordings
- where: src/test-utils/record-events.ts:38 (recordEvents)
- scenario: Set up vi.spyOn(store.events, 'emit') in a test fixture, create and stop a recorder in the test, then restore the fixture spy. Create a second recorder on the same store and register a node → restoring the spy removed the forwarding method, but the WeakMap still says it is installed, so the second recorder sees no node.registered event.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cached forwarding installation can be overwritten by spy restoration
- confidence: sure

## A subpixel box loses its ancestor scale when both offset dimensions round to zero
- where: src/view-dom.ts:63 (measuredScale)
- scenario: Put a 0.4px square HTML grip inside a 5x zoomed view → its integer offsetWidth and offsetHeight are both zero while its measured screen box is 2px square. elementScale returns 1 on both axes before reading the precise CSS dimensions, so deltas map to five times their actual layout travel.
- evidence: read
- severity: low
- fix:
- size: line
- cause: rounded dimensions gate access to fractional dimensions
- confidence: sure

## A collapsed CSS axis projects as full size
- where: src/view-dom.ts:204 (elementTransform)
- scenario: Collapse a layout box with scaleX(0), as at the end of a CSS transition → the computed matrix and screen box both have zero X extent, but measuredScale substitutes 1 for the zero screen width. The focus and drop-preview consumers project full-width panes from a box with no on-screen width.
- evidence: read
- severity: low
- fix:
- size: function
- cause: singular axis treated as missing measurement in a forward projection
- confidence: sure

## Horizontal and vertical seams between the same roots share one dispatch ID
- where: src/workspace.ts:81 (seamId)
- scenario: A host declares both an X and a Y seam between the same two partly overlapping roots, such as a freely arranged workspace with independent width and height handles → both affordances get the same ID. A drag on the Y handle resolves the first X seam and reads dx, so a vertical drag cannot update height and keyboard X/Y handles can also collide.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: seam identity omits its axis
- confidence: sure

## Changing the sized root during a drag redirects the held gesture
- where: src/workspace.ts:81 (seamId)
- scenario: Start dragging a seam with sizes 'before', then update the seam to sizes 'after' while the pointer is captured, such as when responsive layout switches which pane flexes → the ID stays unchanged and dispatch uses the new seam configuration. The same drag now writes the other root's hint even though its gesture snapshot was captured for the original sized root. The old gesture should stop when its sizing target changes.
- evidence: read
- severity: low
- fix:
- size: design
- cause: resize gesture identity omits its sizing target
- confidence: sure

## A transform declared on an ordinary inline wrapper can reverse otherwise unreflected pointer movement
- where: src/view-dom.ts:171 (linearTransform)
- scenario: Wrap an inline-block grip or workspace in an ordinary non-replaced inline span and give that span scaleX(-1), for example through a shared mirroring class → CSS does not transform that inline box, but the transform walk includes its matrix. The measured magnitude is still 1 and elementScale incorrectly supplies a negative sign, reversing horizontal movement.
- evidence: read
- severity: low
- fix:
- size: function
- cause: transform walk includes non-transformable inline boxes
- confidence: sure

## Nested 3D rotations discard the depth component before ancestors can project it
- where: src/view-dom.ts:184 (linearTransform)
- scenario: Put a layout box rotated about Y under a wrapper rotated about X with transform-style preserve-3d, as in a tilted card UI → a horizontal layout edge acquires a vertical screen component through its intermediate Z offset. The adapter composes only the 2D submatrices and treats the result as axis aligned, so published focus rectangles and projected drop-preview panes do not follow the drawn panes.
- evidence: read
- severity: low
- fix:
- size: design
- cause: projection to two dimensions before composing ancestor transforms
- confidence: sure

## The exported identity view is typed as writable but throws on assignment
- where: src/view.ts:20 (IDENTITY_VIEW)
- scenario: Initialize a local pan/zoom view from the public IDENTITY_VIEW and update its x field on the first pan → TypeScript allows the assignment because the constant is typed as View, but an ES module throws TypeError on the frozen object. The exported constant should advertise its read-only fields.
- evidence: read
- severity: low
- fix:
- size: design
- cause: mutable annotation and cast erase the frozen type
- confidence: sure

## Files read

src/test-utils/record-events.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

The listed `src/throttle.ts` is absent at the frozen commit. Commit `a2cbc3b9` replaced it with modules under `src/throttle/`.

<!-- done: 9 findings, files read: 6 -->
