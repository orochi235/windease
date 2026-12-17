## A no-op history transaction can discard redo when equivalent snapshot data is shared
- where: src/history.ts:17 (sameTransactionSnapshot)
- scenario: Keep an immutable snapshot with `left` and `right` referencing the same plain size object. Push a later snapshot, undo, and end a no-op transaction with a fresh JSON round-trip of the restored data. The first size comparison records the left-hand object against the new left object, so the identical right-hand value fails because it has a different identity. History adds an undo step and truncates redo even though the plain snapshot data is equal by value.
- evidence: read
- severity: medium
- size: function
- cause: comparison tracks one counterpart per object instead of visited object pairs
- confidence: sure

## A registered machine runs a stale entry callback when a transaction returns to the same state
- where: src/fsm.ts:152 (Machine.announce)
- scenario: Register a node with a lifecycle machine that has a visible entry callback. In one transaction, send show, hide, then show. Each send queues a separate announcement. At commit the first and last show announcements each see the final visible state and each considers itself the last transition in its single-send batch, so the visible entry runs twice against the same final state. The superseded entry should be skipped while both transition notifications are still delivered.
- evidence: read
- severity: medium
- size: function
- cause: stale-entry detection compares state and batch position without transition identity
- confidence: sure

## A wrapped stack previews the wrong tab when it is configured to show the dropped pane
- where: src/layout-node-adapter.ts:704 (runStrategyWithOptions)
- scenario: Register `floatingStrategy(stackStrategy)` with `inner: { show: 'dropped', activeId: 'old' }` and drag a tiled pane in from another container. The preview reads `show` and writes `activeId` at the outer level, so the wrapped stack keeps displaying the old tab. Committing selects the arrival using the effective inner options and patches the nested active ID.
- evidence: read
- severity: medium
- size: function
- cause: stack preview selects tabs using outer configuration
- confidence: sure

## A strip registered under a different ID bypasses descendant resize locks
- where: src/layout-node-adapter.ts:110 (isLayoutStrip)
- scenario: Register an inner strip under `row` and place it inside an outer strip. Lock the inner strip's visible leaf against resizing, then drag the outer seam beside the inner strip. The descendant walk stops at `row`, leaving the outer pane resizable. The same strip registered under `strip` propagates the lock and holds the pane's size.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts, src/focus/strategy-visibility.ts
- size: function
- cause: strip detection tests the registry key instead of the registered strategy
- confidence: sure

## Releasing an armed gesture with an undefined payload throws before commit
- where: src/gesture.ts:187 (Gesture.release)
- scenario: Use `Gesture<void>` for a single-action handle with `commit: () => apply()`. Begin, offer `undefined`, and release. The gesture uses null for disarm and accepts the offer, but on the first preparation pass both `previous?.armed` and `armed` are undefined. The equality branch then reads `previous.label` from an absent previous attempt. Release cancels and throws instead of running the action.
- evidence: read
- severity: medium
- size: line
- cause: optional access equates an absent attempt with an undefined payload
- confidence: sure

## A rolled-back removal can leave the restored node spuriously focused
- where: src/fsm.ts:186 (Machine ownership teardown)
- scenario: Save the focus machine of a visible, blurred pane. Inside `store.transact`, unregister the pane, send `focus` through the saved machine, then throw. Unregistration immediately detaches the machine owner, so the send takes the standalone path and can notify subscribers before the transaction ends. Rollback restores the pane and its subscription but never undoes the detached focus transition, leaving the pane's machine focused while `focusedIdTruth` still says otherwise.
- evidence: read
- severity: high
- fix: src/fsm.ts, src/store/lifecycle.ts, src/store/write.ts
- size: design
- cause: machine ownership ends before removal is irrevocable
- confidence: sure

## A split preview can keep stale sizes when a nested pane fills or empties
- where: src/layout-node-adapter.ts:434 (previewCollapseItems)
- scenario: Preview splitting onto an empty grid group in a strip, with a collapse policy that gives the empty group a narrow extent. While holding the preview in place, show a child inside the grid. ContainerHost checks for a new collapse answer for the descendant visibility change, but the split shortcut returns the outer wrapper items, whose stand-in for the target never carries collapse. The cache key stays the same and the split keeps drawing the previously collapsed half.
- evidence: read
- severity: medium
- size: function
- cause: collapse invalidation only projects the split's outer wrapper
- confidence: sure

## A stack preview picks a filtered-out fallback tab and then jumps to the first tab
- where: src/layout-node-adapter.ts:706 (runStrategyWithOptions)
- scenario: A stack with `fallback: 'next'` has visible children in the order first, active group, filtered tab, last. Its host filter excludes the third tab. Drag the active group's sole pane up into the stack so the group auto-prunes. The preview picks the filtered tab as the next candidate, then the strategy shows the first tab because the selected one is missing. Commit skips the filtered candidate and selects the last tab.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts, src/layout-node-adapter.preview.test.ts
- size: function
- cause: preview fallback candidates ignore the host filter
- confidence: sure

## Files read

src/errors.ts
src/events.ts
src/fsm.ts
src/gesture-dom.ts
src/gesture.ts
src/guide/Draft.tsx
src/guide/demos.css
src/guide/demos.tsx
src/guide/draft.css
src/history.ts
src/index.ts
src/internal-snapshot-registration.ts
src/layout-node-adapter.ts

<!-- done: 8 findings, files read: 13 -->
