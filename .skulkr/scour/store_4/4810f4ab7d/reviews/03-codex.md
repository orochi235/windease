## A nested tick leaves the easing turn behind the rest of the store
- where: src/store/turn.ts:81 (tick)
- scenario: Start two linear 100 ms turns and tick at 0. At the 50 ms sample, let the first turn's easing callback advance the same store to 100 ms once. The second turn commits at 100 ms, but the first is skipped by the nested tick and publishes its 50 ms angle afterward. A driver that supplied the terminal timestamp still has an unfinished turn until it ticks again.
- evidence: read
- severity: low
- size: function
- cause: the callback guard drops the newer clock sample for the busy turn
- confidence: sure

## Stack operations wrap tabs in an existing stack registered under an alias
- where: src/store/wrap.ts:181 (stackNodes)
- scenario: Register the built-in stack strategy as `tabs` in a ContainerHost registry, create a container using that ID, and call `stackNodes` with a source outside it and an incumbent tab inside it. Focus and arrival code recognize the existing stack, but this call removes the incumbent and nests a new stack in its slot. The source should join the existing tab list, as it does under the default strategy ID.
- evidence: read
- severity: medium
- fix: src/dnd/structuralDrop.ts, src/dnd/DragEngine/accept/intent.ts
- size: function
- cause: literal strategy ID checks in the existing-stack branch and its destination guard
- confidence: sure

## Splitting an active tab loses selection when the outer stack uses an alias
- where: src/store/wrap.ts:570 (transferWrappedSelection)
- scenario: In a hosted stack registered as `tabs`, show three unpinned tabs and select the middle tab, with `fallback: 'next'`. Split a pane from another container onto that tab. The provisional wrapper is inserted before the selected tab. When the old tab leaves, fallback selects the last tab, hiding the split that replaced the selected slot. With the default stack ID the replacement is selected before the departure.
- evidence: read
- severity: medium
- size: function
- cause: selection transfer bypasses the host's stack strategy resolver
- confidence: sure

## Destroying the new wrapper during a move leaves a partially completed wrap
- where: src/store/wrap.ts:532 (moveIntoWrapper)
- scenario: Split two sibling panes. In a `node.moved` listener for the first pane, call `store.getNodeTruth(wrapperId)?.lifecycle.send('destroy')`. Direct lifecycle transitions are supported while the record remains registered. The first pane is already in the destroyed wrapper, and the second move throws because the destination is destroyed. The failed operation should leave both panes in their original slots.
- evidence: read
- severity: medium
- size: design
- cause: the wrap exposes the first transfer before securing the destination for both transfers
- confidence: sure

## A new stack overwrites an observer's explicit choice of the default tab
- where: src/store/wrap.ts:271 (stackNodes)
- scenario: Stack A onto B in a new stack without an explicit active ID. In the `node.moved` listener for A, call `updateContainerConfig(stackId, { activeId: undefined })` to select the first visible tab, B. Although the config setter records this as an explicit selection write, the wrap compares only the active ID value before and after the move. Both are undefined, so it selects A. The existing-stack path preserves the same observer write.
- evidence: read
- severity: low
- size: line
- cause: comparing the selection value instead of tracking selection writes
- confidence: sure

## A pane destroyed during transaction begin can still be used as a wrap target
- where: src/store/wrap.ts:112 (liveWrapTargets)
- scenario: Begin a split onto a visible pane, and have a `transaction.begin` listener destroy that pane with `lifecycle.send('destroy')`. The record and parent link survive, so the target passes revalidation and the wrap moves the dead pane into a new group with the live source. The split should reject the now-destroyed target before making its own changes.
- evidence: read
- severity: medium
- size: function
- cause: target revalidation checks lifecycle identity but omits lifecycle state
- confidence: sure

## The moveNodes API promises consecutive slots even when the destination has no consecutive slots free
- where: src/store/store.ts:281 (Store.moveNodes)
- scenario: In a container ordered A, P, B, Q, pin P at 1 and Q at 3, then call `moveNodes([A, B], parentId, 0)`. A and B are already under the destination, a supported use. The only free slots are 0 and 2, so the batch remains on opposite sides of P. The API should document that contiguity and the requested index yield to destination pins.
- evidence: read
- severity: low
- size: line
- cause: the API comment omits the pin-routing fallback
- confidence: sure

## Files read

src/store/store.ts
src/store/turn.ts
src/store/wrap.ts

<!-- done: 7 findings, files read: 3 -->
