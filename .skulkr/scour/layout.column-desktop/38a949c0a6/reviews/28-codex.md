## Mirroring corrupts rectangles that share a channel key
- where: src/layout/channel-rects.ts:34 (mapChannelRects)
- scenario: A custom icon strategy follows the documented rectangle-channel API and encodes two left-aligned rectangles using a shared x key, with widths 20 and 60. In a 200-pixel-wide right-origin desktop, they need x coordinates 180 and 140. Both transformed rectangles write the same key, so definition order decides which rectangle is misplaced.
- evidence: read
- severity: low
- fix: src/layout-types.ts, README.md
- size: design
- cause: the schema permits shared coordinates that diverge under a transform
- confidence: sure

## Sparse grid reservations allocate a dense prefix of the grid
- where: src/layout/cell-packer.ts:58 (CellMask.write)
- scenario: A timeline grid with 1,440 minute columns and explicitly placed items indexed by minute and day reserves one item on day 36,500. Holding that one cell allocates about 6.3 MiB of row masks per packer, including every empty day and every unused word. Moving it to a later day grows memory in proportion to the absolute date, even when the number and size of placed items stay fixed.
- evidence: read
- severity: low
- fix: 
- size: design
- cause: occupancy storage is indexed densely by absolute row
- confidence: sure

## Geometric containment forces unrelated channel rectangles to move together under tilt
- where: src/layout/channel-rects.ts:20 (mapChannelRects)
- scenario: A custom map strategy reports a large region rectangle and an independently projected marker rectangle inside it using the documented channelRects API. Under tilt, the marker is scaled and positioned in the region's projected frame instead of being projected at its own near-edge depth. Moving the marker just outside the region switches the mapping and makes it jump. The rectangle declarations carry no attachment relationship.
- evidence: read
- severity: low
- fix: src/layout-types.ts, src/layout/stack.ts, src/layout/warp.ts
- size: design
- cause: containment is treated as an explicit frame relationship
- confidence: sure

## A literal flat key can capture a nested strategy's conflict
- where: src/layout/config-check.ts:202 (hasValidValue)
- scenario: A custom strategy declares numeric keys cols, columnWidth and a literal inner.cols, with cols and columnWidth exclusive. Wrap it in desktopStrategy and set only inner: { cols: 2, columnWidth: 80 }. The forwarded conflict names inner.cols and inner.columnWidth. The merged schema also has the literal flat inner.cols, so validation reads the absent flat key and misses the conflict inside the bag that the strategy actually reads.
- evidence: read
- severity: low
- fix: src/layout/inner-config.ts
- size: design
- cause: literal keys and forwarded nested paths share one string representation
- confidence: sure

## Column accepts an incomplete pocket configuration and silently disables it
- where: src/layout/column.ts:79 (columnStrategy.configSpec)
- scenario: A host sets pocket: { w: 40 } while updating the options for a masonry board, or supplies pocket: { w: 40, h: 0 }. Both configurations pass the checker, but packPocketSize requires two positive dimensions and silently runs the ordinary column pass. The spec should diagnose the supplied pocket as incomplete or unusable.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: design
- cause: nested pocket fields are optional and accept all finite numbers
- confidence: sure

## A window's zoom button stays actionable under a resize lock
- where: src/layout/desktop-controls.ts:151 (controlBox)
- scenario: A desktop uses controls: ['close', 'zoom'] and the host applies lock.resize to one window. The zoom button remains in keyboard navigation and is announced as actionable, but dispatchControl discards its clicks. Zoom changes the pane's size, so it should participate in the documented filtering of affordances whose affected pane is resize-locked.
- evidence: read
- severity: low
- fix:
- size: line
- cause: zoom control omits its resize target
- confidence: sure

## Ordinary placement data can crash zoom controls if it meets part of the zoom record shape
- where: src/layout/desktop-controls.ts:125 (zoomOf)
- scenario: An app stores its own zoom history in the extensible placement bag, such as zoomRecord: { wrote: { x: 0, y: 0 } } for a pan-only view. When the node moves into a desktop, its placement carries over. With x: 0, y: 0, a stored size and an enabled zoom control, zoomOf reaches sameSize and dereferences the absent wrote.size during layout. A record with a matching wrote rectangle and missing prior can similarly throw when restoring. Treat unrelated or incomplete records as inactive.
- evidence: read
- severity: low
- fix:
- size: function
- cause: zoom state is trusted after checking only for wrote
- confidence: sure

## Resizing a window to its supported minimum can erase all title controls
- where: src/layout/desktop-controls.ts:215 (controlAffordances)
- scenario: Use controls: ['close'], resizable: ['w', 'e'], edgeSize: 20 and no title drag. Resize a window without minSize to its supported minimum width of 40. Both side handles are 20 pixels wide and span the title band, so controlAffordances reserves the entire width and drops the close box. Its north-edge fallback gives no relief. Keep control access when allocating handles at the minimum, as the draggable path already does by narrowing the side handles.
- evidence: read
- severity: low
- fix: src/layout/desktop/layout.ts, src/layout/desktop/resize.ts
- size: function
- cause: control layout has no fallback for two side handles consuming the band
- confidence: sure

## A second flat desktop wrapper hides the innermost schema's option mismatch
- where: src/layout/config-check.ts:245 (registerSharedFlatFields)
- scenario: The checker flags overflowMode: 'clip' passed flat to desktopStrategy(columnStrategy), because column receives the setting but only understands 'scroll' and 'unplaced'. Add a second flat desktop wrapper with desktopStrategy(desktopStrategy(columnStrategy)). Both desktops share the same overflowMode descriptor, so the outer wrapper registers no extra check and diagnostics go quiet, though column still receives and ignores 'clip'.
- evidence: read
- severity: low
- fix: src/layout/inner-config.ts
- size: function
- cause: comparing only the immediate merged field drops transitive flat schemas
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/channel-rects.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 9 findings, files read: 6 -->
