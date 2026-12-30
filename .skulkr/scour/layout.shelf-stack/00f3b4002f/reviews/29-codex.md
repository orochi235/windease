## Clipping a seam without a viewport can discard its longest exposed stretch
- where: src/layout/sticky.ts:190 (clipUnderBands)
- scenario: Call the exported clipUnderBand without a visible rect, on an x seam at (0,0) of size 4×100 and a frozen x band at (0,0) of size 3×70. The seam has an exposed 1×100 stretch along its right edge and a 4×30 stretch below the band. The helper returns the 30px stretch because it has greater area, though clipUnderBand promises the longer piece when no viewport is supplied.
- evidence: read
- severity: low
- fix: src/layout/sticky.ts
- size: function
- cause: area scoring used without a viewport
- confidence: sure

## A root seam that names only childId captures none of that root's size
- where: src/layout/seam-bury.ts:186 (captureSeam)
- scenario: A headless host exposes a single-root resize-x affordance with childId set to its workspace root, and omits the optional affects list. It captures before resizing the root from hints.size.w=240 to 160, then calls restoreSeam on cancel. captureSeam uses childId to identify the root path but only collects affects and seam siblings on that path. The empty capture makes cancel report success while leaving the root at 160.
- evidence: read
- severity: low
- fix: src/layout/seam-bury.ts
- size: line
- cause: root capture drops the childId fallback
- confidence: sure

## An earlier placement owner can have its new width overwritten during seam hide
- where: src/layout/seam-bury.ts:409 (commitBury)
- scenario: Two controlled panes A and B receive restoration requests in that order when a horizontal seam hides a pane. B had width 250 before the drag and 200 when release begins. A's placement owner changes B's width to 300 as part of its response, and B's owner applies the bag the host gives it. B's deferred patch is recomputed from live placement but unconditionally replaces the resized axis with the previously prepared width 250. The owner receives 250 and overwrites the application update of 300, which the drag never owned.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx
- size: design
- cause: deferred restoration refreshes geometry without rechecking drag ownership
- confidence: sure

## Splitting a hidden first tab can take over the body from the visible fallback
- where: src/layout/stack.ts:168 (renameChild)
- scenario: A stack has tabs A, B, C in that order. A and C are hidden, and the host sets activeId to C while C is hidden. The stack draws B. The host imperatively splits A, which creates a visible wrapper in A's first slot. Because C is still a child, renameChild skips the branch that preserves the tab previously drawn when replacing a hidden first child. With C still hidden, layout now falls back to the new wrapper and covers B. B should stay drawn when replacing A's slot, just as it does when activeId is unset.
- evidence: read
- severity: low
- fix: src/layout/stack.ts
- size: function
- cause: saved-child existence treated as an effective tab selection
- confidence: likely

## Files read

src/layout/seam-bury.ts
src/layout/shelf.ts
src/layout/skyline.ts
src/layout/stack.ts
src/layout/sticky.ts

<!-- done: 4 findings, files read: 5 -->
