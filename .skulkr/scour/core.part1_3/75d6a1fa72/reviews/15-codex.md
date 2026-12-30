## Transaction history ignores changes to the errors inside an AggregateError
- where: src/history.ts:91 (sameSnapshotData)
- scenario: Push an AggregateError returned by a helper that constructs it at one call site, then end a transaction with another AggregateError from the same call site and message but a different errors array (for example, a batch import now fails on a different file). With matching stacks and causes, the controller keeps the old snapshot and adds no undo step even though AggregateError.errors changed. The same branch ignores extra own data fields on ordinary Error objects.
- evidence: read
- severity: low
- fix: src/history.ts
- size: function
- cause: Error comparison checks only name, message, stack and cause
- confidence: sure

## A collapsed empty pane can veto resizing its containing strip
- where: src/layout-node-adapter.ts:560 (hasLockedStripDescendant)
- scenario: Put a horizontal strip next to another pane in a horizontal strip with a neighbor seam. In the nested strip, put an ordinary unlocked pane and an empty container with lock.resize and the default zero-extent collapse policy. The empty container stays zero pixels wide and its height is unchanged when the outer seam moves horizontally. The traversal still treats the empty container as a drawn resize-locked pane and makes the outer seam immovable. Even the bounded strip path subtracts only placedOf().unplaced, which excludes zero-extent entries in placedOf().shut.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: lock traversal retains collapsed slots outside the active resize axis
- confidence: sure

## A strip can keep enforcing a pane's resize lock after truth has unlocked it
- where: src/layout-node-adapter.ts:351 (itemIn)
- scenario: Draw a two-pane neighbor-resize strip from a store with notifyMs throttling. After publishing lock.resize on one pane, clear it with setLock(id, false) and lay the host out before the next publication. The projected item still takes lock.resize from the held record, so neighborRange gives zero travel. Dispatch recomputes the row from truth and accepts a normal drag on the same seam. The displayed seam should reflect the current resize permission, as the truth-side descendant projection and dispatch do.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: direct resize lock is read from publication while dispatch reads truth
- confidence: sure

## Transaction history drops edits that change only a plain object's key order
- where: src/history.ts:110 (sameSnapshotData)
- scenario: Keep column settings in a plain object whose Object.keys order determines the displayed column order. Push a snapshot with { title: true, status: true } and end a transaction with { status: true, title: true } after a column reorder. Every lookup by key still yields the same value, so history considers the transaction unchanged even though rendering from the new snapshot reverses the columns.
- evidence: read
- severity: low
- fix: src/history.ts
- size: line
- cause: own keys are compared as an unordered set
- confidence: sure

## An outer seam keeps stale bounds when a secondary inner view changes its filter
- where: src/layout-node-adapter.ts:526 (hasLockedStripDescendant)
- scenario: Mount two ContainerHosts for a nested strip. The newer host always filters out its resize-locked child, while the older host uses a filter that can hide or show the child. Cache the outer strip's layout while the older host shows it. Change the older host's filter result to hide it and make an unrelated store update. The older inner view updates, but the outer host's recorded admissions cover only the newer host visited by derivedLimits. The outer seam retains the cached zero-travel bounds even though the dispatch path builds a fresh row and finds that neither inner view shows the locked child.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts, src/container-host/state.ts
- size: design
- cause: resize-lock admission dependencies are omitted from the layout cache
- confidence: sure

## Files read

src/guide/Draft.tsx
src/guide/demos.css
src/guide/demos.tsx
src/guide/draft.css
src/history.ts
src/index.ts
src/internal-snapshot-registration.ts
src/layout-node-adapter.ts

<!-- done: 5 findings, files read: 8 -->
