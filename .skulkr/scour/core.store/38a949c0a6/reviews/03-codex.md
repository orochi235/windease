## Removing a sibling shifts a pin even when its held slot still exists
- where: src/store.ts:1042 (clampPins)
- scenario: A parent contains [A, B, C] with B pinned at index 1. Unregister A or move it out. The remaining order is [B, C] and B's pin is rewritten to 0 even though index 1 is still available and B can hold it in [C, B].
- evidence: read
- severity: medium
- size: function
- cause: pin repair records the shifted order without restoring available held slots
- confidence: sure

## Reordering a pinned child changes its pin without emitting the pin event
- where: src/store.ts:962 (reorderInParent)
- scenario: Pin A at index 0 in [A, B], then call reorderInParent(A, 1). The pin becomes 1, but a host listening to node.pinnedChanged to track held indices gets no event for A. Moving the same pin with setPinned emits that event.
- evidence: read
- severity: medium
- size: function
- cause: writePin updates the pin without announcing it, and the direct reorder path never reports it
- confidence: sure

## Moving a previously focused node leaves stale focus memory in its former container
- where: src/store.ts:861 (settle)
- scenario: Focus A in group X, then B in an unrelated group. Move A from X to Y. X's public lastFocusedId still names A despite A no longer belonging to X, so a host that restores X's remembered focus instead focuses A in Y. ContainerCap documents clearing the value on reparent.
- evidence: read
- severity: medium
- size: function
- cause: focus cleanup checks only the global focused ID
- confidence: sure

## Splitting onto a last-slot pinned sibling throws after both panes have moved
- where: src/store.ts:2124 (splitInto)
- scenario: A root has two children [A, B], with B pinned at index 1. Split A onto B. The operation creates the group and moves both children into it, then requests pin 1 in a root whose sole child is now the group. PinIndexError escapes with the split already applied and the group unpinned. The inherited pin needs to land at the available slot 0.
- evidence: read
- severity: high
- size: function
- cause: pin transfer uses the old parent length's index after removing a sibling
- confidence: sure

## Splitting a pane onto its own auto-unsplitting parent can delete the target mid-operation
- where: src/store.ts:2110 (splitInto)
- scenario: Root R contains group G with autoUnsplit enabled and children A and B. Call splitInto(A, G, { id: H, axis: 'x', edge: 'start' }). Moving A first leaves G with B, so automatic unsplit replaces G with B. The second move throws NodeNotFoundError for G, leaving H created with only A, and G gone. The operation needs to settle after both moves or refuse this case before mutating.
- evidence: read
- severity: high
- size: design
- cause: intermediate move coalesces a container the next move still needs
- confidence: sure

## Strict split checks a different axis from the one the group lays out
- where: src/store.ts:2084 (splitInto)
- scenario: Split two panes with minSize { w: 30, h: 90 } each into a 140×120 slot, requesting axis 'x' with config { axis: 'y' }. Strict validation checks 60 pixels against the width and passes. The created group's config uses the supplied override 'y', where the panes need 180 pixels and cannot fit.
- evidence: read
- severity: medium
- size: function
- cause: raw axis drives strict sizing while merged config drives layout
- confidence: sure

## Moving a grid child to its current flow index leaves its explicit cell in force
- where: src/store.ts:560 (moveNode)
- scenario: A first child in childOrder has an explicit grid cell { col: 2, row: 0 }. Call moveNode(child, parent, 0) to return it to the grid's flow at index 0. Its resulting order index is still 0, so the cell survives and the child renders at column 2. The same index-based shortcut affects moveNodes and reorderInParent, even though the placement documentation says both moving and reordering clear cell.
- evidence: read
- severity: medium
- size: function
- cause: unchanged order index is mistaken for unchanged visual placement
- confidence: sure

