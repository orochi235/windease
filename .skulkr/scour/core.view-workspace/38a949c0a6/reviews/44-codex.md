## Importing core reads browser storage
- where: src/trace.ts:134 (readInitialConfig)
- scenario: Import core in a browser with no trace override. Module initialization reads localStorage before any adapter attaches, making the core itself responsible for browser I/O. The documented browser trace switch should be read by the browser adapter.
- evidence: read
- severity: low
- fix: src/view-dom.ts
- size: function
- cause: browser trace bootstrap in core module
- confidence: sure

## The workspace can alternate indefinitely between two sidebar sizes
- where: src/workspace.ts:604 (arrangeWorkspace)
- scenario: In an 800px flex row, two fixed 200px sidebars share a 400px flexible center with a 200px minSize hint. Restore a saved 350px width for each sidebar. The independent pair limits accept both widths, leaving the center 100px. After measurement both sidebars clamp to 250px, leaving the center 300px. The next measurement permits 350px on both again. Workspace remeasures after each commit, so this can repeat. The two stored widths need to share one budget that preserves the center's floor.
- evidence: read
- severity: high
- fix: —
- size: design
- cause: independent constraints for concurrent sizes sharing one flexible pane
- confidence: sure

## A clipped zero-width pane can lose its pointer handle
- where: src/workspace.ts:393 (workspaceAffordanceClip)
- scenario: Use the zero-width sidebar geometry from the clips-enabled workspace test. The 4px seam centered at x=0 bridges the two clips and draws at x=0..2. Workspace passes that clipped rect back into workspaceAffordanceClip for the padded hit area. Its center is now x=1, outside the 0.5px tolerance of the actual seam at x=0. The helper returns the zero-width clip intersection and the handle cannot be grabbed to reopen the sidebar.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: function
- cause: recomputing seam center from the clipped drawing rect
- confidence: sure

## Seams on different axes can share an ID and dispatch to the wrong axis
- where: src/workspace.ts:81 (seamId)
- scenario: In a custom workspace, two overlapping roots offset on both axes can declare an x seam and a y seam between the same endpoints. Arrangement emits two handles with the same ID. If the x seam is declared first, the y handle's dy-only drag resolves the x seam and is ignored. Each declared axis needs an independently addressable handle.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: axis omitted from seam identity
- confidence: sure

## Pointer mapping treats a pane under perspective as an affine rectangle
- where: src/view-dom.ts:245 (linearTransform)
- scenario: Put a preview target under a parent styled with perspective: 600px and turn the target with rotateY(30deg). The two vertical edges render at different heights. The adapter keeps only the 2D matrix entries and fits them to the bounding rectangle. The resulting hit test admits points above the shorter edge, and layoutPointIn reports cursor coordinates that miss the actual layout point under the pointer.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: perspective discarded before reconstructing the screen mapping
- confidence: sure

## Files read

src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 5 findings, files read: 5 -->