## A focus event can leave two focus machines focused
- where: src/store.ts:1810 (#focusInner)
- scenario: A host listens for A's focus transition and immediately redirects focus to B, for example when the newly focused pane requires a different active pane. The outer focus call emits A's transition before writing focusedIdValue, so the nested call cannot find and blur A. B becomes focused and the outer call sets focusedIdValue back to A while both machines remain focused.
- evidence: read
- severity: medium
- size: function
- cause: synchronous notification exposes a focus machine update before the global focus pointer changes
- confidence: sure

## Overlapping animations collapse separate history steps
- where: src/store.ts:1178 (turnTo)
- scenario: Wire HistoryController to store transaction events as documented. Start a 100 ms turn on A, then start a longer turn on B before A finishes. A's end drops history depth from two to one, so it commits nothing. B's end commits both together. Undoing B also undoes A even though each turn has its own advertised history bracket.
- evidence: read
- severity: medium
- size: design
- cause: independent overlapping animation lifetimes are emitted as nested store-wide history transactions
- confidence: sure

## StoreEvents promises published transitions while listeners receive truth transitions
- where: src/store.ts:45 (StoreEvents)
- scenario: Enable lifecycle dwell, subscribe to node.transitioned, then hide a visible node. The listener runs synchronously with to: 'hidden' while getNode still reads 'visible', and receives no matching node.transitioned when the hidden state publishes. The StoreEvents API comment promises exactly the opposite timing, while Throttling.stories.tsx uses the synchronous event to show truth.
- evidence: read
- severity: low
- size: line
- cause: public event type documentation describes the wrong timeline
- confidence: sure

## A declared array config turns into an object on update
- where: src/store.ts:1324 (updateContainerConfig)
- scenario: A custom strategy uses a JSON-safe array of column widths as config. Set its config to [100, 200], then call updateContainerConfig with [150]. The store produces an object with keys 0 and 1, keeping the old second width and dropping array behavior. An array value needs to remain an array.
- evidence: read
- severity: medium
- size: function
- cause: typeof-object merge guard treats arrays as record patches
- confidence: sure

## Turning off pinning removes pins through an arrange lock
- where: src/store.ts:1505 (setAllowsPinning)
- scenario: Pin A in its parent, then lock the parent's arrange axis. unpin(A) throws as documented, but setAllowsPinning(parent, false) silently unpins A and prevents further pins. The same arrangement lock should guard this bulk removal.
- evidence: read
- severity: medium
- size: function
- cause: pin-policy setter lacks the arrange guard used by the other pin mutations
- confidence: sure

## Registration admits pins into containers that have opted out
- where: src/store.ts:357 (registerNode)
- scenario: Create a parent with allowsPinning: false, then register a child using createNode's placement option with { pinned: 0 }. getPinnedIndex reports 0 and future reorders route around it even though the parent forbids pins. setPinned on the same child refuses the operation and moving the child into such a parent clears the pin.
- evidence: read
- severity: medium
- size: function
- cause: registration appends the child without enforcing the destination pin policy
- confidence: sure

## A cross-parent move can publish the child while its old parent still lists it
- where: src/store.ts:531 (moveNode)
- scenario: With lifecycle dwell and no stagger, show an already published hidden source group and move one of its visible children to a visible target before the group's dwell ends. The moved child and target order publish on the next flush, while the source group retains its old childOrder until dwell expires. The published tree lists the child under both groups, with its published parentId pointing only to the target. The same structural writes on registration explicitly bypass dwell for both ends.
- evidence: read
- severity: medium
- size: function
- cause: parent link updates use ordinary dirty marks while the moved record bypasses dwell
- confidence: sure

## Existing-stack drops silently discard the supplied stack configuration
- where: src/store.ts:1966 (stackNodes)
- scenario: Call stackNodes(A, B, { id: G, config: { headerSize: 28 } }). The config takes effect when B is outside a stack. When B is already in a stack, A arrives and activates but headerSize is ignored. The shared options type accepts the configuration in both cases and gives a caller no way to distinguish the paths.
- evidence: read
- severity: low
- size: design
- cause: one options shape advertises config for both stacking paths but only the constructor consumes it
- confidence: sure

## The unsplit API comment gives callers the wrong group lifetime
- where: src/store.ts:1922 (unsplit)
- scenario: Create a group through splitInto, remove one of its two panes, and call unsplit manually on the remaining one-child group as the API comment suggests. The removal already unsplit and unregistered that group, so the manual call throws NodeNotFoundError.
- evidence: read
- severity: low
- size: line
- cause: documentation predates autoUnsplit
- confidence: sure

## Files read

src/store.ts

<!-- done: 16 findings, files read: 1 -->
