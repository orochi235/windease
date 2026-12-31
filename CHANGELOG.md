# Changelog

What changed in each published version, for someone deciding whether to upgrade.
Migration steps for breaking changes live in the README under
[Breaking changes](README.md#breaking-changes); entries here link there rather than
repeating them. `scripts/check-changelog.sh` fails a release whose version has no
section below.

## Unreleased

- Present pending focus as soon as an active CSS effect reveals its pane.

- Check strict split panes in the replacement’s settled slot, including panes inside a configured source wrapper.

- Roll back strict splits whose hooks hide a pane the split promised to keep visible.

- Keep the headless renderer’s registry when checking a strict root reconfiguration.

- Protect previously fitting sibling floors when strict split geometry uses a measured viewport.

- Apply strip slot budgets through wrappers and copied registrations, and use custom row placement rules for other rows.

- Use the target pane’s drawn view to choose split mode and check strict geometry.

- Scroll a pane into view when F6 successfully leaves an editor after probing focus.

- Refresh pane coordinates after order changes even when raising is configured.

- Visit nested slot fallback once and measure assigned text without treating fallback as rendered.

- Enable pane wrapper keyboard commands in every visible copy of a pane.

- Keep blocked panes out of the tab ring after an editor blurs inside an open shadow modal.

- Preserve pane selection when a nested separator takes keyboard focus.

- Keep model focus in sync when an editor synchronously redirects focus back to the requested pane.

- Keep measured navigation geometry when a second view draws a boxless copy of the pane.

- Keep a spanning grid pane from pulling an earlier drop gutter into a later row.

- Keep differently aligned cards on the same wrapping flex insertion line.

- Use resolved grid tracks and configured gutters for placed-grid insertion.

- Allow stepped strip seams to reach a valid width when several followers share the rounding remainder.

- Use the row width budget for seams beside fill panes in scroll and overlap layouts.

- Make strip seam travel follow the drawn layout through overlaps, fill reflow, and end-aligned limits.

- Allow native selection and dragging from another pointer while a handle press is pending.

- Honor calculated CSS gutters when choosing a drop insertion seam.

- Keep wrapped flow seam lookup linear even when many panes overlap the hovered line.

- Resolve flow and placed-grid insertion seams in layout coordinates under oblique rotations.

- Keep stepped strip resize recipients from moving opposite to the requested trade.

- Restore the active drag overlay if an app dismisses its popover.

- Keep shadow-root drag handles interactive when an unrelated corner overlay disappears.

- Keep whole-pane reordering available inside a modal when its pressed icon is replaced.

- Preserve unsqueezed pixel sizes when resizing two sized panes beside a fill pane.

- Keep a pending drag eligible when a boxless handle replaces its pressed icon.

- Include in-flow children of boxless panes with a positioning declaration in drop seams.

- Preserve the explicit Zone view when fit has no designed viewport.

- Dockview and Golden Layout put incoming tabs into their own groups on main-axis edges. Other containers can opt in with drop.wrapInsert.

- Batch root-order removals when replacing the contents of an existing store from a snapshot.

- Resolve SVG view-box clips against the enclosing viewport and map nested SVG graphic bounds into the hit frame.

- Measure ordinary inline text through observeNatural and refresh it when its text or wrapping changes.

- Keep newer controlled resize offers pending after earlier answers, and undo only the placement fields the gesture changed.

- Select projected stack fallback tabs on the page left by the departure hook.

- Use the mounted slot for drop admission and wrapper previews when an automatic unsplit promotes a pane.

- Restore pending controlled placement answers when an affordance step rolls back.

- Cancel strategy track drags without losing concurrent edits in cyclic configuration.

- Predict the same survivor sizing that an automatic unsplit commits, including temporary turned-pane extents.

- Measure the assigned contents of a boxless shadow slot used as a drop target.

- Resolve percentage-dependent CSS math in resized transforms and transform origins, including stepped inline transforms when Typed OM cannot represent them.

- Honor the pane’s own visibility and clip path in pointer hits, and allow top-layer panes to escape ancestor clips.

- Restore opaque strategy config objects intact when canceling a drag.

- Restore prototype-named placement metadata when canceling an affordance.

- Allow cancellation of position-only drags when the pane becomes resize locked.

- Keep empty rectangular clip paths empty when their elements are rotated or skewed.

- Support edge-only host rectangles throughout element frame conversions.

- Respect ancestor overflow on drop targets that use display: contents.

- Preserve zero-width or zero-height scrollports when overflow clips on the collapsed axis.

- Report delayed controlled sizes and keyboard hide restorations when their owners apply them, even after the handle detaches.

- Settle collapse acceptance in rounds so sibling drop targets do not recursively probe one another.

- Keep the last resize write immediate when a listener detaches its handle during dispatch.

- Skip resize completion reports when strategy tracks return to their starting sizes.

- Refresh pane order when a late open shadow root changes how its children are slotted.

- Hide window controls for placed panes omitted by an overlay that marks its visible panes.

- Draw split previews over overlay panes at their rendered depth and use the drawn contents of boxless flow panes.

- Enable configured drop gestures on standalone declarative Containers.

- Report resize changes that stand when cancellation fails to restore a controlled pane.

- Report surviving pane sizes when the first pane of a resize is removed.

- Keep hit-testing the original overlay panes while a drop preview moves them out of view.

- Keep declared panes in the enclosing preset’s layout and drop boundary when a Container wraps the same node.

- Clarify viewport sizing for both forms of React Container.

- Avoid retaining IDs from abandoned React renders in mounted child registries.

- Keep settle transitions enabled in independent React stores during an outer resize.

- Keep ongoing subtypes off one-shot spells in the duel board.

- Resume intrinsic-width observation after reinserting a measurement element and follow font events in its current document.

- Recheck the resting pointer when a container switches between box and pane observation.

- Exclude persistent scrollbar gutters from natural content-width measurements.

- Use the visible position of a sticky split slot to map the pointer and preview cursor.

- Recheck pending publication groups when host layout inputs change, including during a publication wave.

- Keep a new floating position when a docking hook floats the pane back into its source.

- Measure max-content widths without starting CSS width transitions on the measurement element.

- Restore a pane’s natural size when a transaction rolls back a replacement using its ID.

- Keep desktop cascade slots through window gestures and let the Explorer preset wrap at the current viewport.

- Refresh observed scroll clips when styles change the padding box without resizing the border or content boxes.

- Preserve Golden Layout split-slot minimums when closing tabs promotes a pane into another strip.

- Preserve the paint order of overlapping panes and slots in flattened split previews.

- Preserve withheld tabs, page membership, and channel owners when flattening drop previews.

- Use live placement controls and explicit headless state when checking preview handles.

- Keep sticky panes inside previewed splits positioned relative to their new split.

- Refresh ancestor size limits when measuring a nested view changes which view supplies those limits.

- Suppress drop-preview reveal handles when they require a different drag direction from the live handle.

- Restore the measurement element’s original style attribute presence when releasing a natural-size binding.

- Compose Container and Zone pan and zoom with authored transforms, including their CSS animations, transitions, inheritance, and important declarations.

- Reserve leading overflow for a container’s drawn transform and account for CSS zoom when compensating its scroller.

- Bound SVG seam clips by their filled paths, excluding retraced lines and contours canceled by the fill rule.

- Remap a stationary drop preview when its container or an ancestor scrolls under the pointer.

- Update font-relative spacing on fit frames throughout font transitions and animations.

- Report visible and sticky layout coordinates from the container origin when generated overflow margins shift it inside a scroller.

- Apply overflow margins through the CSS cascade with or without the baseline stylesheet, preserving authored zero margins and compensating before paint.

- Resolve fitted self-alignment using the container’s writing direction, including RTL and vertical writing modes.

- Restore generated overflow spacing in layout-hosting Panels when a logical margin’s CSS variable is unset.

- Keep reversed scrollers anchored when their range stays fixed and restore the scroll displacement a container introduced when it unmounts.

- Preserve inline transforms and margins that override class styles when fitting a Container or Zone.

- Measure the natural height of width-only panes independently of the shelf slot they fill.

- Publish a replacement container host’s viewport to ancestor previews after React commits it.

- Retire custom affordance presses and renderer state together when the strategy signature or bury action changes.

- End held affordance presses when a strategy changes a prototype hook or replaces the behavior inside a wrapper.

- Keep click affordances pressed across accessible name changes. Use `action` to distinguish actions of a name-only control that shares one ID.

- Wrap quarter-turned content-sized panes at their upright width.

- Publish container switches with the child updates that make the new selection possible and with focus handoffs that change what the container draws.
- Refuse strict cell drops on flowed page switchers while allowing ordered drops in the content area.

- Keep mounted React panes connected through snapshot restores that temporarily omit them, and bound restore ownership checks.

- Preserve how legacy stacks distribute remaining height beside explicitly sized panes.

- Migrate saved binarySplit and recursiveSplit layouts to supported strip layouts.

- Keep a lone visible pane filling a migrated strict split when its sibling is hidden.

- Reject mismatched parent and child links before converting legacy split layouts.

- Reject missing root and child records in current snapshots.
- Refresh cached drop projections after relevant strategy, scroll, or headless layout state changes.

- Keep desktop icons out of window stacking when a discarded pagination trial shaded them.

- Select flowed tabs using the pointer coordinates their layout wrapper draws.

- Preserve spatial focus cycling around stale branches and project stale positions in the host that initiated navigation.

- Exclude explicitly unplaced panes from focus reorder announcements when only their size changed.

- Honor measured focus boundaries under mounted roots that already render children.

- Keep headless layout subscriptions settled when a draw reuses its child filter or drag callbacks.

- Compare focus positions against the previous renderer frame when container settings change.

- Keep focus position announcements within the host scope and recover from a failed scope query.

- Announce a pane as closed when it is hidden and removed in the same transaction.

- Keep saved collapse acceptance queries independent of later drags and their measurements.

- Refresh collapse admission when scrolling changes a tear’s point in the destination.

- Notify controlled order owners only for the admitted result of a drop whose transaction commits.

- Include visible children created by a landing hook in drop admission when they pass the receiving filter.

- Clear a floated pane’s fixed cell when an insert docks it into its existing slot.

- Recompute the tear body when a stack switches between strategies that share a layout method.

- Keep drop previews and edge-scroll overshoot tied to the drop registrations that supplied them.

- Preserve the released drag state until its enclosing transaction settles.

- Dispose drag state subscriptions independently when they share a callback.

- Hit-test drop targets with `display: contents` over their rendered children.

- Keep a torn pane’s measurements, frame, and drawn body in the same source view.

- Keep visible drop registrations available when an ancestor hides a newer mirror.

- Ask hovered strategies and route drops through the pre-drop rules of each distinct receiving container.

- Recheck the pointer, site, and locks when release geometry or measurement callbacks change the tree.

- Expose an incumbent’s natural size to the policy of an ancestor that receives the replacement wrapper.

- Count the children and their visibility as they stood after release planning and before landing hooks ran.

- Reuse steady hover trials when a strategy lookup returns equivalent copies.

- Use the drag window’s animation clock for hover and auto-scroll.

- Notify shadow observers once per attachment when subscribing replaces a live drag.

- Keep nested drop hit-testing, clipping, and auto-scroll attached to the pane’s own rendering when its parent also has a portal view.

- A headless drop registration that replaces bounds supplies its own scroll, depth, and drawn tear geometry. Same-view DOM policy registrations preserve drawn tear sizes.

- Use the visible corner pane to probe frozen gutters when a scrolled heading ends at the same edge.

- Keep collapsed frozen panes from claiming grid drop probes.

- Hide the insertion marker when the destination’s landing hook hides the arriving pane.

- Preview the order produced by landing hooks when docking into the pane’s own stack.

- Keep flow insertion seams on the measured axis when some panes are collapsed.

- Choose a stack’s fallback tab from the original slot when dissolving its active split group.

- Preserve panes moved into a dissolving split group by departure hooks.

- Preserve pins set by departure hooks when splitting or stacking panes into a wrapper.

- Roll back a split when a hook moves or replaces its original pane or wrapper.

- Use registered row and grid layouts for strict admission, and check split pane floors in the settled built-in row.

- Judge strict splits in the view that draws the target and require its registry to support newly wrapped containers.

- Report a space error when a strict two-axis split leaves a column without a slot.

- Use the supplied measurements when allocating columns in a strict two-axis split.

- Keep an imperatively cleared nested setting when an unrelated layout declaration changes.

- Keep lookups keyed by declared inner option bags working after reconciliation.

- Detect changes to shared option references when applying strategy configuration.

- Clear shared options consistently when moving a declaration between flat and nested forms.

- Preserve live raise and drop settings when flattening nested layout options.

- Preserve turned pane slot widths and heights beside fixed or proportional siblings.

- Keep split slot proportions under Warp passes that resize the drawn slot.

- Solve independent workspace size constraints separately when rows share a fixed-size pane.

- Reject strict splits when their renderer reports overflow beyond the leading edge of a slot.

- Keep the proportions of an undrawn split slot when a nested pane supplies its minimum size.

- Preserve turned pane footprints when splitting off-page or previewing a first headless layout.

- Require layout-space pointers in headless layout and container hosts.

- Preserve nested strategy limits from an attached host’s registry in headless previews.

- Use the participating host’s measured layout and active drag when projecting focus succession.

- Keep capacity-excluded collapsed panes outside the drop area and query held panes together during headless hit-testing.

- Allow navigation through flow and opaque layout branches when their old placement measurements are stale.

- Use the projected fallback tab when choosing focus in an unmeasured custom stack.

- Keep drag-open panes out of focus navigation when their slots have no usable area.

- Refresh headless visibility when the supplied registry changes nested size limits.

- Use each drawing host’s strategy when projecting inherited resize locks for visibility.

- Preserve option references shared with descendants of Map keys and Set members in previews.

- Preserve null-prototype option dictionaries in split previews.

- Document how desktop window ranks control stacking and raising.

- Recheck the destination focus scope when applying a pending keyboard move.

- Keep focus geometry scoped to its renderer and reuse alternate measurements when another view withdraws.

- Refresh coordinates and focus eligibility after positioning and query containers resize or panes move between slots.

- Keep fixed and absolute pane coordinates aligned with their CSS containing block and scroll ancestry.

- Refresh pane geometry and tab stops after stylesheet edits, sibling DOM changes, and CSS transition and animation events.

- Keep focus eligible in the topmost modal when its controls lose focus.

- Keep focus inside a nested provider in a closed shadow root without selecting its enclosing pane.

- Refresh directional navigation when surviving siblings trade places.

- Reconsider excluded panes when a nested pane’s size limits change.

- Recover focus and pane geometry when a boxless layout with shadow content is attached in a new shadow tree.

- Restore keyboard focus after a flow pane is reordered in place.

- Keep a portaled container from borrowing the placement offset of an unrelated view.

- Keep pane focus, caret ownership, and drag handling working after a layout moves between same-origin documents.

- Keep arrow, Home, and End keys in editors that use their own data-node attributes.

- Keep multi-line pane wrappers reachable when a later fragment has a visible box.

- Settle tabs, rescued groups and focus after cascade departure hooks finish. The focus successor event follows the departing pane’s unregister event.

- Preserve captured departure geometry on direct lifecycle destruction and clear focus memory before hooks can disconnect its ancestors.

- Keep rehome and focus checks scoped to the registrations that started the removal.

- Apply landings triggered by a strategy hook after the hook writes its state.

- Scope departure geometry to the strategy installation that captured it.

- Keep replacement strategy state intact when an earlier seam drag is canceled.

- Roll back pending floats when their destination changes to flow rendering.

- Roll back rehome when a landing hook moves the destination into the branch being removed.

- Honor a stack’s show-dropped policy when the arriving pane’s source group also unsplits.

- Preserve a surviving tab explicitly selected by a departure hook.

- Preserve groups whose departure hooks return all the panes being moved out.

- Run landing hooks once for the current visit and skip float placement for destroyed arrivals.

- Treat empty batch moves as a no-op even if the destination has closed.

- Keep the free edge of a warped desktop corner at the pointer when the other edge reaches a resize limit.

- Report unavailable strip seam travel when a resize-locked placement controller would refuse a required hold.

- Preserve drawn spacing and stable track order when warping frozen panes.

- Project each warped grid divider band through its bordering cells and keep empty bands whole.

- Invert warped divider slices at their shared anchor and tall custom grips at their drawn depth.

- Let rectangle channels name the owning pane for withheld children, including overlapping tab bands.

- Keep desktop drags under the pointer when swell infers the grab from a fixed layout pointer.

- Scale warped tab bands with their body even when the header fills the container.

- Keep warped reveal handles attached to the sticky pane that carries them.

- Keep dormant zoom from activating when a hidden strip pane or tab is replaced.

- Clarify how custom warp passes project rectangle channels.

- Track the tabs a stack actually displays across page turns, arrivals, zoom, and visibility changes. Start a fresh history when recent fallback is re-enabled.

- Preserve pane extents inside configured split wrappers and let locked windows stay floating in new stacks.

- Roll back a wrap if a departure hook destroys a participant or relocates the wrapper.

- Raise panes against the siblings drawn in each view that admits them.

- Honor the configured active tab when creating a stack through a layout wrapper.

- Select arriving tabs through the stack view that displays them.

- Cancel deferred tab selection when a pane leaves the stack it entered.

- Preserve the outgoing container record when recording strategy-change events.

- Report only stored resize changes, including late controlled sizes and sizes restored by a keyboard hide.

- Keep the drawn corner of an aligned flex or grid item in place when zooming out.

- Rehome panes mounted in the same commit as their explicit Zone is removed.

- Respect SVG viewport clipping when drawing and targeting workspace seam handles.

- Allow strategy factories to invalidate held presses when their captured behavior changes.

- Count keyboard overshoot against live seam bounds during throttled store updates.

- Keep publishing focus geometry for visible portals outside a concealed workspace root.

- Announce unbounded separator sizes in pixels with a finite accessibility range.

- Preserve sticky travel, floats, and clearing when zooming out a block container.

- Announce a controlled window move when its owner accepts the position after key release.

- Preserve the order of authored logical and physical margins and dimensions across zoom.

- Refresh computed layout styles when descendant attributes or user-driven form state change.

- Honor desktop raise-on-interaction when moving or resizing a window by keyboard.

- Measure zoom and overflow styles without delayed zero-duration transitions masking their values.

- Recalculate a zoomed container’s footprint when a sibling changes its margins or positioning.

- Hide workspace seam controls whose roots are hidden by CSS visibility.

- Allow a fixed-width pane to hide when its strategy explicitly permits overshoot.

- Clear the armed indicator when the active seam loses its overshoot action.

- Reject workspace roots attached to a workspace from a different store.

- Reconcile pane order when a custom element attaches its shadow slots after mount.

- Reconcile pane order when a portal moves into a host’s open shadow root.

- Report a released resize key even while another resize key remains held.

- Keep a native dialog open when Escape cancels a resize or reveal drag.

- Honor keyboard shortcuts claimed by the host before a resize or reveal.

- Remove a temporary reveal tab stop when the caret leaves it.

- Wait for a revealed pane to have measurable width and height before handing it focus.

- Release a keyboard reveal handoff if its show transaction rolls back.

- Honor caret moves made by show listeners during a keyboard reveal.

- Hold nested resize locks when tilt, swell, or a custom warp can change a pane’s cross-axis size.

- Reuse drop trials when a nested host’s drag cannot affect its child projection.

- Resolve nested resize locks against live row options and wrapper-projected pane shapes.

- Let controlled placement owners acknowledge delayed changes to gesture proposals, and preserve unrelated application edits when a gesture is canceled.

- Update desktop resize handles from live move and resize permissions while publication is held.

- Require custom strategy hooks to handle the full range of inputs their types declare, including optional context and uninitialized state.

- Use the last headless parent registry when resolving child limits through the public adapters.

- Report an event-loop error for branching listener feedback after 100,000 responding deliveries in one operation, before its delivery queue can grow without bound.

- Compare cross-realm snapshot data and handle detached buffers and out-of-bounds views in history.

- Refuse cross-store machine registration until the previous store delivers owed transitions.

- Keep detached machine transitions from replaying through a later node registration.

- Report an event-loop error when gesture subscribers repeatedly restart and cancel a gesture.

- Record undo when an Error field becomes enumerable or stops being enumerable.

- Record undo when a retained object changes its role as a history snapshot lookup key.

- Document that hosted departure hooks run only for persisted strategy state outside flow mode.

- Document the strategy inputs for hosted split previews and direct layout calls.

- Clarify which panes custom resize affordances should list in affects.

- Explain how strip seams persist proportional sizes in placement shares.

- Keep the release target fixed once a gesture commit can no longer be interrupted.

- Prevent native drag and text selection in the press’s shadow roots throughout a pointer session, including across refused capture transfers.

- Recognize mouse chord releases for drags started without pointer metadata.

- Stop waiting for a missed release when a new primary press of the same pointer type arrives.

- Honor explicitly identified mouse releases even immediately after a pen release.

- Use the original peer hints and placements when announcing reordered panes and return moves.

- Keep announcement geometry current across transient hides and refresh it when an enclosing branch becomes visible.

- Compare move and reorder positions against the renderers of the outgoing strategy installation.

- Select tabs using the filters, pager and configuration path of the view that draws them.

- Announce a settled move once when an announcement callback moves another waiting pane.

- Keep announcements silent when a transaction hides and then restores the focused pane.

- Keep forward and reverse focus cycling stable across roots, manual raises and flow reorders while geometry updates.

- Select the right page in flowed pagers whose layout depends on the pointer below a top bar.

- Reclaim retired headless measurement entries for panes that move between containers.

- Preserve headless content measurements when host measurement changes roll back.

- Keep stack subscriptions on the host selected by the current render mode.

- Keep directional navigation on a measured view when another host with the same registry has yet to draw.

- Give strategy navigation the options, state and resize locks of the host that drew the source pane.

- Announce moves into replacement containers that reuse an ID.

- Keep move announcements silent when focus leaves the host scope.

- Respect explicit placement exclusions when starting arrow navigation.

- Resolve insertion at either end of an obliquely turned strip in the strip’s own coordinates.

- Keep nested targets aligned when a drop preview resizes a rotated pane.

- Apply touch handling on the first press of a reorder grip in a shadow root attached after mount.

- Infer flow drop axes from the in-flow pane boxes, including inline content inside boxless wrappers.

- Show only the current inner page’s tabs in stacks wrapped by nested pagers.

- Refresh external stack tabs when a headless layout redraw changes its inputs.

- Allow a stack tab model to select a tab admitted by another view of the same stack.

- Use available drop registrations for keyboard move policies when the destination has a visible target.

- Give inline reorder grips a touch box even when an authored stylesheet marks inline display important.

- Start a reorder from a grip inside its pane’s open modal while continuing to block presses behind it.

- Reject presses from a stale reorder wrapper or drag handle while a replacement pane waits to publish.

- Exclude panes whose enclosing layer skips painting when resolving stack and split drops.

- Allow an independent pointer to begin a native drag while a mouse or pen reorder press is pending.

- Allow drags from visible parts of clipped, off-center and slotted handles when no new modal blocks the press.

- Restore the authored display of a reorder grip after its pressed state ends.

- Keep insertion on the frozen track when dragging a sticky pane over its original slot.

- Use the published arrangement and resting sticky insets when resolving drops against resting panes.

- Keep fallback drag overlays aligned when CSS zoom scales their fixed coordinates.

- Release closed or removed top-layer elements from the drag overlay’s layer history.

- Pick the next row’s seam in grid gutters beside a pane spanning both rows.

- Return ordinary insertion from ContainerHost.cellAt when the placed strategy has no cell probe.

- Resolve percentage flow gaps against the container content box when choosing insertion seams.

- Preserve the insertion order in the side padding of a single-track flow grid.

- Keep seam selection linear beside long, unwrapped flex rows.

- Keep the insertion seam before a zero-height grid row when hovering in its preceding gutter.

- Reuse unchanged strategy results when drag visibility checks consult a collapse policy.

- Apply child filters to the mounted slot a drop wrapper or promoted pane occupies.

- Read horizontal and vertical inline drop seams correctly when adjacent panes overlap.

- Keep frozen grid gutters active at fractional zoom.

- Keep frozen corner drops in the corner’s own track when it overlaps another heading.

- Keep portal hit testing, clipping and auto-scroll in the same coordinate space.

- Keep portal drop geometry from inheriting displacement from another rendering.

- Release floating placement and state when structural drops dock panes from headless containers.

- Refuse hand-set previews whose landing hooks remove or replace the dragged pane.

- Clear drop highlights correctly when element attribute callbacks update a registration.

- Keep tear sizing in the initiating view when layered target refs move.

- Prefer the stack view containing the pressed grip over nearby mirrors when sizing a tear.

- Keep drops inside a browser top layer from auto-scrolling the background.

- Discard tear and wrapper plans when a host callback changes their destination or incumbent.

- Refuse drops when the view hit at release closes during resolution or admission.

- Stop refreshing a drop preview when its offering registration is removed or replaced.

- Release cached collapse answers between probes of an ended drag.

- Refuse saved collapse probes after the source pane is replaced.

- Check the actual writes of store-backed order owners installed during release.

- Use the active view’s containment test for layered drop targets.

- Keep centered pointers from scrolling narrow drop viewports.

- Keep portaled drop targets under the pointer when a preview moves their logical slots.

- Document how to refresh a resting drag after a store-backed order callback’s external inputs change.

- Use the stack view nearest the pressed tab strip and preserve its drawn tear size when registrations are layered.

- Refresh resting drag previews when a tracked landing input changes the outcome.

- Keep the original drop target’s acceptance rules through landing hooks, layer changes and destination replacement.

- Avoid sizing a torn tab from an unrelated floating pane.

- Honor cancellation during the final store-backed write of a mixed controlled drop.

- Use local viewport dimensions for tears into transformed SVG viewports and graphics.

- Allow a split wrapper to preserve a resize-locked float’s sizing.

- Refuse store-backed keyboard moves that would leave focus in a withheld tab.

- Keep the source pane’s natural measurement during cross-container drop admission.

- Refuse hover on a replacement pane registered under the dragged ID.

- Refuse cross-parent drops when the store-backed order owner declines the transfer.

- Refuse a tear when geometry readers close its destination during planning.

- Exclude panes hidden during promotion from drop policy items and counts.

- Check drag source visibility in linear time for deeply nested panes.

- Release the initiating view when a source measurement lookup fails.

- Avoid replaying a drag shadow attachment twice to observers added during notification.

- Keep modal drop targets reachable outside their linked scroller.
- Keep the scroll origin steady when generated overflow margins change, and preserve authored margins even when their sizes match.

- Keep both stored workspace seam extents when a skewed or turned root is resized.

- Keep logical insets, commented shorthands, and box-relative font lengths intact in fitted layouts, and ignore cleared edge declarations.

- Update stylesheet-driven layout values when hover, focus or active state changes.

- Preserve class transforms when panning or zooming a Container or Zone.

- Ignore click-to-raise after the clicked pane is hidden or replaced.

- Keep overflow compensation in sync with manual page scrolling.

- Keep a click affordance armed when an unrelated pointer is canceled.

- Keep content measurements bound to the displayed pane until its replacement publishes.

- Defer workspace zoom while the workspace uses display: contents.

- Refuse workspace seam actions drawn against a root whose replacement has yet to publish.

- Raise shaded windows in the nested desktop that draws them.

- Open the flowed page containing a programmatically selected tab.

- Keep keyboard cycling spatial after a raise while the host redraws.

- Validate arrow navigation overrides in the view that supplied the strategy.

- Compare round-trip moves with the peer placements and layout at departure.

- Count newly shown panes in reorder positions before the next draw.

- Exclude panes outside the host’s focus scope from move and reorder positions.
- Resolve nested SVG viewport dimensions from CSS in the enclosing viewport’s user units.

- Project focus bounds using destination-sized CSS transforms and motion paths.

- Use the browser’s motion-path direction for pointer mapping and preserve explicit rotation on unread paths.

- Keep shared workspace ceiling sizes proportional and respect saved-zero and resize-lock priorities.

- Repeat the current drag decision when the trace collector changes.

- Skip impossible stacked-column branches when fitting workspace ceiling sizes.

- Allow pushing a fixed-size pane past its floor to hide it when its neighbor has room.

- Report every flexible pane served by a shared workspace sidebar in its resize affordances.

- Use current headless geometry and active drag when resolving and applying keyboard moves.

- Keep keyboard moves inert when a pinned slot would leave the drawn pane order unchanged.

- Keep a workspace resize from overwriting saved sizes across a fixed CSS sidebar.

- Reconcile cyclic inner options without overflowing the stack.

- Make stacked workspace separators follow the pointer and report their full resize range.

- Preserve live inner strategy options and apply new wrapper options when declarations change shape.

- Preserve class instances when updating or reconciling strategy configuration.
- Count synchronous machine feedback as one response chain across standalone and store-owned machines.

- Keep machine notifications in acceptance order when ownership changes before store delivery.

- Deliver store transitions only through the current node attachment when a machine is reused.

- Use headless child admission when deciding whether a container collapses in an explicit headless layout.

- Respect a desktop’s projected icon size when finding visible resize locks inside a strip.

- Make drawn strip seams honor the current geometry of resize-locked subtrees before publication.

- Use the projected children and page state when deciding which nested strip locks hold a seam.

- Prevent native drag and text selection from interrupting active pointer sessions such as custom seams.

- Bound gesture offer feedback through subscribers and arm callbacks.

- Allow gestures to commit their unchanged arm when a comparator only matches identified targets.

- Refuse in-flight gesture offers when a callback commits an arm and starts settlement.

- Report when the browser declines a pointer capture request.

- Cancel pointer sessions when the document becomes hidden.

- Cancel stale type-only pointer sessions on a new primary press of that type.

- Keep foreign mouse and pen chord releases from ending a pointer session.

- Keep buffer resize limits, built-in properties, property visibility, accessors, and retained lookup identities in history comparisons.
- Discard hand-set drop previews when the destination is no longer placed or a redirect settles in a hidden or locked container.

- Preserve floating placement when a hand-set split draws its wrapper with a custom non-stack strategy.

- Treat empty tracks between sticky grid headers as scrolling content.

- Resolve flow drop seams along the block axis when offset children do not share an inline line.
- Flow drop seams skip absolutely positioned panes.
- A flow pane is one box to a drop: a `display: contents` pane has the box around its content, a wrapped inline pane the box around its lines, and a pane with `visibility: hidden` takes no drop, whatever it shows inside.

- Include panes with an empty string ID in flow drop geometry.

- Use the replacement drop target’s coordinates and scale for torn panes.

- Include unpublished children in the full order reported for pinned drop previews.

- Keep mutations to a controlled order proposal from leaking from a drop trial into release.
- Keep reorder grips aligned with hovered and upgraded content, and preserve touch styling shared by nested grips.

- Preserve structural selectors in shadow-root reorder grips where constructable stylesheets are supported.

- Keep fallback drag ghosts above preexisting popovers under the cursor and order newly opened layers correctly.

- Refresh reorder grips when moves are locked or unlocked, including before throttled store publication.

- Start drags from visible text nested inside boxless grip wrappers.

- Allow dragging inside viewport-filling closed shadow roots when no modal blocks the grip.

- Apply custom drop target policies to keyboard moves and preserve view priority when enablement is unchanged.

- Keep the active tab in external stack strips when a strategy uses explicit null state.
- Reuse drop trials across unchanged views and refresh them when layout measurements or nested strategies change.

- Discard a removed pane’s headless content measurements before another pane reuses its ID.

- Compare announced positions with the outgoing strategy installation after switching layouts.

- Keep throttled headless draws from restoring a reinstalled strategy’s previous layout state.

- Select dropped tabs using the measured view when another view is still attaching.

- Reuse wrapped drop previews when admission still agrees with the projected placement.

- Use current layout visibility for move announcements and honor explicit collapse when only geometry can answer.

- Refresh pending publication deadlines when container layout inputs change.

- Place torn tabs using the destination coordinates rechecked at release.

- Release cached drag admission answers when their containers are removed.

- Speed up hover admission in compact grids with fixed columns.

- Show store-backed owner writes in mixed drop previews and tell host owners where the pane settles.

- Respect modal backdrops in closed shadow roots registered with the drag controller.

- Keep hover markers, previews, and releases on the sampled modal drop layer.

- Keep drop hit bounds aligned with one-axis overflow clips in rotated views.

- Keep controlled hover work independent of unrelated order registrations.

- Check drop child limits without measuring descendants.

- Refresh stationary drop previews when a controlled owner changes pane hints or other layout inputs.

- Refuse an arrival during hover if its landing hook removes or replaces the dragged pane.

- Keep the active stack tab during a host-controlled insert preview.

- Refresh redirected drop admission when the resolved layout strategy changes.

- Trace unusable acceptPolicy answers before deferring to the layout strategy.
- Keep anchored and resize-locked floating panes at their displayed geometry when a tile leaves.

- Keep warped resize trials on the same page and hidden slots as the actual drag.

- Preserve size and share changes made by earlier placement owners during a seam hide.

- Keep the longest exposed stretch when clipping a frozen seam without a viewport.

- Restore root seam sizes on cancel when the affordance names its root through childId.

- Restore a pane’s fixed size when docking after a float hook cleared it.

- Preserve caller-owned sizeRecord metadata when floating and docking a pane.

- Keep zoomed inline containers on the same line as their neighbors.

- Preserve authored size transitions while a zoomed container is out of flow.

- Make a rekeyed preset’s new store record available to descendant layout effects.

- Keep newly mounted explicit children with a rekeyed Zone when its previous instance rehomes children.

- Route provisional reveal focus to the owning workspace, including workspaces inside another store’s focus binding.

- End a pending keyboard focus handoff when its reveal handle unmounts during show.

- Hand off keyboard focus when a revealed pane becomes eligible through layout, CSS state or a newly attached shadow root.

- Keep workspace seams usable through ordinary inline wrappers with overflow styles.

- Honor the CSS nonnegative range for calculated workspace clip radii and sizes.

- Refresh fitted and zoomed boxes when adding or removing a sibling style attribute changes selector matching.

- Give the Joint Filing spell an outcome for the chosen pile.

- Refresh external stack tabs as drag-dependent collapse changes the host’s row.

- Respect browser paint order where placed panes overlap at their base positions.

- Preserve inline-flow insertion when a Zone has a single inline pane left.

- Keep text-only touch grips usable beside icons that are hidden with CSS.

- Refresh touch handling when a nested shadow stylesheet changes a drag grip’s layout.

- Keep frame transforms and fallback drag ghosts aligned inside the browser top layer.

- Keep pending mouse and pen drags when touch-hold settings change.

- Allow mouse dragging from visible text in a boxless drag handle.

- Block pending drag presses covered by a native modal in the grip’s closed slot tree.

- Keep external tab strips in sync with drag-dependent collapse policies.

- Keep the drag ghost above popovers and attached to its drag document as bodies and shadow targets change.

- Keep text selection and editing gestures inside explicit drag handles.

- Recheck pending drags against the pressed element’s current rendered grip.

- Respect the pressed element’s editability in slotted content and design-mode documents.

- Use the supplied root strategy for hand-preview drops and keep descendant strategies independent.

- Support cyclic strategy options and preserve references to Map keys and Set members.

- Preserve grid resize declarations independently of the live desktop resize setting.

- Keep inherited options on desktop and pager configurations supplied as instances.

- Keep collapsed and margin-bearing sidebars in the correct workspace track.

- Keep shared sidebar widths stable when workspace root IDs change.

- Restore seam sizes on cancel even when a resize listener dispatches another sample.

- Return an empty strategy layout for headless flow containers, including during previews.

- Respect pins and membership changes made by a custom sibling sort.

- Speed up large multi-pane moves that respect pinned slots.

- Clarify when splitting clears fixed pane sizes and how gutter drags save sizes.

- Skip pin declarations when a destroyed container can no longer change child order.
- Reduce keyboard reorder work in long strips with pinned panes.

- Release unanswered resize handoff listeners when their gesture or placement control ends.

- Preserve implicit floating slots in projected unsplits when a survivor would draw elsewhere.

- Give collapse policies the settled strategy state, stack history, and membership of projected departures.

- Preserve replacement containers’ configuration when canceling an earlier resize.

- Preserve owner edits made during resize cancellation and ignore locks on panes with nothing to restore.

- Restore drag-owned sizes on cancel when placement control changes during the resize.

- Refuse keyboard grid reorders that would leave the pane in the same position.

- Seed custom strategy state before admission and navigation, and require unseeded hooks to accept undefined state.

- Clip tracked box pointers to the viewport and to hidden, shaped, and overflowing ancestor boxes.

- Refuse keyboard moves that would leave the focused pane outside the drawn layout.

- Refuse keyboard transfers into hidden destinations and saved moves blocked by a new lock.

- Defer keyboard moves until ancestor moves and reorders are published.
- Remove or restore over deeply nested trees in time proportional to their size.

- Use nested viewport sizes when headless strip layouts compute seam bounds.

- Keep outer strip seams movable when a nested locked pane is collapsed to zero or its unturned zoom ignores aspect.

- Refresh outer strip seam bounds when any nested host changes which locked panes it shows.

- Keep desktop window resize handles when only the icon strip inherits a nested resize lock.

- Update strip seam bounds as soon as a pane is resize-locked or unlocked.

- Record history changes to member errors and custom Error properties.

- Keep Arrow and Shift+Arrow navigation inside the active modal when a strategy selects an outside pane.

- Apply an inner desktop’s raise setting to minimized windows it draws.

- Only treat a pane as a tab when a host drawing a stack admits it.

- Keep reorder announcements quiet when arrivals or replacement panes account for the position change.

- Use the capacity held when a pane moved away when announcing its return.

- Keep moves into an unresolved branch silent when the host explicitly left that branch out.

- Exclude newly admitted panes with undersized boxes from reorder announcements.

- Preserve explicit exclusions in position announcements when another pane’s visibility is unknown.

- Keep focus cycling stable when raising panes changes their order before a redraw.

- Let arrow navigation target a measured container while its descendants await a redraw.

- Honor newly opened panes when a strategy or navigation policy selects them before the next draw.
- Resize rotated workspace roots by the CSS dimension that drives the seam.

- Preserve stylesheet rotation and scaling pivots when applying a container view.

- Use marked overlay panes for keyboard navigation and split previews.

- Update workspace seam limits when a child’s measured content size changes.

- Follow scroll refs mounted or replaced by a sibling without rendering the container.

- Keep workspace seams aligned with sticky roots as the page scrolls.

- Release a workspace root’s slot when its node is unregistered.

- Resolve fitted frame lengths in em against their container’s font size.

- Let stylesheet margins override generated overflow margins without interrupting unrelated transitions.

- Resolve CSS variables in the container’s own scope before fitting or composing its view.

- Keep workspace resize transitions suppressed until every root written by the drag publishes.

- Keep a custom resize drag bound to the seam participants it started with.

- Give segmented dividers a tab stop on an exposed segment when possible.

- Hide a fitted container’s frame when a stylesheet hides its box.

- Acknowledge workspace resize dispatches after the enclosing transaction commits.

- Compose container views with mixed-case CSS transform keywords.

- Track Enter and Space independently when both keys are held on a control.

- Ignore held activation keys when focus moves to a reveal button.

- Land a tab on the shown page when stacking it onto a tab in the same paged container.

- Roll back a split or new stack when a layout hook moves or replaces a pane before the wrap completes.

- Refresh drag admission when a circular dependency leads to a stale input.

- Bound subscriber feedback across publication microtasks and yield to a clock timer for writes from the final sweep.

- Enforce locks in event listeners and publication subscribers across stores while a lock suspension is open.

- Reannounce still-pending throttle episodes whose pending event was discarded at the feedback cutoff.

- Deliver a final subscriber notification when publication feedback reaches its limit. A flush requested during that sweep leaves writes scheduled.

- Preserve transaction errors when a due publication also fails during rollback.
- SVG viewport edge detection and clipping use the viewport border while content conversions retain viewBox alignment.

- Native modal, popover, and fullscreen targets escape overflow and shape clips from ancestors outside their top layer.

- Element frame conversions account for page scrolling once when measuring the document scroller.

- A pointer session cancels when the document reports that a reparented grip lost pointer capture.

- Pointer sessions detect lost buttons with a pointer type alone and handle mouse chord releases with a pointer ID alone.

- Pointer session callbacks for terminal events run after listener teardown, including when a callback forwards pointer events synchronously.

- Interruptible commits cannot admit a disarmed or replaced target. Equivalent refreshed offers still qualify.

- Gesture release honors permission changes made by undo labels or commit diagnostics.

- Standalone machines throw `event-loop` for looping entry hooks. A nested hook runs after the hook that sent its event returns.

- Long-lived machines release their last delivery snapshot when its subscribers unsubscribe.

- Gestures and undo keep their position when a standalone machine loops before a store write.
- Warped grid dividers track the pointer as gaps, alignment, and perspective change during resize.

- Warped grid drops account for swell in empty cells and skip unrelated tracks when the projection shares an axis.

- Warped strip reveal handles follow the pane beside the hidden slot.

- Warp traces collisions between declared rectangle coordinates and channels emitted by its passes.

- Dragging a floating pane out of a fill zone preserves the grab point through nested warps.

- Warped grid divider bands follow their own pane edges and stay aligned with frozen headings.

- Swell keeps the same grid divider segment IDs as a pointer arrives or leaves.

- Warped seams defer measuring resize limits until a consumer reads the bounds.

- Warped navigation, commands, lifecycle hooks, and visibility queries use the same pointer frame as layout.

- Warped cell drops and previews use the same hidden slots as the drawn layout.

- Warp preserves floating strategy methods defined on a class prototype.

- Tilt preserves perspective depth for overlapping ordinary panes beside sticky headings.

- A floating pane keeps its grab point when dragging through combined swell and tilt.

- Warp maps raw drag points into strategy coordinates even when the drag has no adjusted point.

- Viewport-only warp passes preserve scroll overflow even when no pane moves.

- The Figma canvas preset supports pointer-anchored wheel zoom and keyboard-operable zoom controls.

- Desktop preset minimize glyphs align with the clickable controls when resize handles are enabled.

- Initial preset focus respects live layout changes during registration and keeps viewport limits in effect during a focus raise.

- Declared preset focus checks respect the full strategy registry supplied by the React provider.

- Flattened Blender splits preserve measured editor sizes and surrounding seams after merges.

- Blender splits settle when editors move to another container.

- Promoted Blender splits preserve their own zoom until it is cleared.

- Declared preset focus checks use the starting state of zones with arrange locks.

- Desktop preset tabs expose their full titles on hover when their labels are clipped.

- The twm preset description explains which windows appear in its icon manager.

- Google Keep preset cards allow touch scrolling and reorder after a press and hold.

- The Settings list preset omits disclosure chevrons on static rows.

- Switching pack presets drops conflicting destination options and cell-drop policies unsupported by the destination.
- Imported i3 panes carry their effective split fraction when moved to another split on the same axis.

- Dockview imports keep hidden groups and their tabs out of the visible split.

- Dockview imports preserve zero-sized panes and give omitted sizes only the remaining saved extent.

- Golden Layout imports restore tab-header placement and visibility, divider widths, and a maximised stack with its original split sizes available on restore.
- Golden Layout imports reject open popouts, responsive arrangements, and conflicting maximisation. See [Golden Layout saves with popouts or responsive layouts](README.md#golden-layout-saves-with-popouts-or-responsive-layouts).

- Custom headless tree strategies follow the shared registry state contract. See [Headless tree strategies](README.md#headless-tree-strategies).

- The i3 development workspace starts with focus on nvim and follows model focus when the active window changes.

- Emacs frames accept a saved main placement whose share was cleared to null.

- Imported i3 tabbed and stacked groups return to the most recently selected surviving window when the active window closes.

- Unnamed i3 windows use saved class, title, or instance matchers for labels and preserve escaped punctuation.

- The i3 importer documents that zero percentages are treated as unset.

- The Golden Layout legacy example identifies its v2 root wrapper and its v1 numeric shares.

- Golden Layout gives flex panes a 50-point budget when percentages reach or exceed 100, regardless of sibling order and whether sizes use legacy numeric keys.

- Golden Layout tab selection is typed on stacks. See [Golden Layout tab selection](README.md#golden-layout-tab-selection).

- Strategies can return a placement patch from `renameChild` so ID-bound float placements survive stacking, splitting, and unsplitting before the first layout.

- A successful hosted departure handles float state cleanup once, with float release still available for in-place docks and unhandled departures.

- Float transfers position panes using the placement that survives departure, including the pane’s original fixed size.

- Wrapping a floating pane under a pointer-driven warp preserves its drawn position.

- Tears and drag acceptance retain a pane’s measured size when the pane leaves a source container that stays mounted.

- Docking back into the same paged stack keeps the tab on its assigned page.

- Docking in place only selects a pane when it joins the tab layer, and moving authored desktop icons preserves their coordinates.

- Configuration diagnostics catch misspelled inherited getters and ignore built-in object properties unless the config supplies a value.

- Zooming from a shade preserves the original content height for drag restore, and unzooming uses the current intrinsic width.

- Zoomed strips and stacks, and padded stack bodies, stay inside the viewport when padding consumes the available space.

- Replacing a collapsed pane on an inactive page leaves its dormant zoom on the collapsed pane.

- The warp and stack documentation identifies where hosts get projected band and tab rectangles.

- Unclamped desktop windows can shrink past the viewport boundary while keeping their opposite edge anchored.

- Inner icon strategies receive the original node kind when a desktop window is minimized to an icon.

- Arrow navigation from a fallback shade uses the desktop window geometry.

- Desktops refuse incoming icons if they have no icon layer and allow resident fallback shades to reorder when that layer is full.

- Desktop previews keep resident fallback shades reorderable and preserve the resident order when the icon layer rejects an incoming minimized window.

- Desktop, page, floating, and grid arrival previews honor the supplied prospective child order.

- An axis-constrained title drag keeps the saved coordinate on the inactive axis when it restores the window size.

- The headless desktop drag guide shows how to retain the horizontal grip through unzoom.

- Controlled windows receive resize proposals that also hold their own wrapped position.

- Restoring a desktop shade recovers the saved coordinates or cascade slot, and Zoom remembers the original size through a shade hold.
- Replacing a pane under the same ID preserves its first measurement, even within the measurement deadband.

- Synchronous layout reads reflect collapse policies that depend on unrelated nodes.

- Publication listeners can immediately read a host’s newly published container layout.

- Canceling a seam still restores its writes when a pane held at the same size becomes resize-locked.

- Affordance dispatch callbacks wait for an enclosing transaction to commit and are suppressed on rollback.

- A refused resize rolls back config and state writes made by the affordance hook.

- Affordance permission callbacks can update pane limits before the same dispatch applies its resize.

- Drop previews refresh when a landing pointer or departure geometry changes.

- Assigned pagers exclude residents visible only to hosts without the pager strategy.

- Assigned pagers place arrivals on the shown page even with arrangement locked.

- Departure and command hooks cannot overwrite a replacement strategy’s state.

- Strict split cap checks use the caller’s content measurements for nested panes.

- Strict wraps and splitInto roll back when a strategy hook moves or removes a pane from its intended container.

- Strict wraps and flattens at the renderer’s viewport use mounted content measurements when the caller supplies none.

- Strict two-axis splits check each column with its own capacity and layout options.

- Strict splits honor the resolved renderer’s placements, including held panes and custom rows that interpret zoom or size panes differently. A mounted container without the new strategy refuses the split.

- A dragged sticky heading keeps its frozen drop slot over the scrolling panes beneath it.

- Docking previews recheck admission when locks are suspended or restored.

- Stack drops dock floating panes when the wrapped stack enables tearing in its inner options.

- Controlled source callbacks receive the destination order and cell written by a store-owned destination.

- Torn tabs land at the pointer’s local position when a preview moves the receiving container.

- Replacing a drop target’s bounds also replaces its inherited frame and clips.

- Auto-scroll follows the scrolling box when its drop target stays fixed or disappears from the resting layout.

- Displaced drop targets that supply clips without a frame remain hittable within their bounds.

- Hit testing follows the parent still drawing a drop target during a throttled move.
- Strip seams protect locked panes that could become visible when a resize changes an aspect-shaped container’s other axis.

- Strip seams honor resize locks in each mounted rendering and use the headless layout’s own children during a headless pass.

- Moving a floating pane into tear-enabled tabs by keyboard docks it, restores its preferred size, and selects it if it holds focus.

- Keyboard move plans report the settled parent and slot, and refuse stale destinations and reorders that would leave the pane in place.

- Strategy registries require a visible seed when any hook needs concrete state.

- Keyboard moves use the current drag consistently when navigating and checking whether a destination accepts the pane.

- Typed strategies can return explicit undefined from renameChild to reset their state.

- Undo keeps transactions that change which object a snapshot’s Map key, Set member, or buffer is, binary views, or a regular expression’s matching position, and preserves redo for unchanged Error snapshots.

- Wide rows of collapsed drop targets reuse their working set of admission verdicts across drag samples.

- Replacing or removing an order owner republishes a stationary preview when its drawn tree changes.

- Controlled drops roll back store-backed callbacks that remove the pane, rewrite an unoffered controlled order, or fail admission at release.

- Tearing from one of several views of a stack preserves the initiating view’s tab body size.

- Custom wrapper ID makers can account for the other wrapper’s reserved ID, and split drops recover when both makers return the same ID.

- Tear placement uses the local viewport dimensions of rotated SVG targets.

- Drop capacity follows actual visible child growth, including redirected arrivals and visibility changes in landing hooks.

- Tear-only containers refuse arrivals redirected from another container’s tear.

- A failing drop-target element reader no longer prevents registration from returning its disposer.

- A resting drag updates when a redirected destination’s policy layer appears or disappears.

- Tearing an inactive tab preserves the drawn body size when another placement has zero area.

- Move announcements account for panes revealed by earlier reorders, hides, departures, visibility changes, and strategy switches.

- Minimized windows can be raised through floating and paging wrappers when a nested desktop stacks them.

- Assigned-page tab selection and fallback use the pages each host actually draws.

- Arrow fallback skips stale positions. Focus cycling uses document order while any participating pane has stale geometry.

- Seeding measurements on a detached host preserves the active headless renderer’s measurements.

- Headless focus queries retain the natural sizes from the last draw and honor drag adapters with instance methods.

- Enclosing layouts update their occupancy and limits when a drawn child loses its last host or completes a headless draw. Failed draws leave enclosing layouts in place.

- A throwing enclosing layout subscriber no longer interrupts nested host registration or other host notifications.

- Reorder announcements remember the previous headless layout even if a replacement draws before event delivery.

- Move and reorder announcements count panes a host opens for a drag even without a geometry source.

- Navigation honors current layout visibility for stale measurements and strategy-selected targets, and roving focus checks the entire branch.

- Round-trip moves announce net reorders, and overlapping event batches announce the same position only once.

- Replacement panes no longer inherit a reorder announcement from a pane that used the same ID.

- Reorder announcements exclude arriving peers the geometry source marks unplaced when the layout cannot settle their placement.

- Move announcements count panes that arrived before a pane was focused.

- Reorder announcements count only siblings that remain in the container.

- Overlapping split previews preserve the stacking order of the committed wrapper and its siblings.

- Stack previews expose both tab bars, and preview metadata drops synthetic wrapper IDs.

- Split previews fall back when a strategy omits a required pane or split slot from its placements.

- A wrapped incoming pane no longer changes the incumbent’s measured slot based on the split edge.

- Preview seams are checked against the current live pane arrangement after a collapse change.

- Refused previews retry when the destination becomes visible or the proposed split starts to fit.

- Max-content measurements refresh when content assigned to a shadow DOM slot changes.

- Releasing a natural-size binding restores the measurement box’s inline chrome properties.

- Observed scroll clips update when padding changes the client size.

- Hosts observing the page scroller follow document scroll events.
- Include fixed margins in shared workspace track budgets.

- Roll back drag ownership records with their size writes.

- Solve independent workspace rows in separate resize budgets.

- Grow zero-saved workspace roots after positive saved sizes.

- Give staggered workspace tracks their own resize budgets.

- Keep workspace seams at the floor when a ceiling conflicts.

- Resolve duplicate workspace seams consistently.

- Keep workspace roots filling when a declared neighbor unregisters.

- Honor locks on every row affected by a workspace reveal.

- Release workspace size holds on cancel after a resize lock.

- Revalidate the approved resize dimension after a workspace guard.

- Keep live option edits when a declaration moves into its applied scope.

- Preserve distinct live wrapper options when flattening configs.

- Infer wrapper option scope when reconciling container configs.
- Native modal dialogs block drops onto background panes beneath their backdrop.

- External stack tab strips honor hidden slots when projecting the active tab.

- Clearing and restoring a drop policy preserves its view’s keyboard move priority.

- Aligned spanning grid panes contribute insertion seams on all the tracks they occupy.

- Drops follow the painted pane in overlapping rows and sticky layers, and floating panes leave tiled insertion seams clear.

- Custom nested splits preview in the hovered container’s mode along the entire route.

- A strategy switch keeps the new config out of the outgoing drop resolver.

- An inline reorder handle keeps its touch styling when moved between wrappers.

- Defining a custom element no longer refreshes a grip that has stopped rendering it.

- Reorder grips update their touch styling after descendant, shadow content, and stylesheet text changes.

- React drop targets accept callbacks typed with ScreenPoint. See [React drop resolver points](README.md#react-drop-resolver-points).

- Desktop drop bands rotate with their container.

- Directional focus projects placed panes through their containing blocks and CSS transforms, with scroll and sticky offsets applied once.

- Focus tab stops and pane geometry update when sibling attributes change CSS visibility.

- Focus geometry follows ancestor animations, shadow content visibility, and shells moved into another document.

- A visible empty flow pane keeps another view’s hidden copy from excluding it from geometry.

- Focus geometry uses visible pane wrappers even when the same slot has hidden copies.

- Pending drags respect modals opened over slotted grips and inside closed shadow roots.

- Fallback drag ghosts follow the frontmost modal as shadow targets, fullscreen content, and pointer hits change.

- Drag ghosts fall back to a visible mount when an application cancels their popover opening.

- Touch drag handles update when a pane or parent lock changes during a publication hold.

- Held drag handles suppress native drags and pre-threshold text selection, and an armed touch hold suppresses its context menu after capture.

- Custom store providers keep drag handles and drop targets scoped to their own store.

- The fallback drag ghost stays visible inside fullscreen custom elements with shadow roots.

- A pending drag from a boxless handle stops if its pressed content becomes hidden.

- A touch drag preserves a mouse click from a press that overlapped the drag release.

- Children can start drags from layout effects when Suspense reveals their drag provider.

- Focus geometry reports placement and currency consistently while a pane moves between containers.

- Workspace sidebars share room across every row they serve, meeting center ceilings together wherever the floors leave enough room.

- Hiding a workspace root restores sizes the gesture wrote to siblings that joined while the seam was held.

- Workspace seams convert child size limits to workspace pixels for scaled roots, including when hiding a root.

- A workspace sidebar also honors resize locks on the other rows its seams serve when sharing or saving room.

- Workspace separators beside stacked far-side roots report the flexible pane’s actual extent.

- An unsaved stacked workspace root keeps its CSS size in the shared room calculation.

- Workspace seams stop accepting drags when either facing edge scrolls out of its clip.

### Added

- A gesture released inside an open `store.transact` reports its end once that call settles: `onEnd` gets
  `commit` if the change stands and `cancel` if it was rolled back. It used to report `commit` before the
  outer call could still throw. Drags and the built-in handles do this already. A gesture of your own opts in
  with `settle: (done) => whenTransactionSettles(store, done)`; without it the timing is unchanged.
- An `interruptibleCommit` gesture passes `commit` a second argument, `admit`. Call it once the last check has
  passed and before writing. `cancel` is ignored after that, so a listener that closes the surface while
  hearing of the write no longer has the gesture report a cancel for a change that stands. `admit()` answers
  false if the gesture was already canceled.
- `placement.fill` marks the strip pane that takes whatever the others leave. No
  seam writes a size over it, so the row keeps filling after a drag. If your panes
  already carry a `fill: true` placement key of your own, a strip now reads it. See
  [Letting one pane fill the row](README.md#letting-one-pane-fill-the-row).
- The store emits `seam.resized` once a seam or resize handle is let go, by pointer
  or keyboard, naming the panes it resized and those it only held in place. See
  [Saving sizes when a drag ends](README.md#saving-sizes-when-a-drag-ends).
- `DragEngine.sampleFrame()` asks again what a resting pointer is over. A host that drives the engine by
  hand calls it once a frame while a drag is active; `DragController` already does. An unchanged answer
  publishes nothing.
- `strict.rowSize` on `store.split` judges a split that flattens into a strip by
  the whole row it leaves, so one beside an automatic sibling, or in a row with
  shares, is refused only when the row cannot hold every floor. Without it, the
  split pane's own slot is still what counts.
- `restoreSeam(store, before)` puts back the sizes `captureSeam` recorded, for a host that draws its own
  seam and has its drag canceled.
- `LayoutItem.kind` carries the node's own `kind`, so a strategy or an `acceptPolicy` can tell items apart by it.

### Fixed

- The split story clarifies that only splits along the row can take room from the whole row.
- The split story refuses to dissolve a group if the receiving container would clip its panes.
- The split story checks pane sizes against its own layout, including fractional viewports and scaled previews.
- Switch tab in the Showing story cycles through all visible tabs, starting from the tab on screen.
- The Showing story gives its panes and groups the same visible and accessible names.
- Every bin on the moving belt in the Resting Pointer story can pass through a narrow preview.
- Editor fills the space left by a hidden Sidebar in the Seam Bury story, even after a previous resize.
- Holding a drag over a container that a CSS animation is moving no longer crashes the page with React's
  "Maximum update depth exceeded" in a browser that advances the animation between two commits, as WebKit
  does on Linux. Each render made a new drop preview, so the container laid out again after every commit.
- Dragging a window, seam or hidden pane's handle no longer freezes partway in Safari when the text under it is
  selected. Safari dragged the selection instead and stopped reporting the pointer. A held handle no longer
  selects the page's text either, which is how that selection usually came about.
- Strip seams can use slack beside a capped, locked fill pane and stop where the fill would begin to resize.

- Stepped strip seams only arm overshoot at a pane’s own floor or its first valid step.

- Negative-gap strips use the furthest pane edge for nested limits and alignment, including when admitting panes under the unplaced policy.

- A nested squeeze strip made entirely of visible collapsed headers reserves room for those headers and their gaps.

- Nested strip limits exclude zero-width collapsed panes, honor pane ceilings below floors, and allow cross-axis alignment space around capped shaped panes.

- Justified strip seams report their position along the row in accessibility values, so the announced bounds match where Home and End land.

- Stepped strips preserve the resolved size of resize-locked panes, including when deciding what fits.

- Collapsed strip headers no longer hide unsized siblings from headless focus queries.

- React presets unmounted by a transaction-begin listener clean up their restored nodes.

- In-place snapshot restore handles roots added or removed by departure hooks during teardown.

- Snapshot restore and graft install saved child orders in bulk, avoiding repeated copies for wide containers.

- Migrated strict splits reserve room for saved hidden panes while refusing incoming drops into a full pair.

- Migrating legacy splits keeps omitted siblings in saved order where the split branches allow it, preserving direct pins.

- A lone pane in a migrated legacy split fills the split axis as it did before migration.

- Legacy split snapshots keep their nested layout when state was reset, panes are
  waiting to be shown, or children have joined or left the saved tree.
- Keyboard focus stays on the restore button after the Floating demo swaps in the restored layout.
- Floating demos keep the legend button reachable below tall drag bands and after docking.
  A docked legend describes its split placement.
- Snap Fill omits the pane-corner snapping control.
- Snap Fill starts without a reference window and can show the legend above or below it.
- Snap Fill publishes pane 2’s split with its title and undo setting already configured.
- In the Photoshop panel dock preset, tabs can dock into groups without becoming stranded between them.
- Chrome's tab strip pans from a touch swipe, and closing a background tab keeps the local view and
  moves focus to its neighbor.
- Firefox reveals the selected tab when its strip opens, resizes, or returns from zoom. The Trees
  stories keep overflow tabs reachable by scrolling.
- Tab lists in the Desktop and Trees stories have accessible group names.
- Moving a focused tab to another group or tearing it into a floating Photoshop panel carries focus
  to its new tab or drag handle.
- The Photoshop and FancyZones top-window readouts count floating windows and clear when none remain.
- Dropping a Start screen tile beyond the last column appends it to the order.
- Pack usage reflects the displayed reorder preview. Fixed atlases report fill against the whole bin.
- Dropping a Panel’s container prop relinquishes an empty, unlocked capability it adopted from the store.

- Releasing Meta on non-Apple platforms lets a held arrow finish its resize on its own keyup.

- F6 keeps the selection in a closed-shadow modal when the browser blocks focus outside it.

- A still-open modal keeps the pane tab stop inside it after its editor blurs.

- Clearing model focus releases the caret inside a closed shadow editor.

- A pane wrapper that delegates focus into its shadow tree keeps the model selection that requested its focus.

- Keyboard hides report restored sizes for panes held by earlier resize steps.

- Repeated keyboard resize proposals declined by a placement owner reuse their history entries.

- A flow preset preserves authored CSS order when a pane moved there in the store is still rendered by JSX elsewhere.

- Keyboard moves announce the position accepted by a placement owner or written by a floating strategy, without attributing later app moves to a clamped key.

- Container geometry and handles now follow panes that disconnect or lose their shadow slot.

- Moving a floating pane no longer emits a resize completion event.

- A Panel’s placement control follows moves immediately within a store transaction.

- A mounted focus root restores its caret when reattached if focus stayed with the layout.

- Replacing the store and remounting its panes keeps focus outside when the previous pane loses its caret.

- Pointer resize reports follow the hide outcome, including when a hide removes the handle or rolls back.

- Reordering panes in separate portals updates their layout order when any pane reports the change.

- Dragging a desktop window out of zoom preserves the title grip through content remeasurement and later pointer moves.

- Restoring a clamped desktop shade recovers its original saved position if the shade has stayed put.

- Headless hosts can use exported desktop resize helpers to keep a stable edge grip.

- Minimized desktop icons on another page or behind an active tab or zoom stay hidden until their view returns.

- Desktop drops refuse incoming windows that have no usable size.

- Iconified windows use icon sizing in both layout and nested desktop controls, even when their open placement fills a strip or has zero width.

- Nested icon layers omit Zoom controls that would overwrite a minimized window’s geometry.

- Desktop previews include incoming windows and their icon Restore controls, and recognize resident shade reorders.

- Desktop resize edges stop at either viewport border, including when the opposite edge starts offscreen.

- A controlled desktop window receives its minimize proposal when its shade needs a position hold.

- Grid diagnostics validate cell dimensions, and shelf and skyline diagnostics validate pocket dimensions.

- Config diagnostics suppress missing required fields throughout flat options superseded by an inner config.

- Config diagnostics accept class-backed sizes that expose the declared fields.

- Desktop title controls stay in the title band when they can share it with a north resize grip.

- Desktop title bars hide Depth on pinned windows and Close on windows locked against hiding or destruction.
- Strict splits check placement in the renderer's layout when the viewport is known. Wraps preserve
  drawn slots, flattened splits can reuse capacity from withheld panes but never push out a drawn
  sibling, and reconfigured containers honor their registered layout strategies.
- Full-row strict splits retain drawn tiled siblings even when the host filters them out after the
  split. Floating panes no longer count toward the tiled row's bounds.
- Reconfiguring a grid keeps the existing item cap when clearing a dimension activates a conflicting
  track cap.

- Placed focus rectangles account for transformed slot wrappers and correct sticky movement along the containing axes, including skewed and rotated layouts.

- When several eligible views draw one container, the preferred view supplies the panes it draws and another view can supply panes it omits, including nested geometry.

- Zoom footprints observe actual flex and grid siblings through boxless wrappers.

- Focus geometry tracks the arrangement that produced each rectangle and exclusion, including across pane moves and shared renderers. Subscribers hear when that arrangement changes with unchanged bounds.

- Geometry can navigate visible children of boxless groups and of shells with overridden CSS visibility.

- Releasing a zoom footprint preserves newly authored longhands when restoring a variable shorthand.

- Zoom footprints keep consumer transitions active for unrelated properties and release superseded transition overrides during zoom.

- Zoom footprints preserve a flex item’s main-axis size when a change on either axis requires neutralizing its flex basis.

- Flow panes registered after their DOM markers mount are measured again when they resize.

- Geometry subscribers are notified when a flow renderer withdraws its last pane exclusion, even with no rectangles to withdraw.

- Placed geometry tracks the visibility of pane shells rendered inside an open shadow tree.

- Workspace seams use the bounds of the transformed CSS clip shape, including rotated circles, polygons and paths.

- Workspace seams respect an overflow frame whose scrollbar leaves zero visible content.

- Flow geometry includes panes with an empty ID and withdraws panes whose shadow slot stops projecting them.

- An unbound workspace reveal restores the caret after a provisional root loses focus while hidden.

- Unbound workspace reveals wait for panes rendered by their own store when an embedded store uses the same ID.

- Workspace seams use the correct clip edge and resize scale when a workspace shares a rotation with its roots or frames.

- Pending keyboard reveals and zoom footprints respond to selector changes across their observed trees,
  including slot reassignment and stylesheet titles. Reveal also retries when a CSS effect ends.

- `destroyBlockedBy` requires a truth view, so its subtree walk and lock
  checks use the same live tree while publication is throttled.

- Float placement hooks and `floatNode` require container-relative layout
  coordinates. Convert branded screen points before passing them in.

- `Affordance.childId` documents the associated child for paired seams and
  desktop controls.

- The strategy API documents the prospective row supplied to insert and reorder
  previews, including the row direct callers must prepare.
- The 40-pane tmux preset marks the current window with Z while a pane is zoomed.

- Acme dividers show their keyboard focus outline and have distinct pointer targets beside one-pixel windows.

- Blender split merges remove empty areas, retain a zoomed split until unzoom, and preserve fixed slot sizes.

- Headless tree layouts use their own strategy registry for nested size limits and resize locks.

- Headless tree layout passes empty options for non-record container configs, matching mounted hosts.

- Dockview imports retain each saved panel’s `contentComponent` in node metadata.

- Nested i3 containers give up their space when their last window closes or moves out.

- The i3 import documentation explains how successive missing percentages increase the running total.

- Nested Golden Layout splits release the minimum space from panes that close.

- Golden Layout imports read v2 default minimum widths and heights before falling back to legacy defaults.

- Golden Layout imports honor zero sizes alongside positive shares and give flex items 50 percentage points when percentages exceed 100.

- Emacs main windows fill the space their sides leave after resizing or closing a side, and retain their drawing hints when turned.

- Emacs frame imports reject side fractions that leave no main area. See [Breaking changes](README.md#breaking-changes).

- Emacs frame imports trace conflicting slot fractions and use the fraction of the lowest slot that states one.

- Outer layouts update when a nested filter changes which panes contribute size limits, including when the filter reads an unrelated branch.

- Outer layouts refresh when a nested strategy uses a changed sizing hint or lock axis in its limits.

- Atomic placement handoffs reach owners installed by placement observers even when dispatch starts inside another store listener.

- Span and fill changes count as resize writes, and a locked secondary pane refuses them without throwing.

- Affordance hooks can reorder panes alongside placement changes, and landing hooks can update configuration alongside strategy state.

- A source host releases a departed pane’s measurement even if it measured the pane again while publication was held.

- Throttle publication listeners can read the newly published pane layout immediately.

- Cell hit-testing uses the published span and limits for incoming panes already visible to the store view.

- A destroyed host releases placement controls and ignores late registrations until it is attached again.

- A stationary drop preview refreshes when a landing or departure host attaches or detaches.

- A grid preview is visible only when the grid can place the arriving pane.

- Hosts release their layout registrations when a listener destroys them during attachment.

- Content-width panes remeasure after ancestor selector changes, insertion, query container resizes, and content updates inside open shadow roots.

- Overlapping panes in a split preview keep their inner stacking order within the outer slot's layer.

- An ancestor strip's seams honor descendant resize locks before throttled publication catches up.

- Drop previews show only handles whose live counterpart acts on the same panes.

- Split previews borrow the arriving pane's content measurement for nested wrappers and deliver pointer input only inside each wrapper.

- Split previews retain rectangle channel definitions for unplaced panes.

- Split previews preserve tab bands outside the slot being split.

- Split and insert previews leave seam bounds lazy until a renderer asks for them.

- Pointer-driven layouts follow motion over chrome that stops pointer events from bubbling.
- Fill-pane seams resize writable neighbors and stop at the travel the row can absorb.

- Flowed pages honor the inner strategy’s keyboard navigation with page-local inputs.

- Fixed off-step panes no longer consume extra space in a stepped seam’s resize bounds.

- Dragging a seam in a squeezed fill row preserves other panes’ capped size requests.

- A child-derived maximum respects the container’s own minimum, including turned containers.

- Off-page wrapping heights use the width their own grid, packer, or window layout supplies.

- Flowed pagination finds a custom strategy’s first fitting prefix even when shorter ones fail.

- Flowed packers stop at definitive refusals without copying the remaining gallery for each page.

- Flowed pagers use ordered insertion with strict cell drops enabled.

- Page switchers stay above overlapping controls with an explicit paint depth.

- A rejected page preview keeps its reveal handles at their original seams.

- Direct page previews ignore the arriving item’s old page assignment.

- A floating window stays at its reflowed pane position when the pane moves away.

- A forwarded land hook can float or dock a pane through the Store it receives.

- Sparse fixed-height grids with negative gaps cull offscreen rows without remeasuring every prefix.

- Grid span handles can use spare fixed-height rows and wider fitted columns, while pixel-capped grids skip impossible row sizes.

- Grid span handles follow their settled edges, with press-relative snapping when those edges do not advance.

- Fractional track positions no longer block reflow of resize-locked panes whose dimensions stay the same.

- Grid resize handles honor the resize locks of floating windows that fill affected tiles.

- Corner drags follow the displayed position of sticky floats and preserve pointer overshoot at container edges.

- Floating drags honor hidden tile slots, and flowed pagers dispatch to the same children they draw.

- Moving a resize-locked float after switching snap modes preserves its detached size.

- Mirrored handles reflect cardinal and diagonal resize cursors.

- Docking a promoted float restores its original size even after a temporary strategy size.

- Nested floating wrappers preserve the size limits of their tiled children.

- Wrapped strategies receive an omitted context for context-free capacity queries.

- Fill snapping honors fractional pane depths, including in warped layouts.

- Keyboard movement can detach a floating window from a fill zone that reaches the viewport edge.

- Empty grid cells under tilt use their own drawn frames for drop targeting, including swell lift and overlapping tracks.

- Warp uses the layout-space hover pointer when asking the base strategy which children can receive focus.

- Warp preserves overflow from deformations configured inside a page when an outer warp replays them.

- Warp honors a custom pass that clears overflow or restates the same scroll extent.

- Tilted pagers resolve drops on empty grid cells and keep strip resize and bury geometry aligned.
- Resizing a warped strip under a page bar preserves the flat size of locked panes.
- Warped floating drags keep their grab point under a pager and snap to tiles in their own layer.
- Grid spans and desktop edges track the pointer when resizing under moving swell.
- Tilted desktop title drags keep their vertical grab point as the band changes scale.
- Moving a shaded window in a warped desktop keeps its drawn corner at the requested point.
- Floating a pane onto a pointer-driven swell uses the drawn drop position.
- Bow supports large headless layouts without hitting the argument limit.

- Tall tilted floating windows retain their depth branch when dragged and when leaving a filled slot.

- Compact grid drop previews preserve placed panes and honor settled cells and pinned insertion slots.

- Warp measures strip bury travel and corrects drags through wrappers that forward strip handles.

- Swell inverts grid divider motion from the pane that draws each band, including after tilt and across empty lanes.

- Swell preserves floating window and pane drag offsets when a grab starts in hit padding.

- Successive warps keep frozen grid tracks aligned across rows and columns.

- Warped desktop resizes keep the drawn press offset on single edges and corners.

- Warped desktop resize handles follow the displayed edge through mirrors.

- Headless grid focus skips cells whose declared pixel tracks make them too small to enter.

- The grid content-height recipe explains how to preserve measured columns when using fit orientation.

- Sticky grid seam bands retain their offset from the pane when tracks overlap.

- Grid resize handles report reachable seam positions and disappear when neither direction can move.

- Grid fit orientation sizes columns from admitted panes when explicit cell reservations collide.

- Tilt attaches channel rectangles to panes only when declared, and keeps independent channel groups separate.

- Pixel reorders follow the intended side of an icon after cell moves and skip hidden children.
- Pixel widgets still reserve their cells and refuse occupied-cell reorders at 1×1.
- Preset loading skips destroyed nodes and preserves state initialized by listeners on replacement containers or strategies.
- Preset Properties displays fractional values at their stored precision.
- Preset Properties reports the saved stack selection when the displayed tab differs.
- The exported zero-size floating fixture now exercises all four corner anchors.
- The Pinterest preset identifies the spotlight’s intentional horizontal overflow.
- The van preset describes the seven-box result both packers show and the discarded five-box candidate.
- The TexturePacker preset identifies placed sprite bounds as the basis of its density comparison.
- The 10,000-thumbnail fixture describes its two-second regression limit.
- `packItemCount` counts the visible items that reach the packer, including child template overrides.
- Switching a pack preset to a different strategy clears saved state and drops invalid destination options.
- The twm preset opens and restores terminals beside the icon manager.
- Dragging an Explorer window in the XP cascade leaves the other windows in place.
- Fitted desktop presets keep title bars in reach, including when oversized Xcode is raised.

- `Preset.mechanics` now uses `RootPresetNode`, which rejects parent-relative placement. See
  [Breaking changes](README.md#breaking-changes).

- The custom seam example reports retained resize changes through `seam.resized` and shows how a custom renderer owns completion events.

- Frozen panes leave partially exposed resize seams and their hit targets available.

- Custom reveal handles can reject a release after the pane moves or is replaced.

- Custom seams can pass a drag log to preserve unrelated changes on cancel. Snapshot cancellation also respects live pane ownership and resize locks.

- Grid fit uses the drawn height of fixed-height cells, which can produce wider cells and vertical overflow.

- Fitted grids and capped row counts size their columns from panes that can actually pack.

- Grid admission checks that the dragged pane can land and that arrivals keep existing packed panes in place.

- The pagination guide explains why sorted packers may end a flowed page early.

- Outer seams respect the stack tab band even when no child declares a minimum.

- Stack limits include the body minimum of tabs with a collapse policy.

- Scrolling shelves include both paddings in overflow even when the viewport is narrower than the padding.

- A drag near the edge of a nested scroller that a live preview has moved scrolls toward the edge the drop is aimed
  at. It could scroll the opposite way.
- A container that a live drop preview has moved is hit where it would be in view without the preview. One pulled in
  from outside its scroller no longer takes a pointer that is outside the scroller, and one pushed wholly out of
  view still takes the drop aimed at its place.
- Every drop into a stack with `tear` docks a floating pane by the same test: whether that stack takes the pane as a
  tab. A pane floating over `floatingStrategy(stackStrategy)` docks on a seam of its own tab strip, where it only
  moved in the order. A window stacked onto an icon of `desktopStrategy(stackStrategy)`, or split into such a
  `drop.wrap`, keeps its position, as an insert there already did. `store.stackNodes` follows the same rule.
- `accepts.kinds` filters a drop by the kind the pane had before it, so a `land` hook that calls `setKind` no longer
  decides whether the drop is let in.
- A reorder in a container whose `storeOrderCommit` writes its own order reports the `insertIndex` and `insertOrder`
  it lands at while hovering, not the seam under the pointer.
- Of overlapping drop targets a preview has moved, the one drawn on top takes the drop even where another target
  covers it at a point the pointer is not over.
- The `dnd` trace names the target that took a hover again after the pointer leaves every target and comes back.
- Closing a focused pane in a split that has yet to be shown can hand focus to the survivor
  or its child when the survivor takes the split's visible slot.
- Changing the strategy of a container drawn by `runStrategyForContainer` no longer silences a move or reorder in the same
  transaction: the announcement remembers what that layout showed.
- Focusing an icon raises it on a desktop whose icons are the windows of a paged desktop, as in
  `desktopStrategy(pageStrategy(desktopStrategy()))`, and only over icons on its own page.
- A tab that any host of a stack shows can be selected, and is on arrival under `show: 'dropped'`. With two hosts, only
  the tabs the newest one admits could be.
- An empty-pane collapse policy is asked again when one of a container's several hosts detaches, and when
  `runStrategyForContainer` draws it with a different `includeChild`. The pane around it could stay open over nothing.
- An empty-pane collapse policy also applies to a container whose only host has no strategy for it, including after
  `setStrategy` names one the host lacks.
- Keyboard navigation skips panes on other pages when the pager is registered only in `new Store({ strategies })`.
- Arrow and cycle navigation enter a pane the layout has opened while your geometry source still reports its old zero-size
  box as stale (`isCurrent` returns false).
- Reorder announcements follow your geometry source's `isCurrent`: a stale box no longer drops a pane the layout shows, and
  a current one leaves out a pane it says has no place.
- Move and reorder announcements count a pane that the layout host's drag holds open when your geometry source has no
  `activeDrag`, as keyboard navigation already did.
- A move into a pane that the same transaction resized into view is announced, and counts peers resized that way, before
  your geometry source has measured them again.
- A reorder or return move is compared with the placements panes really held before the transaction, even when several
  patches or a cleared grid cell came between. It could be announced wrongly or not at all.
- A pane moved out and back in one transaction is announced only when its visible position changed, so crossing a hidden
  sibling is silent.
- Closing or hiding the last focused pane and focusing its replacement in one transaction no longer announces "Nothing
  left to focus".
- Two workspace roots hidden on the same edge of a neighbor split that edge between their reveal handles. The handles
  used to lie on top of one another, so only one root could be dragged back.
- Workspace sidebars that share a flexible pane are sized together, so a pane's `minSize` and `maxSize` hold wherever
  the sidebars have room for both. A sidebar beside two panes counts at one width in each row, one saved at zero takes
  what the others can't, and a drag no longer makes the other sidebars jump under a shared `maxSize`.
- A resize-locked workspace root holds its size while the unlocked roots beside the same pane can make room. It used
  to be scaled along with them.
- `arrangeWorkspace` offers the seams, hide ends and reveal handles of locked roots inside `withLocksSuspended`,
  where dragging them already worked.
- `layout.visible` ends where the scroller does under a zoom, so a pane stuck to a trailing edge stays on screen.
  `observeScroll` reports the scroller's size, and `ContainerHost.setScroll` takes it as an optional second argument.
- A captured pointer counts as off a container once it passes the edge of a frame that clips the container, not
  only once it leaves the container's own uncut box.
- A container in a `<foreignObject>` maps the pointer through every `viewBox` and `preserveAspectRatio` around it,
  so one turned inside an unevenly stretched SVG no longer reads skewed coordinates.
- Pointer and drop positions follow a container turned by a CSS motion path (`offset-path` with `path()` or
  `ray()`, and any `offset-rotate`), which also counts as the containing block of its fixed descendants.
- A block split across CSS columns inside a frame turned near 45° takes pointer hits only within its drawn
  fragments, not in the empty corners of their screen bounds, and drop rectangles measure it at its own size.
- `observePointer(el, { over: 'panes' })` follows the pointer over a pane drawn past the element's border inside
  the element's own open shadow root.
- Shift+Arrow into a stack selects the moved pane when it holds focus, even if the stack's config names another
  tab and leaves `show` unset. Focus no longer ends up on a pane the stack does not draw.
- Shift+Arrow moves a pane into one the active drag is holding open, as a plain arrow already enters it. Pass
  `applyMove` the same `activeDrag` as your geometry source if you call it yourself.
- Shift+Arrow into another container plans, checks and commits as a pointer drop does. `resolveMove` names the
  slot the pane settles in after the destination's `land` hook and a `storeOrderCommit` have run, a landing hook
  can no longer rewrite an order another host controls, and `ChildOrderChange.insertIndex` is the slot asked for
  rather than the one pins routed it to.
- A drop or keyboard move whose `storeOrderCommit` leaves an order the destination's `acceptPolicy` or
  `canAccept` refuses is refused, and the commit's writes are taken back.
- Changing another option of a stack inside a pager or desktop no longer cancels the selection of a tab that
  arrived but has not been shown yet under `show: 'dropped'`.
- Moving a container's declared options between the flat form and `inner` keeps every option the strategy reads.
  A desktop around a pager keeps the pager's resized grid tracks, unchanged options are written where they become
  active, declared rows merge with resized columns, and flat options `inner` had shadowed no longer come back.
  A declared `inner` that is not an object, such as a preset's name, is written instead of dropped.
- A split preview through `runStrategyForContainer` finds the new group's strategy in `new Store({ strategies })`,
  without passing the helper a registry.
- `runStrategyForContainer` tells navigation and drop checks about the layout it drew: also when a refused preview
  fell back to the resting layout, and not when the strategy threw.
- A shared seam your strategy places at depth 0 stays above the panes it lies between when an unrelated pane
  has a fractional `z`. The pane no longer takes presses meant for the seam's hit area.
- A resting drag asks again whether it may drop after a container inside the destination mounts with other limits, or
  after `runStrategyForContainer` draws the destination with another strategy or `includeChild`. It used to show the
  old answer until the release. A redraw that changes neither is still not asked about.
- `drop()` called inside `store.transact` commits what the hover accepted, where that depended on a collapsed container
  opening for the drag. It used to be refused. The transaction's earlier writes are taken into account.
- Two containers whose collapse policies each ask whether the drag may drop on the other settle on their final answers.
  One could go on using an answer taken while the other was still being decided, and stay shut to a drop it would take.
- A `storeOrderCommit` decides what a drag shows and what its accept policies are asked about. Policies used to be asked
  about the order the drop proposed, even where the commit wrote another, and the preview left the commit out whenever
  the pane's other parent was ordered by its host. An arrow-key move is judged by the same order.
- A drop whose `land` hook sends the pane on to another container asks that container too, on hover, at release and for
  an arrow-key move. Its visibility, `lock.accept`, `accepts`, `acceptPolicy` and strategy can each refuse the drop,
  where only the container under the pointer used to be asked. See
  [When the host owns order outright](README.md#when-the-host-owns-order-outright).
- A tear, a stack or a split whose `land` hook changes the order of a container under `onChildOrderChange` is refused,
  as an ordinary insert already was. It used to rewrite that order without asking its owner.
- `accepts.max` refuses only a drop that leaves the container with more children than it had. Stacking or splitting a
  pane from elsewhere onto a child of a container already over its limit is taken, as it was for the container's own
  panes, and so is a move into a container that empties a group there.
- Naming a new stack or split at release can no longer send the drop into another container. When `makeStackId` or
  `makeSplitId` moves the pane under the pointer somewhere else, the drop is refused, as the hover already refused it.
- A tab torn out over a container that a drop preview has moved lands where the hover said it would. The release used to
  ask the container about the pointer's own place on screen, and could refuse the drop.
- A tab torn out of a stack whose mounted view has no size yet floats at the size the stack's own box gives its tabs. The
  drop could be refused for want of a size.
- Splitting a pane that fills its row under `lock.resize` is refused, by a drag and by `store.splitInto`, as it was for
  a pane with a size or share. The split used to clear `placement.fill` past the lock.
- An `element` or `scrollEl` reader that throws during a drag no longer stops the drag from following what moves under
  a resting pointer.
- A drag canceled while one follower of its shadow roots is told of a new root no longer leaves the others listening
  in that root after the drag has ended.
- A resize-locked pane that a nested strip has no room for (`overflowMode: 'unplaced'`) no longer holds the
  seams of a strip running the other way, which could not make room for it.
- A seam beside a pane with a resize lock writes the size inside `withLocksSuspended`. Strategies are now
  handed no `lock` there; they were still handed the suspended one and refused the drag.
- The size limits and resize locks a container takes from the containers inside it are read as each of those
  is drawn: by its own host’s strategies, drag, and measured sizes, and for containers below it too. A
  strategy’s `limits` is now handed `natural` for the children that ask for it, and `runStrategyForContainer`
  finds nested strategies in the `registry` you pass.
- A container’s layout is redone when a host attaching, or a drag or measurement arriving, further down
  changes the size limits or resize locks it takes from there. An outer seam could stay held for a pane a
  nested host’s `includeChild` leaves out, or a nested row be too narrow for a pane your collapse policy
  opened for the drag.
- A projected auto-unsplit gives the surviving pane the placement, size and state the parent strategy’s
  `float.place` will write for it, asked of the tree being projected. It copied the group’s placement unasked,
  and could look up the strategy in newer state than the tree it read.
- A collapse policy asked about an auto-unsplit reads the options and state the unsplit will store.
  `renameChild` was handed no `collapse` for the other children, and `initialState` in place of a stored
  `null` or of the state a headless layout was given.
- Focus succession asks your collapse policy about the parent as the departure will leave it. When the active
  tab of a stack left, the policy still read the departed tab as `activeId`, and could keep the tab the stack
  falls back to collapsed.
- An SVG nested in a turned SVG is measured in the units of the SVG around it, so a `viewBox` that stretches
  one axis more than the other no longer inflates its box or its hit area.
- The shade of a split preview fits a pane broken across columns inside a flow container turned by 45 degrees.
  It used to cover the empty corners around each piece too.
- `elementFrame` of an SVG element reports the `scale` its own conversions use, `viewBox` included. It used to
  report that of the HTML element around it, and a pane torn over an SVG drop target was sized by it.
- `elementFrame(el).client` keeps the fraction of a border such as `1.5px`, so its edges meet the ones
  `toLayout` and `toScreen` use.
- Canceling a drag puts back container state a custom `dispatchAffordance` wrote with
  `store.setContainerState`, and a drag that lands reports `seam.resized` for it.
- Canceling a seam drag keeps a size your app set between two steps of the drag, and one the owner of a
  controlled pane set after answering the drag. Both used to go back to the size before the press.
- Canceling a seam drag puts back a number, or any other config that is not an object, that a strategy keeps
  as its own. It also puts back the columns the drag set when your app changed only the rows in the meantime,
  on a grid or on one inside a wrapper such as `floatingStrategy`.
- A gesture arms and commits a target that has no string form, such as the node map `fromDockview` returns.
  Formatting it for a trace used to throw, even with tracing off.
- An `onArm` or `onEnd` callback that throws no longer interrupts the gesture. `offer` and `release` answer as
  they would have, and the error goes to the `dnd` trace, as a rejected promise from either already did.
- Ending a history transaction over an unchanged store keeps redo when a pane's metadata holds a `Date`,
  `RegExp`, `Map`, `Set` or typed array. Each `serialize` copies such a value, and the copy used to count as a
  change.
- Replacing a `<Zone rehome>` with one of the same id under a new React key no longer throws a
  duplicate-id error when a separately rendered pane inside it unmounts in the same commit.
- A listener that replaces or removes a preset's node while the preset applies its props no longer makes
  the preset throw, or write the rest of its props onto the replacement. Each render's writes now
  commit together, and listeners hear of them afterwards. A snapshot restored from a `node.registered`
  listener no longer leaves the pane behind when its JSX unmounts.
- A custom `float` hook that lists `size` in its `keys` no longer costs a pane its own `placement.size`. Leaving the
  container clears only a size `place` returned, and gives back the one that replaced. In a snapshot saved before this,
  a size the hook wrote carries no record, so it stays on the pane after a dock.
- `dockNode` with `from` puts a pane floating over `floatingStrategy(stackStrategy)` back among that stack's tabs and
  selects it. It used to reorder the pane and leave it floating.
- A pane snapped to another in `floatingStrategy` stays at its own position after that other pane is floated or docked
  away with nothing mounted. It used to snap back on when the pane returned.
- Stacking onto a pane floated by a custom strategy whose placement names the child keeps the slot. The new stack used
  to hold the old pane's placement, and lost its place.
- A stack or split made around a zoomed desktop window goes back to the window's own size when it is unzoomed. It used
  to stay as large as the desktop.
- Stacking onto a pane in `floatingStrategy` that has both a fixed and a preferred size keeps the size it was drawn at.
  The new stack used to take the fixed one.
- Two drags at once on one store, from two providers, each measure their pane in the view it was picked up from. The
  second used to take over the first's measurements, and to drop them when it ended.
- A pane floated or wrapped just after its container mounts, before anything is measured on screen, keeps the content
  size its last headless layout was given.
- Docking out of a container two views show seeds its float state from the view that draws it, as floating into it
  does, not from a newer view that has not been measured.
- A float out of a container it empties keeps the size a caller's `naturalSizeOf` reads through that container.
- `floatNode` throws `float-strategy-replaced`, and changes nothing, when leaving the source replaces the destination's
  strategy. The old strategy's placement and state used to be written under the new one.
- Docking or wrapping a floated pane under `lock.resize` is refused when it would give back the pane's preferred size,
  as it already was for a fixed size. `force` still docks it.
- Stacking or splitting a desktop icon with its own `x` / `y` through the store keeps those coordinates, as a drag
  already did.
- A zoomed desktop window docked, refloated, or moved out of a desktop inside `pageStrategy` or `warp` goes back to the
  size it had. It used to keep the zoom size. A zoomed window floated into a warped container without a size lands with
  its corner at the point asked for.
- A preset's `data.initialFocus` is refused wherever the loaded layout would not show the pane: no room in a strip,
  past a grid's count cap, behind another tab, held collapsed, or too small to enter. `presetToStore` tries the load
  first with the store's own strategies and collapse policy, and leaves the store untouched when it refuses. The
  error names the container and the pane it shows instead.
- Under a `throttle`, a container that switches tabs, pages, or zoom publishes together with the pane it switched
  to and the focus that moved there. A stack no longer flashes another tab while a new one is held back, and
  published focus no longer stays on a tab the stack has hidden.
- A record that becomes ready while a full `stagger` wave is publishing waits out the stagger interval like the rest
  of the overflow. It used to publish in a wave of its own at once.
- Under a `throttle`, a focus change held for its dwell no longer opens other gates. A pane that takes focus from a
  removed one, or a container shown late in a long handoff, waits out its own `lifecycle` or `transit` dwell, and
  the focus change publishes with it. Focus also publishes by `maxWaitMs` when a fresh pane is focused at every
  `notifyMs` boundary; it used to be held for as long as that went on.
- Under a `throttle`, `flushNow()` and `resetPublished()` publish everything pending before any listener hears of
  it. Each `throttle.published` event reports how long its record was held and whether it was forced as of that
  moment, `getPending` agrees with the published view inside a listener, and a change a listener makes starts an
  episode of its own. A listener that throws no longer leaves later records pending.
- A throttle delay past the host's timer limit ends on time when the process was suspended across part of it.
  It used to wait out the rest of its increments after waking.
- A drag whose pointer rests now follows anything that changes what is under it: a pane carried by a CSS
  animation, a stylesheet swap, or a target sliding in where there was none. It used to notice only the
  changes the library watched for.
- A drop in a placed container is aimed at where its panes belong, not at where they are drawn while a
  preview slides back. A pointer that stopped as one preview gave way to another could be offered the
  wrong drop.
- A container nested in another is hovered where it belongs, not where the outer one's preview has pushed it.
  In a grid that made a new row for the drop, a nested container could slide under a resting pointer and take
  the hover, which removed the preview and slid it away again, over and over.
- `shelf`, `skyline` and `column` with `rotate: true` and
  `overflowMode: 'unplaced'` no longer leave out items that would fit with
  everything upright. When turning items places fewer, the upright pack is used.
- Splitting a root into a grid drops a cap the grid already had only when the split's own cap conflicts with it. A
  `maxCols` that explicit `cols` override used to be deleted by a `maxItems` in the split's `config`, and a
  `maxItems` by such a `maxCols`.
- Splitting the only pane on a page of an assigned pager keeps both panes on that page, in a new group. The new
  pane used to land on the first page.
- A strategy hook that runs during `store.split` or `store.unsplit` meets every lock. The locks used to be
  suspended around the whole operation, so a hook could resize a resize-locked sibling.
- A strict split judges a pane's floor and cap by the tree the split leaves. An empty container held open by the
  collapse policy is no longer refused for a cap its hold outranks, and a group that needs more room once the
  split turns its root is refused where it would not fit.
- A strict split that flattens into a row is judged by that row as its parent draws it, laid out by the parent's own
  strategy and under the drag in flight. With `strict.rowSize` it is now refused when it would push a sibling out of
  an `unplaced` row, take one below a floor it met, cross the row's leading edge, or join a row whose padding alone
  outgrows it. A custom `arranges: 'row'` strategy's own `layout` decides, where a strip's used to stand in for it.
  Without `rowSize`, an `unplaced` row last drawn by `runStrategyForContainer` is checked as a mounted one is.
- A strict two-axis split that runs out of height says so. With columns of unequal width its `NoSpaceError` could
  name a width no column needed.
- The drag ghost stays above content that goes fullscreen during the drag even when that content stops the
  `fullscreenchange` event.
- A long drag over widgets with shadow roots no longer keeps the ones that have left the page in memory.
- Where the browser has no `showPopover`, the drag ghost mounts in a fullscreen section of the dialog the drag
  began in, and moves to the front modal when that dialog closes. It could end up behind either.
- The default drag chip stays inside what is on screen while the page is pinch-zoomed, and beside a classic
  scrollbar. It could run past either edge.
- A drop committed from a child's layout effect creates its stack or split with the `stackConfig` and
  `splitConfig` of the same render, not the previous one's.
- A drag started by a controller subscriber while its `<DragProvider>` unmounts is refused. It used to keep
  running with nothing left to end it.
- A drag starts from a grip that replaces its icon on pointerdown, from a `DragHandle` or a `reorder` source.
  Losing the element that was pressed used to call the drag off.
- A press on a drag handle no longer starts its drag once a modal dialog has opened over it.
- After a touch drag, a quick tap where it ended, or a mouse press made during it, keeps its click. The drag's
  own click is now stopped at its touch, not guessed at afterwards.
- `seam.resized` leaves out a pane that was replaced during the drag by a new one with the same id.
- A resize whose own store event unmounts its handle is still reported by `seam.resized`.
- Pressing a seam while an arrow key is down no longer leaves its pointer listeners behind when a
  `seam.resized` listener unmounts the seam.
- Letting go of Shift, or any other key, while an arrow key resizes a pane no longer sends `seam.resized` early.
  It is sent once, when the arrow key comes up.
- A desktop window's keyboard announcement is made only for a move its key made. The app moving the window later
  used to be announced as if a key had.
- Hiding a pane past its floor keeps a size your app gave a pane during the gesture, by pointer or keyboard, as
  canceling the drag does. It used to put back the size from when the gesture began.
- Panes portaled out of their `<Zone>` or `<Panel>` keep their declared place among its other children, and
  follow a reorder when they are wrapped in `React.memo`. They used to land last, or stay in their old order.
- A modal dialog opened inside `inert` content takes drops, as it takes every other pointer event.
- A long-mounted reorder grip lets go of the other grips it waited with once a custom element is defined.
- A slot with a display of its own keeps it inside a `display: contents` reorder grip.
- A touch grip follows CSS that restyles it from elsewhere on the page: a class on a sibling, a checkbox or
  focus beside it, or a stylesheet that loads late. It used to keep the display it had, so a swipe on it could
  scroll instead of dragging, or it stayed narrow where the page made it a block.
- An insert drop between two panes that do not follow each other in child order lands beside the nearer one.
  Just past the first of them it used to jump over the panes ordered between.
- A pane your CSS hides with `display: none` no longer takes a stack or split drop in a placed container.
- A `display: contents` pane in a flow Zone takes stack and split drops over what it renders.
- Drops in a wrapping flex Zone follow the lines CSS builds: filled by CSS `order` rather than document
  order, and as deep as the item margins. A pointer in a margin used to insert on the next line.
- A drop beside a pane that spans into an otherwise empty grid row lands next to that pane, not in the row above.
- A drop beside a frozen heading, in the gap before the next one, aims at the heading's own row. It could take
  an empty cell of the row scrolled underneath. A pane floating over a sticky one now takes insert and cell
  drops too, as it already took stacks and splits.
- A tab strip that calls `useStack` outside its `<Container>` keeps its selected tab when the stack is too small
  to show a body, as a strip inside it does. It used to report no active tab.
- With two views of one stack under different strategies, `useStack` inside a view lists and selects the tabs of
  that view. It used the strategy of whichever view mounted last, so the tab on show could be missing.
- `useStack` outside its `<Container>` activates every tab it lists when the strip and the container are under
  different `StrategyRegistryProvider`s. It used to ignore the click on some.
- Under a `throttle`, a `<Zone>` or `<Panel>` with both JSX panes and `renderImperative` draws each JSX pane once. It
  used to draw it a second time through `renderImperative`. A keyboard reorder there is also refused again when JSX
  sets the order.
- A `<Zone>` or `<Container>` with `fit` gives up its slot when its own `style` sets `display: 'none'`. The frame around
  it used to keep the space.
- A custom `sort` runs again whenever the store's order is no longer the one it left, so a reorder, or children replaced
  under the same ids, is sorted too. A raise that moves a pane in `childOrder` is now put back by a custom `sort`, as
  the README says; pass `sort={preserveStoreOrder}` to keep it. A raise in a flow zone moves nothing there and stands.
- Under a `throttle`, a `<Zone>` rendered between a change to its `reorder` or `raise` config and that change publishing
  keeps an order written in between. It used to put its panes back in JSX order.
- A `<Zone>` that changes `allowsPinning`, `autoPrune` and `autoUnsplit` in one render writes them together. A listener
  that locked the zone on the first used to make the render throw `LockedError`.
- A `<Zone>` mounted with both `state` and an arrange `lock` opens on that state, such as a page other than the first.
  It used to ignore the state until it was unlocked. `createNode` takes the starting `state` on `container`.
- A `<Zone>` declared with `hints={{ render: 'flow' }}` follows `store.setHints(id, { render: 'placed' })`, and one
  declared placed follows a change to flow. A container `<Panel>` whose hint says flow lets CSS arrange its panes even
  with its strategy registered. Both used to go by the strategy or the JSX hint while the store read the live one.
- The shade of a split paints over a control that is below the incoming pane, when the container cannot draw that pane.
- Controls keep their stacking order at fractional depths in a container whose strategy places no panes.
- A flow `<Zone>` or `<Container>` zoomed out inside its `scrollRef` takes up only the room it is drawn in, as a placed
  one does. It used to leave its full size in the scroll range.
- A JSX pane portaled out of its `<Zone>` or `<Panel>` no longer has a rect there. Arrow keys do not aim at the slot its
  strategy keeps for it, no control or shade is drawn for it, and a drop cannot split or stack onto it there.
- `reorderInParent`, `setChildOrder` and `setPinned` refuse a container that has been destroyed, as a move into it does.
- A container that follows a change to `hints.render: 'flow'` no longer has its strategy's `depart` run when a child leaves,
  which could rewrite the state it keeps for when it is placed again.
- A strategy's `depart` hook can move, remove or replace panes during a move or a removal, and the operation goes by where
  they are afterwards. A rehome leaves alone a pane the hook moved away, and no longer fails on one it removed. A
  container the hook moved is settled in the parent it was in when it went. A tab the hook put back stays selected, a
  container registered in place of the source is neither pruned nor unsplit, and `floatNode` does not position a pane
  the hook sent on to another container.
- A container that loses a child to a strategy hook while a group in it is unsplitting, or that a hook moves a group into
  before the group is pruned, is now pruned or unsplit in its turn. It used to be left empty, or holding one pane.
- Removing a container keeps focus on a pane its strategy's `depart` hook moves out, and refuses, changing nothing, when
  the hook puts a `destroy` lock on a pane still to go. Focus now leaves just before the focused pane is removed, so
  `focus.successor` can follow the `node.unregistered` of panes removed ahead of it.
- When the active tab of a paged stack leaves and its page goes with it, the stack's `fallback` picks that tab's nearest
  neighbor. It used to take a tab on the page shown next for the active one, and select nothing.
- A strategy whose `depart` hook puts back a later pane of a batch move is told that pane left before it is told it
  arrived, so state that `land` appends to no longer holds the pane twice.
- A stack's `fallback: 'recent'` goes back to a tab that was showing by zoom, and to the tab left behind by a switch to
  another page of a pager. It used to forget the first, and to count a tab on the opened page for the second.
- `store.raise`, and a desktop's `raise` setting, raise a window minimized to an icon that the full icon layer turned into
  a shade: above the other shades of its layer, and still beneath the open windows. It used to do nothing.
- Splitting or stacking onto a floating window shown by two views reads its slot from the measured one alone, so a second
  view with a filter no longer moves the window or its neighbors. A drop preview over a strategy that reads the pointer
  follows the pointer.
- A custom strategy whose `renameChild` returns `{ state: undefined }` resets its state, in a wrapper and in a drop preview
  too. It used to read as no change. Leave `state` out when nothing changes.
- An unsplit gives the group's place and pin to the pane it held, not to one a strategy's `land` hook registered under
  that pane's id. A group the hook registered under the dissolved one's id is no longer removed.
- `renameChild` is handed the child being replaced in its slot even while it is hidden, with a `hidden` list naming the
  children that are. Splitting a hidden first tab no longer brings the split to the front of a stack with no `activeId`.
- A workspace root clipped by a `path()` whose arc flags run into the next number, as in `A50 50 0 0150 50`,
  keeps its seams inside the clip.
- A `path()` clip on a workspace root is bounded by the subpaths that fill an area. A line, or an arc SVG
  leaves out, used to stretch a seam past the visible shape.
- A held seam or handle keeps its press when a render rebuilds the same strategy with its fields in another
  order.
- Strategies built per view, under names of their own, are released with the views. Each used to leave its
  source text in memory once a handle was pressed or drawn.
- A placed pane that asks only for a content-sized width, `hints.sizing: { w: "content" }`, gives its children
  the height it was placed at, so a child at `height: 100%` fills it. It used to shrink them to their content.
- A content-sized pane its container has no room for is measured without adding horizontal scroll to the
  container, and a fixed overlay inside it no longer stays on screen.
- A bordered or padded preset pane sized by its content height keeps its width when a packing strategy turns
  it, and when its border or padding changes. It used to grow by its border on every measurement.
- A keyboard reorder follows the sort policy of the innermost view the key was pressed in. With two views of
  one container nested in separate focus scopes, the outer view used to decide for the inner one.
- The tab stop leaves a pane hidden by a sibling selector when the matching element is inserted beside the
  focus root or an ancestor, and a pane projected inside another projected pane no longer stops the outer one
  from being watched. Arrow keys skip a pane hidden either way.
- The tab stop leaves a pane a container query hides when only the query container changed size.
- `useContainerLayout` keeps its measurement when you pass a fresh `{ current: element }` around the same element
  on every render. It used to clear the viewport and observe again each time, which could loop.
- Arrow keys in one of two views of a container that share a `scrollRef` follow that view's own layout. They used
  the layout of whichever view mounted last, and none once it left.
- A desktop scrolled by a `column-reverse` or `row-reverse` flex wrapper holds still while a window is dragged past
  its left or top edge. The other windows used to jump by the room that made.
- Removing a desktop whose windows reached past its left or top edge scrolls the wrapper back by the room they had,
  so what else the wrapper holds stays where it was.
- A scrolling desktop keeps a left or top margin its stylesheet declares when a window is dragged past that edge, as
  it keeps one from its `style` prop. The library's own margin used to replace it and scroll the wrapper too far.
- Holding Enter on a window control or a page button presses it once. Key repeat used to press it over and over,
  toggling zoom for as long as the key was down. A second quick Space press is held to the control it began on, too.
- A press on a seam, window control, page button or reveal handle acts only on what that control was drawn for. While
  a `throttle` held back a change, a button still on screen could close the window that replaced its own, restore one
  it offered to minimize, or show a replaced pane. A held press now ends when its control changes: a reveal under a
  replaced strategy, a custom reveal whose slot offers another pane, or a Space held as Minimize becomes Restore.
- A window over a frozen icon keeps the whole of its resize edges. A frozen pane used to cut every handle it
  overlapped, painted above it or not. A reveal handle hidden under a frozen pane no longer takes the pointer from
  the next reveal beside it.
- A `style` entry set to `undefined` on a container, zone, or panel counts as left out. `marginLeft: undefined` used to
  erase the margin that makes a window past the left edge reachable by scrolling, and `width: undefined` the box's size.
- Pulling a hidden pane open follows the view when it is rescaled while the handle is held. The rest of the drag used to
  be measured at the scale it began with, so the pane could arm to open too early or too late.
- A seam between workspace panes respects a `clip-path` inset computed with any CSS math function: the trigonometric
  and exponential ones, angle units, and `pi`, `e`, and `infinity`. A clip using one of those used to be ignored.
- A drop preview stays under a resting pointer when a render moves the container it is over, as opening a sidebar can.
  A strategy that reads the pointer used to lay out one frame for where the container had been.
- A container whose `scrollRef` is `null`, or a ref with nothing attached, is measured and sized as if the prop were
  left out. `null` used to make a container grow by its own overflow, and detaching the scroller from a ref left one
  with no panes placed. A `Zone` and a `Panel` follow the same rule.
- Panes drawn by a container's `overlay` with no `chrome` can be dropped on where they are, split included, when the
  overlay marks each with `data-node`. A split over one of them is shaded, which `splitPreview` used to leave out.
- A frozen pane left out of `chrome`, or out of a preset's children, no longer cuts the seams that scroll past where
  it would have been.
- Moving a pane with Shift+arrow asks its container's `onChildOrderChange` and the destination's `acceptPolicy` with
  no `<DragProvider>` mounted, as it already did under one. It used to write the store and ignore both.
- A container or `Zone` with `fit` sits in its parent as it does without it. `float`, `clear`, `position` and
  its insets, and transforms in its `style` now go on the frame `fit` adds. On the box inside it they did nothing or
  replaced the fitted scale. A logical margin opens on the side the container's
  own `direction` and `writing-mode` give it, a class's included.
- A `transform`, `rotate` or `scale` in the `style` of a container shown at a `view` applies around the view. A
  `transform` used to replace the pan and zoom.
- A `<Workspace>` seam takes up new size limits as soon as a container inside one of its roots mounts, unmounts, or
  changes strategy registry. The handle used to keep the old range while a drag was held to the new one.
- A workspace zoomed while it is hidden by `display: none`, or as it is shown, keeps its height. It used to remember
  the empty box and collapse. Its footprint is also measured again when the store, or the zoomed root, is replaced.
- A `<Workspace>` seam follows a clip that changes under any attribute, such as a `[data-covered]` rule, or that
  arrives by a CSS transition or animation. The handle used to stay active over the clipped part.
- Dragging a `<Workspace>` seam resizes a root along the seam only. A root sized by `inlineSize` or `blockSize` in its
  `style` ignored the drag, and a content-box root with padding shrank on its other axis. The root keeps its own
  `box-sizing` instead of turning `border-box`.
- A `startPointerSession` canceled by a new press, a lost button, a blur, or `pointercancel` no longer hands
  a later press’s release to a callback passed to `end(afterRelease)` inside `cancel`. Only a cancel by
  Escape or a lost capture leaves a release to wait for.
- A drag or pointer session begun with only `pointerType`, as `tryBegin(id, { pointerType: 'mouse' })`
  allows, no longer ends, moves, or cancels on another type of pointer. Lifting a finger from a touchscreen
  used to drop a mouse drag there.
- `startPointerSession` follows the button that started the press, read from its new optional `button`, so a
  right- or middle-button `PointerEvent` can drive a drag. It used to cancel such a press on its first move
  or its release.
- A pointer session that moves its capture from inside a closed shadow root to the root’s host keeps going.
  It used to cancel with `lost pointer capture` although the host held it.
- Turning `dnd` tracing off and on again during a drag logs the current overlap decision, even where no
  pointer sample arrived while it was off.
- A grid split given both `cols` and a different `config.cols` traces which one it ignored. `config` is
  merged over the split’s own keys, so `config.cols` still wins, and the `cols` doc comment now says so.
- Splitting or wrapping a pane sized by its content keeps the slot it was drawn in without
  `strict.naturalSizes`: the size the host measured is used. A turned pane in a row with `crossAlign` used
  to stretch across the whole row.
- With two hosts on one container under different strategies, a drop is accepted by a pane either of them
  draws. The newest host’s strategy used to answer for both.
- In a container with `hints.render: 'flow'`, a pane its host’s `includeChild` refuses no longer takes focus
  or drops, and when closing the focused tab dissolves its group, focus goes to the tab left in the group’s
  place instead of another pane.
- A headless strip answers for its panes as a measured one does. A pane it draws below one pixel takes
  drops, and a pane left out by a zoom, a `maxItems` cap, or another tab in front no longer counts as open
  because a drag widened its collapsed extent.
- A second host mounted on a container no longer makes a pane take drops or focus before its viewport is
  set, where the measured host has no room for that pane.
- What shows is asked again after a host redraws, so focus and drops follow an `includeChild` whose own
  filter changed, and inside `withLocksSuspended`, so they agree with the layout drawn there.
- `shownChildren` receives the `hidden` children its strategy’s `layout` does, through `pageStrategy` and
  `floatingStrategy` too, so a pane an inner strategy draws in a hidden one’s slot takes focus. The input is
  optional; a strategy that ignores it is unaffected.
- A machine’s own subscribers hear changes in the order they were made: focus arriving on one pane before it
  leaves another, and in one sequence when a store takes the machine over, or lets it go, partway through a
  delivery. Subscribers of a machine no store owns that keep answering each other stop with `event-loop`
  after 1,000 responses instead of hanging.
- A gesture or an undo that another store’s `event-loop` error rolled back ends as a cancel, and history
  keeps its position. It used to report `commit`, or move the cursor, for a change that had been taken back.
- Registering a record read from a throttled store uses the pane’s live state. One since destroyed is
  refused with `register-destroyed`; it used to register as visible for good, refusing every `showNode` and
  `hideNode`.
- With a focus dwell configured, the caret no longer jumps back to the pane whose focus is still published after the
  user has moved to another.
- A group whose only child was just shown, or a pane that a hidden or shrunk sibling makes room for, is no longer
  judged by its last drawing, which could drop the announcement of a pane moved into it.
- F6 pressed inside a pane's content leaves that pane, as it does from the pane itself, even while a newer selection
  is still waiting to be published.
- Focus entering a widget that stops its own focus events from bubbling still selects the pane around it.
- The Tab stop leaves a portaled pane whose mount is moved out of the slot that was showing it.
- The Tab stop no longer sits on a pane hidden by something the DOM does not report: a CSS effect partway through, a
  `:checked` rule driven from outside the layout, a shadow root attached around a mounted pane, or a layout moved
  between shadow trees. Pressing Tab checks again before the browser moves the caret; the key itself is left alone.

### Changed

- In a container that CSS lays out, a drop in blank space picks its seam from the panes' boxes alone. On a pane, and
  in the declared gap between two lines, nothing changes. Wider space between lines (stretched lines, margins)
  goes to the nearer line, and anywhere past the last line's panes is the end.
- A `<Provider>` or `<Root>` of another store, nested inside a `<DragProvider>`, needs its own `<DragProvider>`.
  A handle there used to drag the outer store's pane when both stores had one with the same id. The outer
  `<FocusProvider>`'s tab stop no longer reaches into it either. See
  [Breaking changes](README.md#breaking-changes).
- Canceling a drag of a seam, a resize handle, or a desktop window, by Escape or a lost pointer, puts back
  everything the drag wrote: pane sizes, a window's position, a grid's `tracks`, a workspace root's size. It
  used to leave them where the drag had got to. A value your app changed during the drag is kept. Arrow keys
  are unaffected: each press is its own finished step.
- During a drag, `getDropIntent`, `getInsertionIndex`, `dropIntent`, and `cellAt` on the hovered target
  run on every frame, not only when the pointer moves. An `acceptPolicy` answer is still kept until the
  planned drop, the store, or the registration changes.
- A drag sample measures only the targets whose box holds the pointer, which takes it from 2.3 ms to
  0.3 ms over 109 targets.
- A custom `dropIntent` on a grid is handed the axis the grid fills along, which the built-in resolver already
  used, instead of always `'y'`. See [Breaking changes](README.md#breaking-changes).

## 3.0.0

### Breaking changes

- Strategy registries require a visible `initialState` hook or a layout that
  accepts unseeded state. See [seeding strategy state](README.md#300--a-stateful-layoutstrategy-must-seed-its-state).

- Strategy hook input IDs are strings, including on strategies with narrower
  result IDs. See [strategy hook inputs](README.md#300--strategy-hook-inputs-accept-all-child-ids).

- Grid strategies return `LayoutDropCell` from `cellAt`. Stored cells and
  reserving drops exclude `flowBefore`. See
  [grid drop targets and stored cells](README.md#300--grid-drop-targets-and-stored-cells).

- The names deprecated in 2.x are gone: `join` and its relatives (now
  `bury`), desktop's `overflow` and `resize`, the `chooseSuccessor` and
  `resolveNavigation` store options, and `hints.order`. See
  [what replaces each](README.md#300--deprecated-names-removed).
- `LayoutItem.meta` carries the node's own `node.meta`. It was a second name for
  `placement`. See
  [the migration note](README.md#300--layoutitemmeta-carries-nodemeta).
- `LayoutStrategy<TState>` requires `initialState` when `TState` excludes
  `undefined`, and `StatefulLayoutStrategy` folds into it. See
  [the migration note](README.md#300--a-stateful-layoutstrategy-must-seed-its-state).
- `focusNode` does nothing for a pane that is hidden, or inside a hidden one, as
  it already did for a destroyed one. Show the pane first. Sending `focus` to its
  machine is taken back, and a snapshot that names a hidden pane as focused loads
  with nothing focused.
- Every store operation commits whole or is undone whole, `transact` included, and
  listeners run only after it commits, in the order the changes were made. A
  listener can change the store freely but can no longer interrupt an operation.
  `threw` on `transaction.end` is gone, and policies may
  not change the store. See the
  [migration table](README.md#300--operations-commit-whole).
- Store placement, metadata, and activity records are read-only in TypeScript.
  Use `patchPlacement` for placement, `setMeta` for metadata, and
  `setActivity` or `patchActivity` for activity. Use `setPinned` or `unpin`
  to change pins. `arrivalPlacement` reserves the `pinned` field.
- `Store.getPinnedIndex` follows the published child order under a throttle.
  `Store.getPinnedIndexTruth` reads the current slot.
- A rehome can send a pane to a tray rescued by another nested binding.
  Cascades preserve destroy locks and reject new children arriving during
  teardown. A departure hook can replace a pane without losing its new slot.
- Batch moves clean up the original source when a departure hook reroutes a
  pane. Landing skips destroyed panes, and moving into a hidden branch hands
  off focus. Reordering within a parent preserves unrelated lifecycle dwell.
- Navigation policies receive `from: NodeId | null` so they can accept or refuse
  F6 and Shift+F6 before a pane has model focus.
- An `acceptPolicy` and `strategy.canAccept` are asked about the tree the drop
  leaves. A stack or split drop shows its new wrapper, with its own id, hints,
  placement, and container state, where the child it wraps used to stand in.
  A strategy's `land` hook also runs while a drag tries a drop, and those writes
  are taken back. See
  [the migration note](README.md#300--accept-policies-see-the-drops-result).
- The `getDropPreview` strategy hook and its `DropPreview` type are removed. A
  drop preview is the strategy's ordinary `layout` over the tree the drop
  leaves, so a custom strategy's preview needs no hook of its own. See
  [the migration note](README.md#300--accept-policies-see-the-drops-result).

- `Store.setHints` accepts a typed `NodeHintsPatch`. Pass a `NodeHints` object
  directly, or set an individual hint to `undefined` to remove it.

- Store tree lookups (`getRoot`, `getAncestors`, `getParent`, and `getChildren`)
  read the published tree. Use the corresponding `*Truth` methods when a
  mutation needs topology that may still be pending publication.
- `Store.getContainerView` uses the published tree. Use
  `Store.getContainerViewTruth` for current settings and order inside mutations.

- CSS-flow Zones keep a placement wrapper around every declarative pane so
  switching to a strategy preserves mounted content. Replace direct-child
  selectors such as `> .windease-panel` and `> .windease-zone` as described in
  the [migration notes](README.md#300--zone-child-wrappers-in-css-flow).
- Store-driven Containers always have a frame div around the element that
  receives `className`. Direct-child selectors must match through that frame.
  See the [migration notes](README.md#300--zone-child-wrappers-in-css-flow).
- TypeScript requires `strategyId` on `Zone` unless `hints.render` is explicitly
  `'flow'`.
- Gesture undo adapters, gesture commits and history restore callbacks must finish
  synchronously and return no value. Undo and redo are unavailable while a history
  transaction is open.
- `transact` and `withLocksSuspended` require synchronous callbacks. Await before
  starting either operation.
- `Machine.state` is read-only. Use `send` to change it.
- [Declarative `Container` props](README.md#300--declarative-container-props) now
  match the props that form uses. Nested presets inherit its `parentId`.
- Preset panes require a strategy before declaring container configuration or
  children. Item templates still accept container defaults for data children.

- `createNode` requires `parentId` when a placement is supplied. Call
  `store.setPinned` after registering a child to hold it at an index.
- Custom strategy affordance handlers return placement patches for the host
  to apply. Controlled placement proposals never appear in store events.
- Machine subscribers receive nested transitions in the order they were
  accepted. A nested `send` returns before its subscribers run.
- A drop preview lays out the tree the drop would leave, as a trial of it
  left it. A preview set by hand on `ContainerHost.setPreview`,
  `useContainerLayout`, or `runStrategyForContainer` runs that trial itself,
  without asking accept policies. `runStrategyForContainer` takes a new
  optional trailing `registry` for the containers a drop creates. See
  [the migration note](README.md#300--accept-policies-see-the-drops-result).

- A turned pane's `minSize` is the floor of the slot it occupies, as the strip
  already laid it out, so a strict `split` compares it, and any `strict.minSize` it saves, with
  the slot. Which strict splits throw `NoSpaceError` changes for turned panes: one whose floor
  does not fit the slot, or passes its own `maxSize`, is now refused, and one whose drawing is
  smaller than a requested floor is now accepted. See
  [a turned pane's floor is its slot's](README.md#300--a-turned-panes-floor-is-its-slots).
- `'moved'` leaves the `reason` of the `focus.successor` event and of
  `SuccessorInput`. The store never sent it: moving a focused pane keeps its focus.
- The `zone` trace category, a deprecated alias for `container`, is removed.
  Enable `container` instead.
- The store's order follows the children declared in a `<Container>`, and their
  `order` props, as it does under a `<Zone>`. Pass the new `sort={preserveStoreOrder}` to keep
  the store's order; `config.reorder` and `config.raise` keep it too. See
  [declarative Container props](README.md#300--declarative-container-props).
- A nested strip or stack is held to what the panes inside it need, so a
  seam outside it, a `<Workspace>` seam, a window edge, and a strict split all stop at
  their limits. A custom strategy joins in with a pure `limits` query. New containers no
  longer copy `minSize` and `maxSize` from a pane. See
  [a container's limits come from its children](README.md#300--a-containers-limits-come-from-its-children).
- `store.setActiveChild(containerId, childId)` now takes exactly
  two arguments. [Tab selection still works under an arrangement lock.](README.md#300--tab-selection-takes-two-arguments)
- Registering a node with a machine owned by a different node ID
  now throws `machine-already-owned`. Create each node's machines independently.
- A strategy says how it arranges its children with `arranges`
  (`'row'`, `'stack'`, or `'grid'`), and the library no longer goes by its id or
  name. Splitting a pane of a row inside a pager or a floating layer now adds to
  that row. See the README's
  [a strategy says how it arranges](README.md#300--a-strategy-says-how-it-arranges).
- A strategy's `renameChild` hook replaces `FloatHook.replace`. A
  strategy that keeps child ids in its state or config implements it, and the
  store calls it whenever a split, a stack, or an unsplit puts one child in
  another's slot. See the README's
  [strategies rename a replaced child](README.md#300--strategies-rename-a-replaced-child).
- `layout.visible`, the part of a container in view in layout
  pixels, replaces `layout.scroll`. `stuckRect`, `frozenPaneRects`, and
  `frozenBands` take it in place of a scroll and a viewport, and
  `toLayoutScroll` is gone. See the README's
  [a point says which space it is in](README.md#300--a-point-says-which-space-it-is-in).
- `ScreenPoint` and `LayoutPoint` replace `Point` and
  `WarpPoint`, and TypeScript refuses one where the other belongs.
  `elementFrame(el)` converts between them.
- `store.truth` replaces the nine `*Truth` reads:
  `store.getNodeTruth(id)` is `store.truth.getNode(id)`. `resolveCollapse`,
  `isEmptyContainer`, `childToLayoutItem`, `getLayoutNodes`, `accessibleName`,
  `chooseSuccessor`, and `destroyBlockedBy` take a `StoreView` rather than the
  store. See the README's
  [one view per computation](README.md#300--one-view-per-computation).
- `placement.pinned` is `true` rather than the index a child
  holds, and `store.getPinnedIndex` reads the index from the child order.
  `node.pinnedChanged` fires only on pinning and unpinning, and snapshots are
  version 6; older versions still load. See the README's
  [a pin is a flag](README.md#300--a-pin-is-a-flag).
- `startPointerSession` replaces `watchRelease` and
  `cancelOnEscape`. Seams, reveal handles, and drag grips all follow their
  press through it, so they end on the same conditions. Seam drags now cancel
  when the window blurs or its page goes away, and seams and reveals release
  when a mouse chord lets the primary button go. See the README's
  [one pointer session](README.md#300--one-pointer-session).

### Added

- A `dropIntent` callback on a `drop.cell` grid now receives `cell`: the cell under the point the
  dragged pane fits, `undefined` over an occupied or clipping cell, or `null` where it drops by
  insertion. The callback can keep cell drops and decide what an occupied cell means, where before
  it replaced cell drops entirely.

- `storeOrderCommit(commit)` declares an `onChildOrderChange` / `registerOrderControl` commit that
  writes only through the store. A drag runs a declared commit inside each hover's trial, so the
  preview draws the order and placements it will commit rather than the order it proposed.

- `new Store({ strategies })` names the store's strategies wherever no mounted host does: before the first mount, after a snapshot restore, and in headless code. A `stackNodes` or `splitInto` on a floated pane of a restored store now keeps the pane's slot. Every part of the library resolves a container's strategy in one order, so a flow-rendered container has no strategy anywhere, and a keyboard move commits with the registry its check used. See [Hydrating in place](README.md#hydrating-in-place).

- Controlled cross-parent drops include the settled destination order in
  `ChildOrderChange.toOrder`, even when only the source is controlled.
- Controlled grid destinations receive cross-parent cell drops through their
  order callback. Apply the optional `ChildOrderChange.cell` with the new order.

- Custom drop resolvers receive `descending` for reversed screen axes. Pass it
  to `resolveDropIntent` to keep insertion seams aligned in mirrored layouts.

- `MoveOptions.arrivalPlacement` lets a move write destination placement before
  the destination strategy runs its arrival hook. Cell drops use it to publish
  the destination cell alongside the move. `reorderInParent` applies it too.

- Grid layouts accept `flow: 'column'` to fill down each column before moving
  right. The Windows 8 Start screen story uses it with four fixed rows.

- `Store.removeContainer` removes an empty node's container capability, and
  `Store.setKind` updates its kind. Panels use the first when their `container`
  prop is removed, and a Zone's `kind` prop updates its store record.
- `<Zone>` accepts `allowsPinning`, `autoPrune`, and `autoUnsplit`.
  `<Panel kind>` sets the registered kind used by drop policies and chrome.

- **`Gesture` and `useGesture` are public**, so a seam drawn by a function
  passed to `affordances` runs the same drag lifecycle as the built-in handle:
  begin under a lock check, arm a target, then commit as one undo step or
  cancel. `watchRelease` and `cancelOnEscape`, the window bindings the
  built-in handles use, are exported beside them, and the renderer's args
  carry `onArm`, which marks the armed pane `data-bury-armed`. The **Custom seam** story
  closes a pane with a seam the story draws itself. See the README's
  "Drawing your own seam".

- `GeometrySource` gains an optional `isCurrent(id, view)`, which says whether a pane was
  measured from the arrangement being asked about. `useGeometrySource()` reports it.
- A stack takes `fallback: 'recent'`, which shows the tab shown before the
  active one when that closes, is hidden or moves out. The order starts empty in
  a restored stack, which until then shows its first tab. `fromDockview` sets
  it.
- `shownRect(layout, id)` is where a child shows now, its sticky inset applied;
  `restingPoint` takes a point over it back to its placement; and `drawnSize`
  is the size a turned child is drawn at.
- `store.truth` and `store.published` are the store's two trees as `StoreView`s:
  everything read from one view describes the same moment, which matters only
  under a `throttle`.
- Custom drop callbacks can tune the built-in resolver's bands while keeping
  wrapped tracks and visible insertion indices. A split resolved by a
  container with `splitPreview="none"` suppresses the shade and layout
  preview in nested destinations.
- Store events retain delivery order. The new `container.autoPruneChanged`
  and `container.autoUnsplitChanged` events report `{ id, from, to }` and
  refresh synchronous layouts.
- Host layouts expose rectangle channel definitions. Split previews refresh
  when nested strategy options change.
- `<Container pointer="panes">` keeps feeding the pointer to the layout while it is on
  a pane drawn past the container's box, so a magnified card stays up under it.
  `ContainerHost.observePointer(el, { over: 'panes' })` is the same without React.
  Plain `pointer` still stops at the box.

### Changed

- A drop in the middle of a stack's shown pane joins the stack. Only its outer quarter hands the
  drop to an enclosing split, so a split band belonging to a distant ancestor, such as the bottom
  quarter of a column the stack sits at the foot of, no longer takes the whole pane. Which way such
  a drop went used to depend on what the previous hover's preview had drawn.

- The Pixel home screen preset reorders an icon dropped onto another icon: the occupied cell is a
  seam before or after that icon, the preview shows the icons reflowing, and the drop deals them
  over their cells. An arrival, or a widget, is still refused over an occupied cell.

- A strip seam's limits are now where its own drag takes it. Home and End land a seam exactly on
  its `aria-valuemin` and `aria-valuemax` under every resize mode, `justify`, `overflowMode`, and
  `step`; a seam beside a resize-locked pane no longer advertises travel its drag refuses; and a
  drag that would move a seam against the pointer, past its limit, or not at all now writes
  nothing, or stops on the limit.

- A touch counts as a container's `pointer` once it moves, not when the finger lands, so a tap
  no longer reshapes the layout under the finger before its click lands.

- Floating window and drag-band `rect.z` values now increase in window order.
  Top-layer windows stay above all ordinary windows.
- Sparse grid resize checks skip fully empty rows below the occupied cells.
- React presets keep their panes mounted across Zone layout mode changes,
  reconcile strategy changes, and apply deferred pins when a parent unlocks.
- Preset focus geometry follows moving and scrolling containers and excludes
  withheld and unrendered panes. React node hooks also support server rendering.
- Imperative Zone children report their natural sizes and disappear under the
  drag overlay, just like declarative panes.
- Presets retain pane content when fit or content sizing is enabled. Panels
  can become containers on an existing mount, and memoized siblings keep
  their declared order.
- Zone titles render with the default preset. Preset panes can raise on click,
  show their current accessible names, and draw at their declared rotation.
  Imperative Zone panes participate in keyboard focus.

- Document which prefixes an inner strategy can refuse during flowed pagination.
- The React rehome prop documentation clarifies that empty containers are valid destinations.
- The grid documentation explains how minimum sizes apply when only one cell dimension is fixed.
- Inactive tabs without a configured tear size now float at the stack body size when available.
- Shift+Arrow no longer reorders panes inside a placed Zone or Panel whose JSX,
  or whose `sort`, sets their order. It already left a flow Zone's order alone,
  and now does so after the Zone's element is replaced too. Set
  `config.reorder`, `config.raise` or `sort={preserveStoreOrder}` to let users
  reorder.
- A strip made by a split drop in a container with `allowsPinning: false` takes
  no pins either, and a stack made by `drop.wrap` or `store.stackNodes` adds its
  tab band to the `hints.minSize` it copies. Such panes stop shrinking sooner,
  by the height of the band. `store.splitInto` called directly is unchanged.
- `fromDockview` places a grid that is a single group in a branch, so its tabs
  can be split to an edge, and throws on a save with `floatingGroups` or
  `popoutGroups`, which loaded with those groups missing.
- `fromGoldenLayout` gives a nested row or column room for the minimum sizes
  inside it, removes one whose last tab leaves, and places a root that is a
  stack or component in a row, so its tabs can be split to an edge. The root
  node of such a preset is now that row.
- A strip seam or desktop window drag is measured from where it was pressed. Past
  a bound it waits for the pointer to come back, where it used to turn around at
  once, and a host that refuses or rounds `onPlacementChange` is handed the whole
  drag rather than the last move. A drag event you dispatch yourself with
  `payload.point` now puts an unstepped strip seam there, less
  `payload.grabOffset`. See the README's
  [Dispatching a seam drag yourself](README.md#dispatching-a-seam-drag-yourself).
- `HostPreview` describes host requests, and `LayoutPreview` describes strategy
  input. Split previews preserve sticky offsets and visual channels. Landing
  trials refresh when the measurements their hooks read change.
- Desktop title-band and corner-resize handles have `role="application"` instead of
  `role="button"`: they answer to arrow keys, and activating one did nothing. A test that
  finds one with `getByRole('button')` needs the new role.

### Fixed

- A stepped strip's rounding no longer resizes a resize-locked pane.

- A strip seam measures its limits when `bounds` is first read, so a layout run for a drop preview
  or a drag's own dispatch no longer pays for them.

- Size grid columns from admitted panes when the item cap rejects an explicit cell.

- Use the originating view’s layout for arrow navigation and keyboard moves when multiple views render one container.

- Keep newly drawn headless strategies out of focus calculations for earlier arrangements.

- Report the settled destination when a landing hook redirects a controlled drop, and refuse landings that would bypass a controlled order callback.

- Skip floating layout during drag eligibility checks that only need to know which panes survive a drop.

- Check the remaining contents of a split target when strict `splitInto` extracts one of its descendants.

- A `pointer` container whose layout moves its own element, such as a swelled hand with an
  overflow margin, no longer freezes the page when the pointer rests over it. The pointer is
  re-read when the element moves under it by half a pixel or more, not on every sub-pixel step.

- Compare move and reorder announcements against earlier layout settings and pane placements.

- Announce positions when a current headless layout supersedes an old measurement or the geometry source has only partial frame information.

- Initialize wrapper layout state when selecting a tab on another page.

- Keep nested desktop raise settings scoped to the panes stacked by that desktop.

- Preserve desktop icon stacking through Warp wrappers.

- Let keyboard navigation enter visible groups whose placement measurement is stale.

- Give drop admission the measured slot size that split and stack previews already use for content-sized wrappers.

- Use the dragging view’s pane measurement for drop admission and previews when a container has multiple views.

- Keep repeated drag admission checks bounded when collapse policies refer to each other.

- Start dragging a newly spawned pane after its store transaction returns. A pending registration cannot start a drag.

- Keep an ancestor’s drop policy from overriding the strategy of a nested destination.

- Check the arriving pane, its measurement, and the original strategy state when a pointer or keyboard insert dissolves its destination.

- Avoid repeated floating layout work during steady drag admission.

- Preserve the floating position of a headless split incumbent when its strategy comes from the drag engine lookup.

- Refuse split and new stack drops onto panes withheld by their layout.

- Refresh stationary drop previews when the target’s registration changes their geometry.

- Let drag autoscroll reach a fractional edge when the reported scroll extent rounds short.

- Follow overflow clip padding and margins through rotated and reflected drop targets.

- Preserve row seam reach across changes in which grid rows fit.

- Keep grid separators grabbable between adjacent double-sticky panes.

- Keep overlapping frozen grid tracks inside the viewport and align their seams with spanning panes.

- Honor resize locks on panes spanning a resized pixel track, including overlapping spans.

- Enforce the grid drag minimum when a seam changes an undersized track.

- Bound grid pixel seam travel by the visible tracks and expose scrollable outer seams.

- Refuse incoming explicit grid cells that collide with a resident reservation.

- Keep strict grid cell previews, compact hit testing, and visible resident placement in agreement.

- Generated wrapper IDs skip the other wrapper’s custom ID when splitting a pane into a new group.

- Flow drops detect inline insertion seams in wrapping rows after a full-width heading.

- A window transferred to a desktop retains its floating placement when the desktop’s inner stack does not receive it.

- Docking a minimized window releases its retained float placement and restores its prior preferred size.

- Containers already over capacity can stack or split their own children.

- Nested drag targets keep their own insertion intent when resolvers reuse an intent object.

- Headless drag and drop uses the drawing strategy for stack placement, floating and docking.

- Drag previews show the settled insertion seam through deferred layout updates and omit it when the drop lands outside the hovered container.

- Collapse policies receive the evaluated parent's strategy and config as
  `CollapseInput.parent`, including prospective splits.

- Headless hosts can use `frozenPaneRects` with `clipUnderBands` to keep
  exposed seam segments between individually frozen panes.
- Stacking recognizes stacks registered under aliases and rechecks the
  destination during release. Stack wraps retain explicit tab selections.
- Splits reject destroyed wrap targets and check the sizes that docking
  restores. Replacement slots inherit tab selection and zoom through
  aliased or wrapped strategies.

- Moving declarative options between flat and nested wrappers preserves live
  track sizes. Headless callers can supply the wrapper's `ReconcileInnerOptions`
  to `reconcileContainerConfig`.
- Strict splits use the proposed parent for collapse, allow held pane tracks,
  and check the live wrapper before changing selection or moving panes.
- Drop previews refresh a promoted pane’s geometry and collapsed extent
  when its hints or drag acceptance change.

- A store listener registered before a container's host reads the new layout from
  it, not the one before the change. `ContainerHost.subscribe` listeners hear of
  a store change after the store's own listeners.
- Drag offers refresh when a resolver changes and refuse a target that loses
  geometry during release. Flow drop seams account for percentage grid gaps,
  flex margins, and reflected custom split edges.
- Shadow-root grips suppress native drags, locked inner grips reserve their
  presses, and canceled releases consume their clicks. Inline touch grips
  and reorder grips follow class-based display changes.
- Split previews keep the body tab selected. Collapse policies read the
  prospective parent, arriving children, and surviving records of a drop.
- Drag scroll listeners discard detached shadow roots when new roots attach.

- Store reorders publish order, pin, and cell together. Reapplying an unchanged
  order avoids redundant publications, and observers keep newer placement
  and pin edits.
- Stack fallback and drop selection use the options and children forwarded by
  the host, including stacks nested inside floating layouts.
- Pane moves hold their release phase until the Store validates the sources
  and destination. Deferred group cleanup only promotes the survivor it
  identified during removal.
- Canceling an in-progress turn reports the restored angle even when the same
  edit changes another hint.
- Strip seams honor resize locks on visible panes in nested strips. Unlocking a
  pane also releases its inherited restriction on the outer seam after a
  legacy snapshot migration.
- Throttled stores publish linked moves and focus handoffs together during
  hydration. Published pin changes retain withheld child order, and root IDs
  follow the current published membership.
- Notify, dwell, and stagger deadlines coexist when subscribers write during
  publication. Mutually dependent registration groups publish together, and
  forced drains cancel timers regardless of the clock's handle type.
- Drop hit testing respects zero-area targets, overlapping shadow trees, and
  resolver refusals for tears. Insertion previews account for hidden panes
  promoted during group cleanup.
- Stack and split drops recheck docking and wrapper eligibility after host
  callbacks. A drop refuses to dissolve its own controlled destination.
- A newly mounted hidden tab applies fallback after its siblings become
  visible. Generated preset JSX preserves pin slots, shown and zoomed panes,
  configured controls, and the displayed viewport. Initial focus is
  validated before mounting and can change without remounting the layout.
- Float transfers use current host measurements and sizes. Wrapping respects
  reset floating state, and docking only restores a size it still owns.

- Responsive reorder grips recalculate their touch-action box when their
  display changes on resize.
- Placed panes preserve fractional depth order. Split shades keep the paint
  position of their pane and fall back to the destination when layout preview
  cannot draw the split.
- Floating panes can drop into a grid wrapper with strict cell fitting.
  A strategy's `cellAt` can return `null` to fall through to ordinary insertion.
- Each tilted grid divider has one keyboard tab stop across its visual row segments.
  Custom affordance renderers receive their segment’s `tabStop` flag.
- Where two drop targets at the same depth overlap, such as two container
  windows on a desktop, a drop goes to the one drawn on top instead of the one
  registered first. `DragEngineOptions` gains an optional `topmost(ids, point)`
  for a host that is not `DragController` to answer the same tie.
- Drag targets use geometry from the pointer's document, reject hits outside
  paint-containment clips, and release a standalone drag on window blur.
  Hidden targets stop edge scrolling.

- Assigned pagers check capacity on the current child's own page during a
  reorder. The strategy `canAccept` context includes an optional `reorder` flag.
  Wrap previews account for floating size and placement, resize locks, and
  controlled outer orders. Collapse policies evaluate tear admission at the
  current pointer.
- Tear previews and commits use measured content extents. Drop acceptance
  callbacks receive read-only layout inputs.
- Keyboard move previews account for source-group pruning. Pending moves expire
  when source order, pin routing, or pane visibility changes.
- Strategy config changes preserve independently resized tracks. Wrapper
  projections distinguish temporary slots from similarly named departing panes.
- Layout hosts use default strategy options when a container holds a scalar
  config and report the mismatch once per config change.
- Reordering a pinned
  grid pane and clearing its cell undo together. Reasserting a pin keeps
  notifications for the rest of the reorder.
- Stack tabs retain explicit selections made during registration, wrapping,
  and move claiming. Automatic fallback handles tabs removed while hiding,
  a source that becomes a stack during a batch move, and splits that should
  become the newly selected tab.

- In a flow container whose config sets `raise`, a raise no longer moves the
  pane to the end of `childOrder`; it writes the pane's placement `rank`, and
  the pane's `z-index` comes from that. `childOrder` stays the on-screen order,
  so a drop at the seam before a raised pane, after the last pane, or into the
  last slot now reorders as drawn, and a reloaded snapshot paints the row as it
  was. A flow raise emits `node.placementChanged` instead of `node.reordered`.
  Placed containers raise as before. `<Container>`, Zone and Panel number
  that `z-index` from 0 over the visible panes alone.

- Keyboard navigation excludes withheld workspace roots and reads geometry
  from the renderer that owns a pane. Offscreen content probes preserve the
  pane's wrapping width.
- Themed duel-board spells avoid ongoing effects, and rules about a card's own
  attack or defense appear only on units.

- Throttled stores keep published child order and pins consistent across staggered
  registration and hydration, honor the notify window for subscriber edits, and
  publish large grouped removals without repeatedly scanning the same group.

- A pane sized by its content's width (`sizing.w: 'content'`) now wraps its
  text at the width layout gives it, under a `maxSize` cap or after a gutter
  drag, instead of drawing one unwrapped line past its edge; its measured height
  is the wrapped height. The measurement box no longer carries
  `.windease-measure--w`. `ContainerHost.observeNatural` takes an optional
  `{ width: 'max-content' }` (`NaturalOptions`) to report the unwrapped width
  from a box that wraps.

- React drag previews follow the displayed panes during delayed publication and
  read current layout order. Wrapped and right-to-left flow tracks use the CSS
  insertion axis and direction. A new pointer drag samples the drop target as
  soon as it starts, and the default cursor indicates rejected drops.
- Pending touch holds leave unrelated context menus and editor gestures alone.
- `windease/react` declares React DOM as an optional peer alongside React.
  A held grip releases the gesture if its pane moves to another parent.
- React drop targets follow CSS grid and flex tracks, keep custom insertion
  order stable during previews, and route sticky and reflected drops to the
  pane or edge the pointer reached. Empty stacks report the incoming tab band.
- Locked grips leave touch scrolling available. Pending reorder presses check
  that their grip is still eligible, and canceled drags suppress their release
  click even after a pause or while another mouse button is held.
- Workspace seams remain usable at a zero-size floor. Reveal handles use a
  visible anchor and ignore locks on neighbors that no longer share the edge.
- SVG drop coordinates follow their viewport transform. Rotated flow previews
  and workspace measurements use the pane’s original box, and initial viewport
  fitting preserves fractional dimensions.
- The frozen `IDENTITY_VIEW` constant is typed as read-only.
- Workspace resize handles respect clipping ancestors and cancel held gestures
  when the seam changes its sizing target or axis. Keyboard focus keeps a Tab
  entry when the selected pane's wrapper disappears and leaves shadow-hosted
  editors in charge of their arrow keys.
- Zoomed scroll frames preserve flex and grid placement, authored sizes, and
  border offsets. Registry updates keep hook-owned views, and scroll origin
  compensation follows inherited writing modes and resized scrollers. A
  rebound scroller keeps its previous compensation.
- Zoomed workspace roots clear their original grid area. Inline reorder grips
  can claim touch drags, and the last resize sample paints without a transition.
- Unmounted presets cascade when their rehome destination is destroyed, and
  waiting children mount after their parent is promoted through the Store.
- Nested presets rehome surviving panes during ancestor teardown. An explicit
  child can keep its component when its old parent unmounts. When separately
  rendered panes name a rehoming Zone with `parentId`, removing a pane and
  automatically unsplitting the Zone are separate undo steps. React can still
  remove the Zone later in the same commit.
- Retained presets recover before child layout effects read the Store and keep
  ownership across in-place snapshot restores. Registration listeners see
  declared locks, and separately rendered panes unmounted with a rehoming Zone
  are removed before surviving panes move.
- Pointer hit testing and split previews follow individual boxes of wrapped
  text, and collapsed axes retain inherited CSS zoom.
- Layout hooks accept viewport and pointer elements from callback refs after
  mount. Zoomed scroll frames include CSS margins, and drop previews follow
  the pointer when an ancestor scrolls during a drag.
- Drop targets follow replacement elements and preserve registration priority
  as callbacks change. Imperative iframe drags render their overlay in the
  correct document, and nested stacks keep the selected tab during an outer
  preview.

- Strip seam drags stop when the next panes cannot give up width, snap to
  the nearest stepped position in overlap rows, and preserve content-sized
  siblings that did not resize. Scroll panes with no maximum can grow past
  the viewport.
- Strip seam bounds stop before an unplaced pane would replace a displayed one.
- Stepped Strip layouts distribute spare whole cells among the leading flexible
  panes and put the final partial cell at the end of the run.
- Grid seam handles stay aligned with visible tracks and clamp spans to places
  the pane can reach. Compact grid previews check the span at its landing row.
  Shelf packing favors an upright item on the next shelf when rotating it
  would make the current shelf too tall.
- Neighbor seam drags and keyboard controls stop before an intervening range
  would withhold a pane, even when the pane can be stored at zero width farther on.
- Warped seams measure pointer overshoot in rendered pixels. Swelled tab bands
  stay beside the pane, and warp preserves a custom strategy's config validation.
- Desktop resize padding stays outside the title drag slot. Grid ignores an
  inactive maximum track count when checking capacity options.

- Strips keep rotated pane sizing through upright, report overflow from
  negative gaps, and keep proportional panes free of fixed toolbar defaults.
- Unplaced strips admit panes within the pixel tolerance and refuse drag
  previews whose source is withheld. Strip drag and step sizing follow the
  published limits, including full end-aligned overlap rows.
- Assigned pages preserve drop order and keep reordered panes on their own
  page. Flowed pages preview the page count consistently and forward arrivals
  before measurement. Page bars no longer add scroll space they already occupy.
- Nested pagers preserve the outer assigned page and apply flowed page bounds
  to wrapped layouts. Focus succession skips tiles on withheld flowed pages.
- Bounded justified galleries preserve the row height band when it fits and
  apply the ragged-row rule to the final visible row. Pocketed packers retain
  rotation channels when empty, and nested wrappers report ignored flat options.
- Container hosts refresh pointer and turn geometry during scrolling and
  animation, use live page membership for commands and published geometry
  for cell targeting, and clear drag previews on teardown. Content sizing
  tracks changes to pane chrome.

- Desktop order and focus raises honor live placement owners. Affordances
  that change placement and state keep both writes together. Stationary
  pointers follow ancestor scroll and zoom, and cross-host previews follow
  changes to the source pane’s measurements.
- Container hosts reproject a stationary pointer after a view change, publish
  immutable scroll offsets, and expose grid cell displacement priority.
- Grid previews account for departing groups and refresh when displacement
  priorities or ancestor locks change. CSS flow keeps dormant strategy commands
  and arrival hooks inactive.
- Seam resizes use live layout inputs.

- Split-drop previews use the geometry of the configured incoming wrapper.

- The `dnd` trace logs each drop refusal (`checkAccept …: REJECT`) once per
  drag for each target and reason, rather than on every pointer sample.
- Drops recheck live container policies, page assignment, and hidden panes.
  Automatic group removal respects controlled ancestor orders. Composite
  split drops finish filling the wrapper under the permission decision made
  before the split.

- Strict splits keep the parent strip’s sizing mode when checking pane floors.
  They account for overlap, step rounding, and panes that collapse or are
  hidden.

- Sending focus or hide events directly to a registered node's machines now keeps the Store's focused pane and active tab in sync.

- Directional keyboard moves ask controlled order owners to commit.
  Move plans report the landing index after pins and become inert if the
  destination they previewed changes. Repeated keys wait for published order.
- Keyboard moves respect controlled departure and the live sibling order
  policy. Deferred moves expire if the source or navigation target is hidden.
- Moving a node settles a pending transit state before releasing it and emits
  only accepted Store transit transitions.
- The first declaration of grid tracks preserves live widths on axes it omits.
- Fast drop previews receive the hidden child slots used by regular layout.
- Keyboard navigation uses the layout's collapsed state. Full-sized empty
  panes stay reachable when a grid keeps their shared tracks open. Custom
  hosts can supply the optional `GeometrySource.isCollapsed` method.
- Custom hosts can report a withheld pane with `GeometrySource.isPlaced`.
  Keyboard navigation skips its subtree while descendant measurements clear.
- Insert previews clear the source’s old grid cell, retain a survivor’s
  new page after a group dissolves, and avoid drawing a drop in a destination
  that will disappear.
- Workspace seams track visible overflow, and keyboard focus stays aligned
  with scrolled panes, nested frames, and open shadow roots.
- Workspace seams keep the pane's measured resize width and height when a
  scrolling frame clips the handle. Focus geometry stays separate for nested
  stores sharing a geometry provider.
- Keyboard reveal retains focus until the revealed pane mounts. Focus cycling
  skips unavailable panes, and resize press targets respect page bars,
  reflected frames, and collapsed workspace bounds.
- View geometry measures subpixel boxes and projects CSS-collapsed axes at
  zero extent.
- Overflow-origin corrections apply immediately inside smooth scrollers.
  Retained JSX panels reattach when their parent returns through the Store.
- Directional focus uses the attached layout's strategy and filtered children.
  Rectangle-only navigation follows published visibility and keeps drag-opened
  panes reachable. Focus succession skips unplaced and subpixel panes, and
  deferred move announcements follow visible destinations as geometry catches up.
- Published focus geometry follows nested scrolling, resize, client insets,
  and Suspense visibility. A second renderer can update focus eligibility.
- `useChildren` keeps the committed array stable during a suspended parent switch.
- Duel boards keep their seeded card deal when mana displays are reordered,
  use the intended nonland mix, and print the Aura type and costs they apply.
- Focus succession stays on the active page in assigned page layouts. A
  strategy can report visible children with optional `shownChildren`.
- Focus succession skips panes beyond the Strip viewport, and move
  announcements use the destination’s settled tab and page.
- Direct lifecycle destruction updates throttled Store views. Transit
  snapshots taken during a move contain a consistent parent and child order.
- Migrating saved nested splits preserves the resize locks seen by outer seams.
- Throttled Stores capture their policy at construction and measure dwell
  against a clock that keeps running through wall-clock corrections.
- Workspace seams respect mounted roots, initial size limits, and live
  resize locks when releasing an armed hide. Geometry uses the CSS rotate
  longhand and measures ordinary inline elements at their laid-out size.
- Focus succession skips unplaced grid panes and collapsed strip rails.
  Keyboard navigation honors CSS flow and pending visibility changes.
  Move announcements skip round trips and count newly placed siblings.
- Raising a cascading Desktop pane keeps existing window positions.
  Workspace seams resize scaled roots in layout units. Overlapping reveal
  handles keep a pointer target, and keyboard reveal focuses the active tab.
- Raising Desktop windows preserves a cascade position with only one saved
  coordinate. Raising a tile keeps neighboring panes in the tiled layout.
- Grid previews and drops share the same pin and hidden-gap rules. Gesture
  delivery drops stale previews and preserves equivalent reentrant offers.
- Strict splits validate each pane's constraints against its actual slot.
- Nested lifecycle transitions update the Store within the transaction that
  sends them.

- Batch moves apply `arrivalPlacement` to every moved pane before arrival
  hooks run. Supplying a cell places every pane in the batch on that cell.
- Moves and reorders report the live slots and settle destination pins
  before listeners run.
- Stack fallback follows the visible selection when the configured tab is
  stale.
  Rejected wrappers leave the prior selection intact.
- Automatic unsplit keeps the surviving pane in its group when the parent
  that would receive it has been destroyed.
- Container state writes expire when the installed strategy changes.
- Focus-triggered raises keep the selected pane visible.
- Unsplit restores a survivor’s inherited slot and pin before publication.
- Stacking into an existing stack revalidates the source, and a failed
  animation frame leaves any newer turn frame in place.
- Drop policies receive the committed wrapper order, held pin indexes, and
  retained cells. Redirected drops respect both containers' acceptance rules.
- Drag release rejects stale target registrations and contains late strategy
  and geometry errors. Hidden panes cannot claim a drag.
- Hidden drop targets yield overlapping surfaces, wrappers expose inherited
  sizing to drop policies, and tears recheck acceptance before moving a tab.
- Docking rechecks admission.
  A failing controlled-order callback leaves the drop cleanly cancelled.
- Controlled drops report the child order after pruning or unsplitting groups.
  A registered drop intent resolver controls whether the drop uses a seam.
- Drop previews and acceptance keep locked groups in place and give lifted
  panes the same placement as the committed unsplit. Strict cell drops refuse
  panes whose requested span exceeds the destination grid.
- Split previews keep the committed sibling order and held pins, preserve
  measured content, and restore the docked size of a floated pane inside the
  split. Filtered panes stay out of reorder previews.
- Pointer release handles stopped events, canceled gestures preserve redo
  when permission was already revoked, and a history equality callback can
  start a transaction before the pending snapshot is written.
- Wrappers preserve pinned sibling order and the slot between unpinned
  siblings. Strict splits preserve the target’s measured width and transfer
  an implicitly selected tab to its replacement.
- Wrapping a floating pane leaves a newly installed strategy’s state alone.

- Tear and dock validate live strategy installations and use current content
  measurements and sizes. Same-parent docking retains the floating position.
  Wrapping preserves slots stored entirely in strategy state.
- Packing test helpers isolate inputs, catch skipped or reordered items, and
  compare snapshots of results. Direct resize fixtures validate every patch
  before applying any of them.
- Floating arrivals preserve edits made during transit. A destination strategy
  change leaves the pane with its existing size and without stale float keys.
  Floating wrappers retain the replacement slot and explicit tear size.
- Collapse policies read the projected child order. Drops preserve controlled
  ancestors, and strict grid drops require a fitting cell for existing panes.
- Wraps preserve explicitly selected tabs and discard invalid provisional
  groups before moving panes.
- Split docks size a new tab wrapper from the pane's restored docked hints.
- Floating and docking recheck current container state and use measured items
  when seeding placement. Docking carries a newer explicit resize with the pane.
- Docking clears saved positions even when the source is arrange-locked.

- Desktop windows sit above the icon layer's resize handles. Window
  `rect.z` starts at 2 or higher when the desktop passes through icon handles.
- Desktop resizes preserve move-locked cascade positions. Title drags honor
  current move permissions, and depth controls leave shelf icons in place.
- A destroyed container rejects new child registrations.
- DesktopConfig and FloatingConfig accept nested options for their wrapped strategies.
- Declarative config changes preserve removed wrapper settings and detect
  changed regular expressions. Strategy reducers receive their declared
  affordance metadata type.
- Stack tab models leave their tabs unselected while previewing an incoming panel.
- Dragging a floating tab into a tear-enabled stack with `onChildOrderChange`
  is refused because docking also restores the tab's size and placement.
- Floating a pane into a new container preserves the destination cell supplied
  by its floating strategy.

- Strip seam drags leave resize-locked panes at their rendered extent, keep
  proportional shares, and assign step remainders to the pane that stores them.
- Zoom leaves collapsed Strip and Stack children in the regular layout.
  Coincident Strip seams each retain their own pointer target.
- Seam hides take effect before placement owners receive restored sizes.
- Grid drops can use a free cell beside a non-compact cell collision.
- Hiding a pane with a seam restores temporary size holds on resize-locked
  neighbors. Custom hosts can pass the optional hold set to `commitBury`.
- Drop targets stay active when their parent displays them at full size.
  Empty panes keep their collapsed extent until their removal publishes.
- Container config accepts `reorder: false` to override inherited reordering.

- React bindings recover when a retained pane changes parents, preserve declared
  order when siblings are memoized, and apply parent arrange locks before
  pinning children. A Zone still rehomes survivors when an explicitly parented
  pane unmounts before it.
- Fitted containers update before paint. Zoomed-out scroll surfaces end at
  their rendered content, authored logical margins keep control of the scroll
  origin, and turned collapsed panes clip their contents.
- Zoomed workspace roots overlay the rest of the workspace even when the host
  styles the normal root position. Custom seam renderers can report active
  pointer drags through `onActive` so panes suspend settle animations.
- Zoomed roots clear authored logical size limits. Scroll compensation follows
  both writing-mode axes, and declared grandchildren wait for locked panel promotion.
- Container previews honor pinned slots, update when a source hides or its
  group changes, and carry incoming content sizes and collapse extents.
- Stack and split drops recheck acceptance and destination identity before
  wrapping. A structural dock releases the source float once. Split wrappers
  use the current destination settings, and controlled drops report settled
  positions and send promoted panes to only one owner.
- Drop hit testing skips hidden subtrees and nodes that lost their container.
  A replacement target resolver keeps its own hover. Refusal traces are
  deduplicated per drag.
- Midpoint insertion requires bounds for the chosen axis. Full rectangles
  still support a variable axis.
- Container hosts refresh activity-filtered layouts, clear pointers on
  teardown, and leave pointer measurement to the DOM binding.
- Landing seeds state and assigns pages from the host's
  filtered residents. Detached hosts ignore late window raises.
- Stack departures remember the visible source tab.
  Aliased stacks apply fallback, and promoted survivors keep their old slot's
  selection.
- Pins are installed before reorder listeners run.
- Container hosts compare repeated measurements by value and ignore affordance
  dispatch after destruction. Unmounted React gestures become inactive.
- Keyboard moves recheck hidden destinations and current permissions. Floating
  panes preserve caller placement data and wait for allowed structural writes.
- Declarative panels update their drop-policy kind and promote to containers
  on commit. Flow Zones honor pan and fit, and overflowing Zones let their
  scrolling wrapper reach the extra panes.
- Flow presets use the current declared order and pinned slots. Reorders and
  arrivals preserve unrelated panes' slots after a focus raise. Sibling
  Shift-arrow rearrangement leaves JSX-owned flow order alone.
- Container Panels can render store-owned panes with `renderImperative`.
  Preset focus and drop previews skip panes without local chrome. Destroyed
  presets are concealed, and locked drag grips leave touch scrolling available.
- Flow presets preserve visual slots when panes are raised, added, or removed
  and follow explicit Store reorders. Custom sorts rerun when membership or
  pins change, and flow drops follow the CSS axis.
- Zones and container Panels reserve layout space for undrawn Store panes and
  report them as unplaced. Panes waiting for a locked Panel to become a
  container stay concealed.
- A pane zoomed before placement control was enabled can restore when the host
  accepts the proposed placement bag.
- Placed presets paint equal-depth panes in Store order and keep split shades
  beside the panes they cover. Fitted Zones retain their grid and flex item
  placement, and drop targeting reads the frame's paint depth.
- Measured flow Zones retain their flex or grid layout. Store-owned flow panes
  can be reordered with the keyboard, and flow-only Zones can declare a drop
  axis. Presets rerun custom sorts after a Store swap and restore declared
  pins when pinning becomes available again. Zone chrome follows its live kind.
- Duplicate root renderers keep their child focus geometry with the active root.
- The duel board keeps a card name and set's printed identity consistent across
  copies.
- Focus raises in CSS-flow presets change paint depth without moving the
  panes to different CSS slots.
- Drag previews follow live target and source lifetimes, visible scroll
  bounds, and the slots preserved by stack and split drops. Tear and dock
  drops validate the current container and use measured content sizes.
- Restoring a zoomed desktop window returns it to the cascade and gives its
  siblings their original cascade slots.
- Store-driven Container chrome stays mounted when changing layout modes. Its
  measurement wrapper uses `display: contents` in flow mode.

- CSS-flow Zones with reordering or raising enabled display panes in store
  order in flex and grid layouts while preserving pane DOM identity.
- Drops in a non-wrapping flex row's padding follow the row's main axis.
  Move and drag-out locks leave a reorder pane's native drags available.

- Tilted grids draw each column resize seam in row-sized segments that follow
  the projected track edges.
- Grid layout and cell drops honor admission limits, occupied track bounds,
  and fractional row fits. A reorder publishes its new placement with its order.
- Grid drop previews clear legacy cell assignments, and wrapped strategies
  can accept an incoming preview through their ordinary layout. Fixed grid
  columns preserve the active row cap.
- Zooming a desktop window holds move-locked cascade siblings in place.
  Nested controls and exclusive config groups report each conflict once.
- Flat desktop config diagnostics name the icon layer when it rejects a
  shared option.
- Workspace reveal handles require an anchor with visible area. DOM mapping
  preserves fractional borders and ignores transforms on ordinary inline boxes.
- Strict splits can use measured content to check available space and preserve
  the wrapped pane's sizing in its parent.
- Paged grids check cells on the pane's current page and honor the container's
  drop policy. Focus visibility uses measured pane sizes, and an outer pager
  keeps ownership of page assignment through nested wrappers.
- Warped desktops preserve the displayed origin of a held floating pane.
- Strip resize steps follow the rendered seam. Overlap stops at the first
  extent that uses up its travel, and scroll strips preserve untouched sizes.
- Rotated content maps pointers and rectangles through the same transform.
  Reflected SVG targets measure their own box.
- Flowed pagination builds each page in child order and ends it at the first
  child that does not fit. If the inner strategy sorts items, page boundaries
  can change.

- Floating panes snap to the pane under the pointer when dragged away from a
  scrolled sticky pane. Sticky drag events can provide
  `LayoutEvent.payload.rawPoint` before the pointer is adjusted to the track.
  Floating windows preserve the pointer's grab position when leaving a fill.

- Workspace seams that size the same root share their resize limits and locks.
  A visible neighbor keeps its seam even when another neighbor is hidden.

- A move within the same container emits `node.reordered` when the index
  changes and keeps the pane's transit state idle.
- Store listeners see complete registrations.

- Unregistering an already
  destroyed node clears its subtree, and registering a destroyed node
  reports an error.
- Focus handles empty node IDs. Reorders only announce a pane
  when its position changes.
- Focus succession follows the tab
  shown in its stack. Pinning policy changes emit after clearing old pins.

- The desktop stories preserve window state when changing minimization and
  consume wheel gestures inside pan mode. Custom grips track one primary
  press, and declarative drop stories keep nested panels and keyboard tabs
  reachable. Returning board cards land in Now, and keyboard reordering
  persists in both declarative columns.
- Directional moves use current membership and effective locks. A pin-blocked
  reorder leaves the key available. Removing declared config preserves
  gesture-owned keys, and a partial child sort keeps omitted children in
  store order. Failed pixel-ratio subscriptions release their listeners.

- Keyboard transfers between panes check the destination's drop capacity and
  acceptance policies before moving a pane.

- Tree layout uses visible children and the drawing size of turned
  containers. Imported i3 splits honor default-axis proportions and
  keep duplicate titles distinct. Golden Layout restores flex weights and
  split minima, and imported Dockview layouts focus the saved active tab.
  Edge-drop stacks inherit their preset's reorder gesture. Dockview and Emacs
  release an emptied side slot. Emacs preserves side fractions and ordered
  pins, and the trading desk restores its saved docked sizes.
- Tree layouts skip native flow containers and initialize strategies from the
  same sized items they lay out. i3 imports keep empty workspaces and reject
  floating containers. Golden Layout rejects invalid stack children, Dockview
  restores known sizes beside unsized siblings, and Emacs reuses side slots.
- Floating transfers release the previous parent's saved position. Repeated
  floats keep the original tab size for docking. Tear and dock validate
  placement and run strategy hooks before writing, so a rejected gesture
  leaves the child where it was. An explicit tear size takes precedence
  over content measurements while floating and restores the prior docked
  size on return.

- Desktop restores zoomed windows under the original grip and respects
  single-axis dragging. Zoom and resize leave controls reachable at small
  sizes. Minimized icons retain hide locks and nested controls dispatch to
  the strategy that drew them. Mirrored sticky icons and handles follow the
  corresponding edge, and mirrored seams arm the pane on the displayed side.
  Windows stay above the icon layer and can be restored when the icon layer
  is full. Regular window drops leave icon capacity, cells, and pages alone.
  The icon layer receives live pointer coordinates and mirrored reveal handles.
- Masonry keeps panes in their reserved runs when column gaps consume the
  viewport and finds the lowest run in one scan per orientation. Grid
  occupancy probes roll back their reservations, and strategy config
  diagnostics handle inherited names and values that cannot be serialized.
- Throttled publication keeps focus ownership, root IDs, and moved children
  aligned with their published records. Unrelated updates keep their notify
  window during dwell, and reentrant listeners respect fresh dwell episodes
  and stagger intervals.
- Workspace seams keep constrained sizes when locked, stop at infeasible
  splits, and use distinct IDs for roots with hyphens. A root can be hidden
  only at its own minimum, and a resize lock suppresses adjacent reveal
  handles. Workspace fill takes precedence over a fixed size on that axis.
- DOM helpers measure fractional and SVG handles against the correct CSS
  scale, and fitting starts from the frame's content box. Trace messages
  recognize the `zone` alias and run in contexts that deny storage access.

- Store unregister now transitions retained lifecycle machines to
  `destroyed`. Repeated show and hide requests are safe, and synchronous
  focus forwarding keeps one focused node. Moving a pane clears stale focus
  memory and keeps memory for descendants that stayed.
- A throwing Store subscriber no longer interrupts publication. Structural
  moves and removals publish both parent orders with the changed children,
  and ContainerHost keeps dwelling children laid out until their visibility
  change publishes. Multi-pane moves use a consecutive run beyond a pin when
  one fits.
- Animated card turns record a transaction at completion and allow a
  final-angle listener to chain another turn. Use
  `serialize(store, { settledTurns: true })` for history snapshots so
  overlapping turns undo one card at a time.

- Drag and drop now checks the destination, current move locks, visible
  capacity and prospective grid cell before accepting a drop. Split drops
  ceded by a nested target stay within its ancestors, and pinned insertions
  keep their slot relative to hidden children.
- Layered drop targets keep their geometry and hover styling through
  registration changes. Edge scrolling stops at its limit, and tearing a tab
  into a scaled view uses layout coordinates. Controlled parents receive
  both proposed orders as they stood at release.
- Drag release checks the current pointer position and target. Stack and
  split drops honor the actual destination's locks and order control, and
  an armed touch hold leaves other touches free to scroll.
- Strip drop previews use the positions of raised panes to find the
  insertion seam.
- Grids honor pinned capacity slots and resolve contested cells in child order.
  Grid sizing accounts for collapsed rails, minimum track sizes, and full pane
  spans at an overflow boundary.
- Incoming grid previews retain the dragged pane's span. A cell drop checks
  the pane's whole footprint against neighboring cells.
- Grid resize handles respect track floors, keep placed panes in view, and
  follow the pointer in grids with centered or end-aligned tracks. Sticky
  pane handles stay with their panes during scrolling.
- Stacks and splits inherit the target's grid cell and preserve neighboring
  pins. They refuse moves that would dissolve the target. Reordering a pane
  releases its explicit cell even when the child order stays the same.
- Removing siblings preserves pins whose slots still exist, and direct
  reorders announce pin changes. An arrange lock also guards pinning policy.
- Array-shaped strategy configs are replaced as arrays.
- Reveal handles keep their initiating pointer, release pointer capture on
  Escape, and support keyboard and assistive button activation.
- Focus starts on the pane selected in the store and respects an explicit
  blur. Flow navigation tracks pan and scrolling and drops stale pane bounds.
- Covered restore buttons no longer intercept clicks meant for the window
  above them.
- Workspace zoom keeps hidden roots out of keyboard navigation and leaves
  a tab stop in the visible root. Inline positioning and size styles resume
  when the root exits zoom.
- Workspace seams stay active while any pointer is still dragging, and
  Workspace can render on the server.

- Event emitter and gesture subscriptions are independent even when they
  register the same callback. Listeners added during an emission wait for
  the next emission.
- Gestures recheck permissions on release and report thrown commits as
  canceled. Canceling during commit still ends the gesture once. Escape
  cancels even when the focused widget stops propagation.
- State machines check declared transitions only. Throwing state
  subscribers no longer interrupt store operations.

- History can suppress pushes during an undo or redo restore callback and
  preserve redo across equal snapshots with a custom comparison.
- Headless previews of panes arriving from another parent retain the pane's
  sizing hints.

- Focus announcements use committed positions and measured sibling panes.
  They ignore unchanged reorders and focus raises, and distinguish an
  explicit successor refusal from an empty workspace.
- `setChildOrder` emits `node.reordered` for each pane whose index changed.
- Focus navigation follows the published sibling order and includes a
  focusable rail when its children are hidden or a drag opens it.
- Blank pane titles fall back to a kind and position or an ID.

- Focus cycling uses stable pane positions and creation order for ties.
  Reverse cycling enters at the last pane when no leaf is selected.
- Focus overrides ignore hidden subtrees and strategy navigation skips
  unplaced targets. Focus succession follows the shown stack pane and can
  land on a visible, empty focusable container.

- Container hosts refresh immediately after strategy changes and release
  their pointer, scroll, sizing, and placement bindings during teardown.
- Affordance dispatch reads the same pointer and child data as layout.
  Resizes leave all children alone when a child they would resize is locked.
  An unavailable split preview leaves ordinary layout visible, and changes
  to split options update the preview at a stationary pointer.
- Close requests respect a pending hide or removal. Registered children
  waiting to show allow their parent to collapse, and policies can consult
  independent containers during a collapse lookup.
- Hosts report pointer positions in layout pixels at any scale, retain scroll
  while their strategy is unavailable, and run arrival hooks once under React
  StrictMode. Arrivals use the current strategy even before it publishes.
- Presets register once React commits them, so an abandoned render leaves no
  panes behind and a retry uses its own props. Scrolling Zone and Panel presets
  measure their outer viewport, keeping the inner overflow extent stable.

- Float placement uses the drag and pointer context of the destination view when a container appears in multiple views.
- Tearing a tab from a stack shown in multiple views uses the body size from the dragging view.
- Docking after an unsized float and a resize no longer restores the float strategy’s temporary size.
- Reorder announcements count the panes visible before and after a transaction that changes the layout.
- Move and reorder announcements use the focused branch from before each operation.
- Wrapping preserves state-backed floating positions for hidden panes and strategies that clean up through departure.
- A wrapper’s automatic size reflects the pane’s latest fixed size.
- Refloating or docking restores the size held before desktop Zoom, and docking restores the pane size replaced by a custom float hook.
- Wrapping follows the active host’s strategy and recognizes headless desktop windows before their first layout.
- Floating placement uses caller measurements and the last compatible viewport while a host measures.
- Explicit tear sizes honor the pane’s resize lock.
- CSS-sticky panes follow the composed position of a settling parent.
- Rotated CSS-sticky panes preserve their strategy position along the unconstrained direction.
- Focus geometry accounts for both components of pan in transformed containers.
- Keyboard navigation can reach visible panes overflowing a zero-size flow root.
- Detached containers withdraw their focus geometry until they reconnect.
- A placed preset hidden by CSS on its shell no longer supplies visible focus geometry.
- CSS-hidden flow and placed panes are excluded from keyboard reorder position counts.
- Focus geometry refreshes after CSS motion and selector changes in shadow and slotted content.
- Flow focus geometry includes wrapped and slotted panes belonging to the container.
- Panel config follows the live strategy after a store strategy change.
- Panel focus geometry marks omitted panes as unplaced even when the strategy leaves its unplaced list empty.
- A Panel measures its own box when its scroll element is null.
- Custom seam closes preserve keyboard focus, clear stale close intent, and explain that Escape keeps live resize sizes.
- The desktop demos expose a covered counter when Tab focuses it and reserve wheel pan and zoom for times when no layout gesture is active.
- The lane board preserves card order when a drop keeps the same lane slot, and the declarative drop demo starts drags from pane headers.
- Generated preset JSX shows strategy controls, restores initial focus after remounting, and reports the same viewport as the Properties panel.
- Desktop resize grips follow pointer reversals even as their thickness changes. Custom hosts can send an optional edge grab offset.
- A row seam respects resize locks when a returning row changes another pane’s width.
- Overlapping share tracks respect resize locks on spans that narrow between the seam endpoints.
- Overlapping pixel tracks stop growing when any moving edge reaches the viewport limit.
- Duplicate pane renderings share one Tab stop, which follows the rendering holding focus.
- The keyboard entry follows visibility changes from shadow-tree siblings, projected panes, and CSS transitions or animations.
- Focus scopes track outside presses and focus through nested shadow roots and when moved into another document.
- Focus tracking can recover when a detached layout is revealed inside a shadow tree.
- Nested stores publish their geometry independently of the enclosing renderer.
- Mounted layouts refresh their ancestry when a host reorders existing ancestors.
- Focus skips zero-size pane copies and preserves caret ownership when a pane is hidden in place.
- Focus scopes resolve panes against their own store when nested stores reuse a pane ID.
- Focus presentation and keyboard cycling preserve focus redirects made by application handlers.
- Floating replacements retain their drawn positions when a strategy renames unrelated child state.
- Synchronous feedback through publication subscribers stops with an event-loop error.
- Scheduled publication waits for open transactions to commit or roll back.
- Stack and split replacements preserve headless positions and refresh previews after layout inputs change.
- Pinning a destroyed pane fails whether or not the pin would move it.
- Landing previews account for siblings replaced with a different visibility at the same ID.
- Stacking a floating pane onto an existing tab in another container docks it as a tab.
- Wrapping can preserve a group whose only remaining child has already been destroyed.
- Pointer and keyboard snapping use displayed sticky panes and scrollable content bounds.
- Resize-locked floats move freely and retain their drawn size when leaving a filled pane.
- Fill snapping chooses the top painted pane when tiled depths round to the same layer.
- Floating panes and handles paint above tiled handles with explicit paint depths.
- Replacing a departed tiled pane with an unrelated pane of the same ID no longer reattaches old floats.
- Replacing an implicitly positioned float preserves its seed for IDs such as `constructor`.
- Floating panes use geometric arrow navigation even when the tiler vetoes movement from its own panes.
- Floating insert previews draw incoming floats without reserving a tile.
- Hover reuses the validation of shared collapse admission answers within one trial.
- Hover can settle admission for more than 32 collapse destinations in one sample.
- Hover admission now follows changes to a registered host’s child filter.
- Release uses the insertion seam and tear coordinates from the geometry admitted by the final hit test.
- A pane registered under a dragged pane’s ID during final hit testing cannot inherit the drag.
- Flow-cell and keyboard inserts can dissolve their destination while still honoring its original admission rules.
- Drop previews refresh their landing when a participating container host attaches or detaches.
- Equivalent placement records no longer trigger redundant resize writes when their keys are reordered.
- When a pane leaves a host, the departing observer’s final measurement is discarded.
- Container hosts refresh child filters when their results change, including after changes in other containers.
- Destroyed container hosts stop answering cell hit tests.
- Cell hit testing uses the drawn row to classify the dragged pane during pending moves.
- Bulk root deletion shares one root projection per batch of consecutive removals.
- Stagger spacing applies only to ready publication groups, so dwell-gated groups no longer delay unrelated updates.
- Reset settles pending publications and notifies subscribers before rethrowing the first observer error.
- Reset preserves the structural focus bypass when reporting whether a pending focus handoff was forced.
- Long throttle delays on the default clock wait in cancellable increments supported by the host.
- A pending focus change reports a gate opening time at or after its own episode began.
- A layout preview follows its container when a CSS transition or a stylesheet edit moves the
  container under a still pointer. The strategy used to keep the cursor position from before
  the move.
- A `<Workspace>` seam and `<FocusProvider>` notice a stylesheet that is loaded, edited, or
  removed anywhere in the document. Only the head was watched outside shadow trees.
- A stylesheet edit made in the same turn as a change to the shadow trees that hold panes
  reaches workspace seams and the tab stop. It used to be lost.
- A `<Container>` or `<Zone>` with a logical margin, or drawn at a `view.scale` under 1, is
  measured again when a stylesheet changes. It used to keep the old writing direction or
  margins until its next render or resize.
- A keyboard reveal moves focus into its pane when a stylesheet edit or a media query makes the
  pane visible. The reveal used to expire.
- A keyboard reveal of a root finishes when the app replaces the root's element while it loads,
  and when its first focusable pane registers late, such as behind a `Suspense` boundary.
  Focus used to stay on the root.
- Giving a mounted tree another `Store` through `Context` removes a `<Zone rehome>` from the old
  store and keeps the new one bound. The old zone stayed behind, and the new one stopped
  following its props and outlived its unmount.
- `<Workspace>` seams stop where a `clip-path` ends when it is a `path()`, or uses `min()`,
  `max()`, `clamp()`, or a nested `calc()`. Such a clip used to be ignored.
- `<Workspace>` seams reach as far as `overflow-clip-margin` lets the panes show, and stop at
  the padding edge the browser draws in a frame turned against the workspace.
- A channel rectangle whose `enclosing` frame sits inside another frame stays attached to it
  under `warp`. The inner frame was moved with the outer one and its contents were not.
- Two `<Workspace>` sidebars beside one center pane split what its `maxSize` leaves over, in
  proportion to their saved sizes. Each used to make up all of it, which squeezed the center
  and stalled both seams.
- Workspace roots stacked on one side of a pane take its room once, at the widest of them.
  Their widths used to be added together, as if they stood side by side.
- Dragging a `<Workspace>` seam while the saved sizes around its center pane do not fit also
  saves the other sidebars at the size they are drawn at, in the same transaction, unless they
  are resize-locked. The dragged sidebar used to jump away from the pointer.
- Slotted panes in a web component keep their slot order in the store when a pane beside them
  matches no slot. The unmatched pane could stop the others from being reordered.
- Reordering keyed panes portaled out of their `<Zone>` or `<Panel>` updates the store's order.
  The store used to keep the order they were first declared in.
- A `<Provider>` or `<Root>` mounted inside a tree of another store starts a tree of its own.
  A `<Zone>` below it used to look for the outer container in the inner store and throw.
- A pane a `<Container>` places at depth zero keeps its contents in its own layer, as a pane in
  a `<Zone>` does. A menu or handle with a `z-index` inside it used to paint over higher panes.
- In a `<Container>`, the shade of a `'layout'` split preview paints at the depth of the incoming
  pane it stands on. It took the depth of the pane being split.
- In a CSS-arranged `<Container>`, a split shade paints right above the pane it shades: on the
  layer the pane's `z-index` puts it on, and under later panes that overlap it.
- Focus never lands on a child that a `<Container>`'s `chrome` map has no entry for. Keyboard
  navigation and focus after a close could pick it, although nothing was drawn for it.
- A `<Container>` with an `overlay` and no `chrome` offers the move, resize, and window controls
  of the panes its overlay draws. It used to drop every affordance that belongs to a pane.
- A raising `<Container>` keeps its panes in the same DOM order when React abandons a render,
  such as a transition that suspends. The next render could move a pane being pressed.
- A pane that replaces another under the same id in a `<Container>` is measured on its own while
  the strategy leaves it out. It used to wrap at the width the removed pane was drawn at.
- A `<Container>` with declared children draws them in the store's order after a reorder, hides
  them when its node is hidden, and reports where they are, so arrow keys move between them.
- `observeFit` reports no zoom for an SVG frame that is not rendered. Browsers that still
  report such a graphic's geometry used to have it fitted to that.
- An inline `<progress>`, `<meter>`, or `<fieldset>` is measured as the box a browser draws,
  with its declared size and its transform.
- An inline label that wraps inside a container turned about 45 degrees is hit only where its
  lines are drawn, and is measured at their size. Both used the screen bounds of each line.
- A collapse policy that reads the parent of a pane about to be lifted out of its group finds
  the `activeId`, `zoom`, and `recentIds` the move will leave there. It could find the
  group's id, or a tab already gone.
- A container whose children are all left out by its host's `includeChild` is empty to
  `isEmptyContainer`, `resolveCollapse`, and the store's `collapsePolicy`. It used to keep its
  room. With two views on it, a pane either of them draws keeps it open.
- The pane a drag is about to lift out of a floating group is projected at the size it will
  have. It got the group's size in a restored store that has floated nothing yet, and missed
  the size of a group drawn at its strategy's default.
- Focus, keyboard navigation, announcements, and drops now take one answer to whether a
  pane is showing, so they no longer disagree about a pane on another tab or page, held
  collapsed, filtered out by its host, or mounted and never shown.
- When two views show the same container, a pane either of them draws can be navigated to
  and can take focus when another closes. The newest view's `includeChild` used to decide
  for both.
- A pane on a page whose inner strategy makes room for it by its hidden siblings can take
  focus. It used to be skipped although it was drawn.
- A drop on a child that its container's custom strategy does not place is refused, even when
  the strategy has no `shownChildren`.
- A container zoomed out inside its `scrollRef` keeps the size and place its CSS gives it. A
  percentage size used to resolve against the zoomed frame, `margin: auto` was lost, and
  shadows past the box were clipped. The frame no longer clips or sets a size: the box carries
  negative end margins, written inline as `!important` while `view.scale` is under 1, so what
  follows it and the scroll range still end where the drawing does.
- `activate` from `useStack` selects a tab on any assigned page, as the README says. It used
  to refuse a tab that was not on the page showing.
- A tab strip that calls `useStack` outside its `<Container>` follows the container’s size,
  measurements, and pointer. It used to keep the old active tab until something else
  rendered it.
- A split preview is drawn as the container that resolves the split asks, in every
  `splitPreview` mode. A nested container’s own mode used to relayout a pane the resolving
  container wanted only shaded, or hide a preview it wanted shown.
- `presetToStore` throws when `data.initialFocus` names a pane inside a strip
  child that the strip's `zoom` or `maxItems` leaves out, as it does for a pane
  behind a stack's active tab.
- `presetToStore` asks the store's `collapsePolicy` before it rejects
  `data.initialFocus` as behind a stack's zoomed pane. A collapsed pane is not
  zoomed, so the active tab can take focus.
- `data.initialFocus` in a `windease/nuts` preset may name any visible child of a
  stack with `hints.render: 'flow'`, which shows all of them.
- `presetProperties` reports the `activeId` a stack's `fallback` selects when the
  preset hides its first tab and declares no `activeId`.
- `presetTree`, `presetNodes` and `presetProperties` (`windease/nuts`) throw when
  two children pin the same slot, or one pins a slot its container does not have.
  Only `presetToStore` and `presetScenario` did.
- `withReorder` (`windease/nuts`) also sets its mode on containers created by
  split drops inside a `drop.wrap` container, however deep the wraps nest.
- `Gesture` calls `onEnd('commit')` when its change was made but listeners then
  answered each other until the store threw `event-loop`. `release()` still throws.
- A move into a tab or page selected in the same transaction is announced even while
  the geometry source still reports it unplaced. A move into a dock the source
  reports unplaced is not, when the dock was last drawn collapsed.
- A reorder announcement leaves out a pane the geometry source holds collapsed or
  measures at no size, so its position and total count only panes that can be
  reached. Under `throttle` it no longer misses a pane filled in the same transaction.
- Moving the focused pane and then reordering it is announced once, with the parent
  and final position, instead of twice.
- When a geometry source throws during one reorder of a transaction,
  `bindAnnouncer` still announces the transaction's other reorders.
- Closing a pane whose `autoUnsplit` split dissolves moves focus to the pane that
  takes the split's place when a custom strategy selects children in its state.
  Succession now calls the strategy's `renameChild`, as the unsplit does.
- Without a host, navigation skips a strip pane whose `placement.size` is zero even
  while the geometry source still reports its earlier rectangle.
- `resolveNavigation` keeps a collapsed rail out of navigation when its row
  strategy comes only from the `strategies` passed in.
- Under `throttle`, navigation no longer enters a pane registered under a removed
  pane's id by way of the old pane's rectangle.
- `setActiveChild` turns a pager drawn with `runStrategyForContainer` to the tab's
  page when the caller keeps the page state, including back to the first page.
- `resolveNavigation` uses the `strategies` it is given over the strategy a drag
  engine noted for a container that has not been drawn.
- A strategy's `navigate` is asked only about a pane in its own layout. It could
  block an arrow key pressed in a pane the host's `includeChild` leaves out.
- `floatingStrategy` passes the pointer to its inner strategy's `shownChildren`,
  so keyboard navigation reaches a pane shown for where the pointer is.
- A float or wrap in a container drawn with `runStrategyForContainer` uses the
  viewport and strategy it was drawn with: a stacked window keeps its place, and
  the windows inside lose their desktop coordinates. Once a host is mounted, its
  strategy decides, not that of an earlier headless float.
- A `float.place` hook reads sibling sizes from the same host as its viewport, or
  from the container's last headless layout. The incoming pane carries the size
  `DragEngineOptions.naturalSizeOf` gives and the collapse extent of the drag.
- `floatNode` without a `size` keeps a `placement.size` set after the pane was
  torn, as docking does.
- A stack or split made around a torn tab gets the tab's earlier `placement.size`
  back when it docks.
- The last pane of a floating group that unsplits docks with its own
  `placement.size`, not the one the group had before it was torn.
- Stacking or splitting a child its strategy tiles no longer calls `float.release`
  for it.
- `floatingStrategy` draws a pane with no measured or preferred size at its
  `placement.size` instead of withholding it.
- `floatNode` and `dockNode` throw an `InvariantViolationError`, and change
  nothing, when emptying the pane's old parent would dissolve the destination.
- With no viewport, focus skips a strip pane that has no size of its own beside
  one that does, since a strip without `fill` draws it at zero width.
- Tearing a tab calls the strategy's `float.place` once, after the stack it left
  has been pruned or unsplit.
- A torn tab takes its size from the stack as its host draws it.
- A pane moved to another parent is hidden in the placed Zone its JSX still sits
  in, and stays mounted. In a hand-hosted flow layout it drops the old parent's
  CSS `order` and `z-index`.
- A control keeps the `paintDepth` its strategy gave it, and a control for a
  pane the strategy withheld, such as an inactive tab, is drawn.
- The shade for a split from another zone paints at the incoming pane's depth.
- A Zone whose panes overflow no longer clips them when its `style` or class
  sets a size, so the wrapper around it can scroll to them.
- Imperative chrome with `hints.sizing` adds no block box in a flow Zone.
- `<Zone placement>` on a root throws whenever it is declared, not only on mount.
- `layoutTree()` reports a turned pane, and every pane inside a turned
  container, at the bounds its rotation draws it in. A pass's `box` keeps the
  size the strategy laid out at, centered where the container is drawn.
- A hint that `<Panel hints>` or `<Zone hints>` stops declaring is cleared
  from the node. `reconcileHints` takes the last render's hints as an optional
  fourth argument, and clears each key they named that the new ones drop.
- Removing a tab that was selected on arrival but never shown applies the
  stack's `fallback`, where the stack used to go on naming the removed tab.
- Focusing a node emits a `raise` transaction only when something is raised.
- A content-sized flow preset keeps `position: fixed` content anchored to the
  window. Measuring it needs the packaged `styles.css`.
- `useGeometrySource()` follows a container moved by a finished CSS transition,
  by a resize of the container or anything around it, or by any attribute its
  styles read. A pane no shadow slot takes loses its rect, and sticky panes and
  containers inside same-id chrome report where they are drawn.
- When several renderers show one container, the one drawing visible panes
  supplies their rects, and a pane drawn by a nested renderer counts as placed.
- A hover's settled `insertIndex` leaves out a pane that the drop itself hides.
- `setPreview` shows no drop into a hidden container, nor a cell move inside a
  grid with `lock.accept` or `lock.dragOut`.
- `onChildOrderChange` reports `change.cell` for an insert too, when the
  destination strategy's `land` hook assigns the pane a grid cell.
- A drop target inside a pane its parent's layout withholds takes no drop, in a
  row or grid as in a stack: one on another page, past a zoom, or filtered out
  by the host.
- Splitting a flow container's child with a tear-enabled `drop.wrap` docks the
  incoming float, clearing its float placement.
- A drop preview in a throttled store keeps drawing the last pane of a dissolving
  group when an earlier unsplit inside that group is not published yet.
- `setPreview` redraws a hand-set grid drop when only its cell's `flowBefore`
  changes.
- A drop preview opens a collapsed pane promoted out of a dissolving group when
  the drag becomes acceptable, also under a host `includeChild` that leaves that
  pane out by id.
- A drop that a flowed pager sends to another page reports `isPreview: true`, as
  does one the destination takes but has no room to place.
- A split preview's `overflow` is the excess past the container, the new group's
  padding included. It was the far edge of the panes, so a preview could scroll a
  container that everything fit in.
- Previewing a split onto a turned, content-sized pane keeps the width its slot
  already had, so its siblings stay put.
- A `width: 'max-content'` measurement keeps following font and class changes
  above an element after it moves to another parent in the same update as another
  measurement.
- A `width: 'max-content'` measurement follows slotted content to another shadow
  slot when slots are renamed, added or moved.
- An element moved under a resting pointer follows the scrolling of its new
  ancestors and lets go of its old ones.
- A canceled stack drag leaves a container's own wrapping unchanged. The drag's
  strategy lookup reaches the store only when a drop commits.
- Keyboard focus follows panes that move between open shadow trees, by slot or
  by DOM reparenting, without waiting for a React render.
- An arrow key on a separator moves the caret to the pane a `navigationPolicy`
  returns even when that pane is already selected.
- A stylesheet added, edited or loaded after mount moves the tab stop off a pane
  it hides.
- A pane from another store rendered inside a layout no longer moves the layout’s
  own pane of the same id for directional navigation.
- Directional navigation keeps current pane positions after a mounted layout is
  moved to another scroll frame.
- A keyboard reveal moves the DOM caret into the pane when no `FocusProvider`
  does. It notices panes exposed by outer ancestors or nested shadow roots. The
  request ends when the host blurs the handle, the store is replaced, or the
  pane stays unmounted for two seconds.
- Click controls paint at the same depth as other handles, and a key held
  across a window's replacement no longer activates the new one. Page buttons
  leave the resize area beside them reachable.
- Workspace seams follow a root's own `clip-path` and stylesheet edits inside
  shadow trees. A held reveal or hide stops when either root is replaced.
  Zoom covers the workspace through a tilted or skewed frame, and keeps the
  height of a root shown straight into it.
- Rotated, content-sized panes keep their upright wrapping width while their
  layout slot reserves the turned footprint.
- Assigned pagers switch pages and tabs together. Headless desktops preserve
  cascade positions when raised. Strict split admission checks the projected
  tree, and node constructors copy placement, hints, and metadata.
- Stack tab strips track parent configuration, custom strategies, and flowed
  pages. Controlled Panel placement proposals use explicit `undefined` for
  removals so hosts can edit or refuse proposals safely.
- Outer strip seams can resize when an inner strip's item limit withholds a
  locked pane. Admitted grid drop previews show the resulting layout, and tear
  admission uses the floated pane's size.
- Drag release stays committed when a Store listener tries to cancel it after
  admission.
- Store transactions restore their cache version on rollback, and drop
  trials keep distinct cache keys. Wrap, dock, and keyboard operations
  preserve live slots, placement locks, and strategy settings.
- Declarative configuration keeps live changes when wrappers switch between
  flat and nested options, and recognizes replacement option instances.
- Throttled publication keeps focus and ancestry coherent, preserves wave
  spacing through listener changes, and continues after callback errors.
- Late pointer release follows the button that started the gesture. Undo
  retains the restored position after a committed listener loop.
- Affordance hooks and placement owners write within a shared rollback
  boundary. Resize commands check the live participants and pane bounds.
- Container geometry follows updated shadow slots, viewport bindings, and
  restored node identities. Split shading uses the target pane’s depth.
- Content measurement tracks live CSS display and restored node identities.
  Focus geometry tracks the visible renderer, assigned slots, and painted
  depth, including when a sticky frame is rotated.
- Drop previews refresh as measurements change, preserve the drawn geometry
  and channels, and leave the live layout in place when a strategy refuses
  the drop. Resize and scroll update pointer geometry together.
- Content sizing follows control state and DOM ancestry. Warped grid row
  handles follow their visible columns.
- Held resize controls release when a workspace root or strategy is replaced.
  Workspace seams follow CSS clipping, and zoomed workspaces can still shrink
  in flexible layouts.
- Keyboard reveal waits for the pane to render. Focus and geometry follow the
  actual pane through shadow roots, slot changes, and focus redirects.
- Cross-zone split previews shade the incoming slot in the drawn layer.
- A seam between tiles raises neither of them under any row or grid, and a hidden
  pane in a wrapped row is offered back only where there is room for it.
- Spreading a wrapper, `{ ...pageStrategy(inner), name }`, keeps what it wraps.
- A strategy's `canAccept`, `shownChildren`, `initialState`, `renameChild`, and
  `float` hooks are handed the same items its `layout` is: the children the
  host's `includeChild` lets through, with their collapse, their measured sizes,
  and any resize lock from a nested row. Each used to miss some of these.
- `canAccept` and accept policies no longer see children the host filters out.
- A floating pane anchored to another pane, or filling it, stays there when that
  pane is split, stacked onto, or unsplit.
- Seams, reveal handles, and edge scrolling follow the pointer inside a
  rotated container.
- Keyboard focus follows the renderer's current strategy, filters, state,
  and viewport. Screen readers announce the final position of a reorder
  and leave collapsed panes out of the total.
- Nested pagers keep their tabs and same-axis splits on the rendered page.
  Keyboard navigation respects current grid capacity and drag-open panes, and
  focus succession considers the groups removed with a closing pane.
  Reorder announcements compare the visible positions before and after the
  full transaction.
- Paged stacks expose tabs for the current page, and split shading follows
  the projected drop.
- Controls release stale gestures when hidden or replaced. Workspace seams
  track clipping, scroll reassignment, and zoom.
- Keyboard focus follows modal dialogs and visible panes across responsive
  layouts and shadow roots.
- Focus raises follow the current pane and its ancestors. Forced raises keep
  placement owners' locks in effect, and focus succession retries if a
  candidate disappears during blur.
- Drop previews refresh after measurements, target layers, or acceptance
  change. Release checks the current target, controlled drops report the
  checked destination order, and ending a drag clears pending edge scroll.
- Controlled drops report the requested insertion index before pruning and
  refuse transfers that would dissolve a controlled destination.
- Headless drops follow the active tab. Hand-set previews stay within their
  branch and refresh after resize, and tearing uses the surviving residents
  and their measurements.
- Headless drops honor built-in capacity, the current stack page, and mounted
  child filters and measurements. Admission keeps using the destination's
  policy if the drop dissolves its wrapper, and read-only policy options
  preserve object identity.
- Insertion previews show the settled seam around pinned panes. A newer
  pointer sample or moved seam can supersede a release, and edge scrolling
  stops when a stack hides the target's tab.
- Controlled drop callbacks receive independent proposals with the cell the
  trial settled on. Hand-set previews honor move locks and hidden split
  targets, and assign separate IDs to nested wrappers.
- Throttled updates publish focus with its visible ancestry, preserve stable
  order across moves and registrations, and recover after a listener loop.
- Nested strip resizes respect the visible descendants' live locks. Gesture
  release cancels if the final operation declines or its undo label changes.
  Registering a machine that belongs to another store throws before writing.
- A drop preview in the destination container lays out the tree the drop
  would leave, so collapse extents, a `show: 'dropped'` stack's active tab, an
  arriving empty group's size, and a cell-based `includeChild` filter match
  the layout after release.
- Hydration and staggered publication preserve visible focus, root order, and
  parent membership. Reentrant updates honor pending publication deadlines.
- Hidden and duplicate renderers no longer replace the active view's focus
  geometry or leave stale placement exclusions. New shadow scrollers refresh
  that geometry.
- Width-only measuring preserves flex and grid height, block measuring
  includes margins, and content probes keep their wrapping width across
  throttled updates.
- A host attached during event delivery receives current changes only. Flow
  raises preserve focus dwell and visible stacking, and forced desktop raises
  keep window positions. Stack selection and collapse policies see the
  projected pane order and arrivals.
- Nested presets retain their state when an ancestor changes layout. Touch
  grips, focus exclusions, and resize affordances follow the rendered layout.
  Refused clicks leave paint order alone, and workspace seams remain reachable
  where visible clips touch.
- Container controls follow their pane's stacking depth and preview. Resize
  gestures release on suspension or failed writes, and keyboard hide uses
  the current pane identity.
- Content sizing preserves the inline CSS cascade, detects inherited width
  changes, and ignores obsolete measurements. Pointer-driven layouts respect
  rotated bounds and concurrent pointers.
- Keyboard moves use current visibility and measured capacity. Stacking onto
  a floating pane keeps its slot, and arriving panes respect tab selection.
- Nested configuration preserves resized tracks and custom options. URL
  option changes refresh strategies and reused previews.
- Deferred notifications honor locks and transaction boundaries. Rolled-back
  turns preserve the next frame's delivery order.
- Drop and tear admission see the projected placement, measurements, and
  collapse order. Stale targets and replaced nodes no longer commit a drop.
  Controlled order updates join the same store transaction as the drop.
- Roving focus and keyboard reveal respect hidden, inert, and slotted panes.
  A delayed reveal preserves the user's newer focus choice.
- Workspace seams track scrolling and resizing across shadow boundaries.
  Sticky and fixed frames use their current geometry, and replacing the store
  clears an active resize.
- Installing or replacing a node machine respects transaction rollback. Gestures
  commit with an undefined payload and disarm only after they have armed.
- Layout history skips unchanged plain data. Split and stack previews apply
  the destination's child filter, placement conversion, and active-tab fallback.
- React layout previews and overflow compensation follow replaced DOM
  surfaces. Zoomed scroll frames preserve authored spacing and track
  responsive placement at their scaled size.
- Suspended layout bindings reconnect on reveal. Presets recover with their
  latest committed props and leave imperative replacements alone.
- React gestures honor interruptible commits and suppress nested layout
  transitions through the ancestor's final resize paint.
- Floating panes preserve their measured size, position, and placement slot
  through moves and wrapping. Float hooks keep state and placement together,
  respect resize locks, and use the destination viewport.
- Keyboard navigation uses current visibility in headless and mounted layouts.
  Focus succession follows the settled pin order, and move announcements
  include the destination's projected peers while measurements catch up.
- Workspace resize handles stay reachable beside exposed gaps and collapsed
  panes. Seams that share a flexible pane honor its remaining space and
  recheck live resize locks.
- SVG pointer coordinates account for borders and the target's own bounds.
  Fit uses the rendered graphics box and ignores size declarations on
  ordinary inline elements.
- Closing the last tab on an assigned page under `fallback: 'next'`, `'prev'` or
  `'recent'` chooses among the tabs of the page the pager then shows, so the tab drawn
  and the pane focused are the same. Before, the stack could draw its first tab instead.
- When two hosts share a container and register different strategies under one id,
  closing the focused pane moves focus by the `depart` hook the store commits, the
  first attached host's, instead of the last attached host's.
- Dragging the span handle of a sticky grid pane that has scrolled no longer changes its
  span before the pointer has moved a cell.
- A container no longer stays marked as resizing when the raise from pressing a handle makes
  the host remove that handle.
- Dragging a seam far enough to close or hide a pane announces "Release to confirm". It said
  to press Enter, which does nothing while the pointer is down.
- A seam whose whole travel is under one pixel reports fractional `aria-valuemin`,
  `aria-valuenow` and `aria-valuemax`. They rounded to one number, as if it could not move.
- A held seam ends its press when its container is registered again, when its strategy is
  replaced (also under the same registry key, or away and back in one transaction), and when
  `overshoot` changes between `'hide'` and `'destroy'`. The old press used to resize the
  replacement, or close a pane it had armed to hide. Custom affordance renderers and click
  controls follow the same rule for the container and the strategy.
- A drag survives a host that builds its strategy in render, such as
  `strategies={{ desktop: desktopStrategy() }}`. Each render used to unmount the held handle.
- Releasing or canceling a drag right after its last move no longer animates that move. The
  animation used to be held only when the release itself resized a pane.
- Hiding a pane from the keyboard restores the sizes the app last set. Resizing the panes
  between two arrow keys, or pressing Escape away from the clamp, now starts a new gesture;
  before, the hide put back the sizes from the first key.
- A strategy that throws on an arrow key disarms the seam, so Enter no longer closes the pane
  an earlier key had armed.
- Pressing an arrow on a window that is clamped in place no longer announces a move.
- Closing the focused pane under `raise` no longer raises the pane that takes focus when the
  removal already leaves it on top. Beside a pinned last pane, it used to report a
  `node.reordered` to a slot the pane never held.
- A move or reorder that gives the pane an `arrivalPlacement` and takes it out of its grid
  `cell` reports both in one `node.placementChanged`. `moveNode` and `moveNodes` used to
  send two.
- `moveNodes` reports every pane's `node.moved` before a strategy's `depart` hook runs. A
  hook that moved a later pane of the batch on used to erase that pane's first move, so a
  listener saw it leave a container it had never been reported in.
- A strategy's `depart` hook can unregister a pane and register another under its ID without
  the rest of the operation acting on the new one. A move used to settle and land it, a
  rehoming `unregisterNode` removed it, and a destroy moved focus off it.
- A stack's `fallback` runs when the shown tab is hidden or destroyed under a host whose
  `includeChild` accepts only visible panes. It used to test the tab after it had changed
  state, find it excluded, and keep the stale `activeId`.
- `moveNodes` applies a stack's `fallback` when it takes the tab `activeId` names before that
  tab was ever shown, as `moveNode` does.
- A pane moved into a stack with `show: 'dropped'` before it was ever shown becomes the active
  tab when it is shown, under a host whose `includeChild` leaves it out until then. Only a pane
  registered into the stack did.
- When an `autoPrune` zone and the `autoUnsplit` zone around it unmount together, each with a
  `rehome`, the outer zone's last pane goes to its rehome target. Rehoming the inner zone's
  panes used to dissolve the outer one first and leave that pane in its parent.
- `unregisterNode` with `rehome` throws a `LockedError`, and changes nothing, when a strategy's
  `land` or `depart` hook moves a `lock.destroy` pane into the node being removed. The pane used
  to be destroyed with it.
- A `depart` hook can move a pane out of an `autoUnsplit` or `autoPrune` container that is
  being removed. Settling the container used to throw, which undid the move and destroyed
  the pane with the rest.
- Keyboard navigation can enter a pane that `runStrategyForContainer` opened for its `drag`, as
  it can one a mounted container opened. It used to judge the pane at its resting collapse.
- `applyMove` asks the `strategies` it is passed whether the panes of a saved plan still show, so
  a keyboard move no longer lands on a tab that an unmounted custom strategy has since hidden.
- Drop policies see the content sizes a container was last given by `runStrategyForContainer`,
  for keyboard moves and for a `DragEngine` drag, also when the move removes the container the pane
  was measured in. They used to see sizes only from a mounted host or `naturalSizeOf`.
- Controls a strategy puts at different fractional `z` values between the same two panes stack in
  that order. They used to share one CSS layer, so the later one in the list was on top.
- Dropping a declared `inner` config keeps the live value of a setting the wrapper also reads, such
  as a desktop's `overflowMode`. The value the inner declaration had could overwrite or delete it.
- Arrow navigation ignores stale rectangles from panes on a previous page or
  otherwise withheld by the current layout.
- Move and reorder announcements count drawers opened by the active drag.
- Headless tab tears use the source stack layout for sizing when the drag engine
  supplies a strategy for admission only.
- Tab tears from a mounted stack keep the drawn body size when the drop target
  supplies only bounds.

### Drag input fixes

- Custom affordance renderers can use `clipHitArea` to keep padded hit targets
  off sticky panes. Reveal handles keep their visible grips accessible and
  check live workspace resize locks before opening a root.

- Controlled insert proposals include `ChildOrderChange.clearsCell` when the
  host needs to release a pane’s fixed grid cell alongside its new order.
- Reveal handles use the current threshold on release, and frozen panes keep
  their hit targets clear of padded seams. Keyboard navigation follows current
  pane positions and preserves focus inside shadow roots.

- Dragging follows the pointer that began the gesture, cleans up input guards
  on cancellation, and keeps the final release position. Touch-scroll grips
  leave scrolling enabled, nested grips keep their own gestures, and custom
  grips suppress browser-native dragging inside the handle.
- Drop targets follow replaced elements and use geometry from before the
  preview, adjusted as the container scrolls. Stack tabs reflect the pane
  actually shown, including when another pane is hidden or zoomed.
- Dragging keeps scrolling when the pointer passes a scroll edge, and split
  previews use the pane at the pointer after scrolling. Wrapped flow layouts
  use the row or column under the pointer. Structural drops target the top
  pane, and insertion previews and controlled moves preserve pinned slots.
- A pane wrapped by a split drop keeps its size constraints, matching the
  preview. Touch drags suppress scrolling even when child chrome consumes
  the touch move.
- Insertion hit-testing follows pane resizes during a live preview. Grid cell
  targeting and preview cursors follow turned containers.

- A drag started by a drop attribute or shadow observer gets its own pointer and scroll listeners.
- A drag in a turned scroll container with a border or scrollbar clips drop targets at the
  edges the browser draws. The border used to come off the wrong side.
- A `display: contents` drag grip holding text beside an element keeps its children as
  separate items of the parent layout. The text used to make windease box the whole grip. A
  grip holding only text still gets a box.
- An inline reorder grip shown by `hidden`, `data-*` or any other attribute, on it or on an
  ancestor, claims touches. Only a change of class or style used to be noticed, so a swipe on
  the revealed grip scrolled the page.
- A `reorder: 'handle'` grip that a custom element draws in its shadow root claims touches
  when the element is defined after its pane mounts. It used to drag with a mouse only.
- A `reorder: 'handle'` grip moved into an open shadow root, or out of one, still claims
  touches or holds there. It used to keep only the styles of the tree it was drawn in.
- A pending press no longer starts a drag once its reorder handle or `<DragHandle>` stops
  showing, such as when a row hides its grip while a touch hold waits.
- A drop target under a still pointer is asked again when it or an ancestor gains or loses a
  child or changes any attribute, when its ref names another element, and when it is
  reinserted in another shadow root. The old offer used to stay until the pointer moved. A
  target whose ref a child clears is no longer observed after the drag.
- A pane concealed with `aria-hidden` stays out of drop targeting while a live preview is
  showing, as it does before one.
- Drops in a CSS grid with a zero-sized row or column find the tracks after it. The gutter
  it keeps used to be left out, so a drop in a later row could append instead of inserting.
- Drops in a wrapped flexbox under `align-content: stretch` find each line where CSS drew it
  when a stretch-aligned item has a fixed size. A fixed-size item used to count as filling
  its line, which gave part of its line to the next.
- Index drops in a grid with a spanning pane land beside the pane under the pointer in every
  row it covers, whatever order the row’s panes were placed in. They used to skip the
  spanning pane, or insert before it from the far side of another.
- With a frozen grid row over a scrolled one, an index drop uses the seam of the pane in
  front, and rows below the frozen one keep their own seams. Both rows used to be read as
  one.
- A pointer session cancels when an element inside a closed shadow root loses the
  pointer capture. It used to keep following the press and could commit on release.
- The drag ghost rises above a modal opened in a shadow root before its drop
  target registered, or just before a shadow target left. Without popover
  support it also follows the order modals and fullscreen elements opened in,
  mounts in a nested shadow root's fullscreen element, and stays at the pointer
  while the modal holding it animates.
- The default drag ghost stays inside the viewport at its edges.
- A locked grip inside a closed shadow root no longer lets its press drag the
  pane around it.
- A pending drag press keeps its claim until its own pointer ends it. A mouse
  press on the same grip used to replace a finger that had not yet moved.
- After a touch drag, a later tap that prevents its own click no longer lets
  the drag's delayed click through.
- A press on a slot's fallback content no longer starts a drag once the slot
  is assigned other content.
- Drop targets follow the painted overlap and rendered insertion seams.
  Stationary drags update when scrolling or target attachment changes. Reorder
  grips support slotted content and text in display-contents elements.
- Drag sessions arbitrate competing touch holds, cancel on capture loss, and
  release on primary-button chords. Fallback overlays stay aligned through
  modal changes and nested scroll.
- Drop seams follow grid spans, track alignment, wrapped flex lines, and
  rotated strips. Stationary offers refresh when target visibility or order
  changes.
- Drop targets respect contained and explicitly linked scrollports. A drag
  that ends during a hover update releases its window and shadow listeners.
- Drag grips retain their initiating pointer across shadow roots and frames.
  Drag ghosts stay aligned through modal and fullscreen changes. Offscreen
  strip and shelf panes retain wrapping widths while awaiting placement.
- Drag ghosts stay above menus and dialogs. Drag targets release unused
  shadow-root listeners, and drops and suppressed clicks stay bound to the
  layer and press that produced them.
- Drag hit testing respects viewport clipping and hidden content. Edge scrolling
  stops when it cannot advance and releases listeners on detached shadow roots.
- Mouse, touch, and pen presses stay with the handle that started them. Nested
  controls keep their gestures, and Escape cancels a drag inside a dialog.
- Changing drag defaults updates the current preview without replacing the drag
  session. Shadow roots and dialogs keep their drag cursor and overlay, and
  touch grips stay usable when their display changes.
- Drop offers use the current target geometry, wrapped layout settings, and
  paint order. A stationary offer refreshes when its options or target change.
- Reordering preserves text editing and nested touch scrolling. Controlled
  transfers commit the source and destination order callbacks together.
- A render that suspends partway through a drag no longer shifts the pointer a held seam or
  window handle reports, when that render would have changed `affordanceHitPad`.

### Strip fixes

- Stepped strips distribute rounding within pane limits and keep a seam's
  grab offset. Overlap mode spends the configured gaps before overlapping
  panes and reports the full protruding extent. A narrow pane keeps its full
  width visible without changing the peek of wider panes.
- A neighbor seam can hold a resize-locked pane at its current rendered
  extent while resizing the unlocked panes on either side of the seam.
- Strip layouts keep turned panes within their slots and leave reveal
  handles reachable in narrow, empty rows.
- In overlap strips, resize seams expose their offset along the row in
  `aria-valuenow`, `aria-valuemin`, and `aria-valuemax`. Home, End, and
  overshoot use the same positions as pointer drags.
- Warp layouts keep sticky seams with their panes, preserve turn and
  collapse metadata, and convert gesture and drop coordinates to the
  layout's own space. Tilt leaves scroll overflow beyond the near edge
  at its normal size.

- A strip inside a strip that sets both `zoom` and `maxItems` blocks the outer seam
  only when its zoomed child is locked against resizing.
- Dragging a strip pane shut beside one with no `share` of its own keeps the row
  proportional: the untouched pane stores the share it renders at. The dragged
  pane used to fall back to pixels.
- A stepped strip under `overflowMode: 'unplaced'` accepts a seam drag when its
  panes store sizes between steps. It used to refuse a drag that fit as drawn.
- A stepped strip seam no longer advertises travel that rounding gives back: when
  the limits of the panes after it fall between steps, Home and End stop where
  the seam does. A step too large for one of those panes is spread over them.
- Dragging a stepped, end-aligned strip seam under `overflowMode: 'unplaced'`
  stops where Home does when the pane before it starts between steps.
- A pointer drag on an end-aligned strip seam continues when the row fills or
  gains slack partway. The press used to end there. Such seams now carry
  `resizeParticipants`.
- In an end-aligned `overflowMode: 'overlap'` strip with no panes overlapping, one
  leftward seam drag takes up the free space and then trades widths, as the
  other modes do. Home reaches the same stop.
- A stepped strip under `overflowMode: 'overlap'` leaves its panes alone when the
  dragged seam cannot move. It used to trade widths under a still seam.
- A turned strip pane with a zero `preferredSize` on one axis is drawn at its
  measurement there, so the row reserves room for the turned box.
- A strip under `overflowMode: 'overlap'` keeps `peek` of every covered pane
  showing when a negative gap alone would cover more.
- Resize handles of sticky strip panes that only meet once the strip scrolls stay
  side by side, so each can still be grabbed.
- A turned strip pane with `hints.aspect` and no preferred or measured size keeps
  that aspect at every angle, when the row caps its cross size, and when zoomed,
  wherever `crossAlign` is not `'stretch'`.
- A strip holding more children than its `maxItems` lets them be reordered.
- In a scrolling strip whose negative gap is wider than a sticky pane, the sticky
  panes after it stay inside the leading edge.
- In a scrolling strip with a negative gap, the handle that shows a pane hidden at
  the end opens back from the longest pane's edge rather than the last pane's.
- A strip under `overflowMode: 'unplaced'` with a negative gap withholds a pane
  that would leave any pane ending past the container, not only the last one.
- A seam beside a nested strip under a `mode: 'flowed'` pager holds for a `lock.resize` pane on any
  of its pages. It used to look only at the panes that fit one page, so it could protect the wrong
  one.

### Layout fixes

- Strategy config specifications accept `'number >= 1'` for bounded
  numeric options. Column uses it to diagnose invalid fixed counts while
  leaving its automatic column layout available.

- Desktop title controls fit beside bottom resize corners on short windows.
  Composite config diagnostics follow class-backed inner options.
- Desktop gestures accumulate through throttled publication and preserve
  move-locked cascade positions. Shaded icon fallbacks keep their display mode.
- Drop acceptance accounts for dissolving groups. Tear-enabled stack wraps
  clear former floating placement and restore the pane's saved size.
- Tilted windows stay under their resize corner and remain recoverable
  above the desktop. Swell keeps strip dividers under the pointer, and
  warped strips preserve zoom and capacity limits for keyboard focus.
- Desktop resizing keeps the opposite edge anchored and uses the visible
  cascade position when shaded windows share the desktop. Minimized icons
  keep their assigned cells and get a visible restore control in a strip.
- Layout strategies can declare rectangle channel keys with `channelRects`.
  Desktop mirroring and warp map those keys with the placements, including
  stack band and tab coordinates.

- Floating panes keep their position when hidden and release it when removed
  or moved to another container.
- Justified packing respects `overflowMode: 'unplaced'` and reports items in
  rows beyond the available height as unplaced.
- Desktop title bands can include a `depth` control that sends the front
  window in its layer to the back or brings another window to the front.
- Desktop `resizable` accepts a list of the resize edges and corners to show.
- `ownStrategy` reports an error when a preset does not name a packing strategy.
- Paged layouts preserve child order across flowed pages, keep assigned drop
  previews on the shown page, and pass page-local coordinates to the wrapped
  strategy. Batch arrivals use the page displayed before those panes arrived.
- Packing strategies fall back to usable preferred sizes, and pocket spill
  honors the selected overflow mode. Wrapped strategies report conflicting
  configuration keys.
- Paged layouts keep sticky headings below the top bar, expose hidden panes'
  reveal handles through wrappers, and place floated panes on the shown page.
  A nested page switcher uses an `inner:` prefix when its ID would collide.
- Grid preset scenarios use their actual nested pane sizes. The Windows
  Start and Grafana presets scroll when their layouts grow. Pixel pages keep
  five rows, let full-page icons reorder, and show the intended widget in
  the fragmented page's picker. Scenario runs preserve explicit null state.
- Pixel icons retain their cell positions and only widgets resize. Grafana
  headings keep their full width and panel moves refuse clipped cells. The
  Launchpad scenarios follow the saved page, dock icons keep their colors,
  and ANSI modifier names distinguish the left and right keys. Windows 8
  tiles can resize, and Periodic Table elements can move into empty cells.
- The Explorer pack preset shows file names that wrap to match their tile heights.

- An inner desktop preserves the configured height of minimized icons projected by its outer desktop.
- Resizing a zoomed desktop window after a viewport change preserves its displayed extent on the untouched axis.
- End-aligned grid seams advertise the same positions that Home and End reach.
- A grid pane can return to its starting span after shrinking during the same drag.
- Grid visibility waits for a viewport when the fitted column count can change which panes appear.
- Split row resize seams follow frozen columns and their own sticky row.
- Compact grids give later feasible pins the slots that earlier pins could not use.
- Fit-oriented grids include replacements for colliding cells when choosing their column count.
- Pixel culling searches ordinary collapsed grid rows without remeasuring each discarded prefix.
- Compact grid diagnostics report capacity collisions using the packed rows.
- Even and between alignment keep overlapping rows and columns within the viewport when their full interval fits.
- Grid share tracks retain their gap across collapsed rails, and drops in that gap target the preceding open track.
- Fit-oriented grids with retained empty rows choose columns using the drawn cell height.
- Bounded grid drops check span fit, retain existing panes on arrivals, and allow reorders above the item cap.
- The Windows XP cascade demo describes when windows wrap and cover earlier title bars.
- The twm icon manager demo reports its eight initially iconified xterms.
- The unplugged-monitor demo keeps the recovered window title bars reachable above Xcode.
- Both FancyZones windows start with unobstructed drag handles.
- The FancyZones priority grid gives its center zone twice the share of either side.
- The FancyZones demo explains how to fill a zone with a plain drag.
- FancyZones and unplugged-monitor title bars no longer display inactive window controls.
- Mirrored grid span drags start from the span captured at press time.
- Floating grids use the same cell displacement policy for probing, admission, and layout.
- The config check reports a required option of a wrapped strategy once, in the bag the strategy
  reads. It reported a flat one as missing beside a filled `inner`, and missed one whose name
  the wrapper also uses.
- The config check reports a grid `tracks.cols` or `tracks.rows` that is not a list, and any
  other key in `tracks`. It used to take such a value as set: it called `maxCols` ignored,
  and hid the `maxItems` conflict that makes the grid throw.
- Dragging a zoomed window under `lock.resize` keeps it zoomed at the size it shows. If its
  desktop had been resized since the zoom, the drag shrank it to the old size.
- Restoring a zoomed window works when its stored `size` was unusable, such as `'auto'` or
  `{ w: null }`. The zoom saved that value, could not read it back, and zoomed again.
- Resizing a grid nested two wrappers deep in a flowed pager saves only its tracks. The pager's
  own `overflowMode: 'unplaced'`, or a nested pager's `mode: 'flowed'`, was saved with them and
  outlived a switch to assigned pages. Replacing a nested pane under another id did the same.
- A card on another page of a pager, or withheld by `column`, has its content height measured at
  the width it will be packed at. It was measured at the container's width, and appeared that
  wide when its page was first shown.
- `pageStrategy(…).layout` called with a preview whose `insertItem` is not among the items yet
  lays that child out on the page it would join. It was left out of the preview.
- A compact grid inside a pager with `drop: { cell: 'displace' }` keeps a pane above the one it
  displaced. The hit-test read the pager's `drop` and the layout did not, so the drop previewed
  one row and committed another.
- A window dragged in from another container onto a page of a warped desktop lands where it
  is dropped. Its size was not known, so its corner could miss the point.
- A flowed pager over `justified` finds a row of photos that fits the page at any length. It
  tried 1, 2, 4, and 8 photos, so a page where only three fit showed none of them.
- A flowed pager over `shelf`, `skyline`, or `column` lays out a card too big for the page once.
  It used to lay out every later card behind each one, so a gallery of hundreds took a pass
  over all of them per page.
- A copy of `desktopStrategy()` with another `name` raises a window by its rank, as
  the original does, instead of reordering the container's children.
- Splitting a cascaded desktop window in place leaves the windows after it where
  they were. A position is stored only when the cascade would move the new group.
- Every icon in the Pixel grid presets has a saved cell, so removing one from the
  mixed or fragmented page no longer shifts the rest.
- `presetGridScenarios` extracts a grid nested under a stack, or under any other
  strategy a tree preset can name. It used to throw.
- `presetGridScenarios` hands a paged grid exactly what its pager does: an empty
  assigned page stays empty, and a flowed page leaves an item that cannot fit
  unplaced instead of squeezing it.
- Tearing a tab into a tilted floating layout places it by the height it draws at,
  so it lands on the requested point.
- Under `snap: 'fill'`, a floating pane in a tilted or swelled layout keeps its grab
  point under the pointer, whether it was free or leaving a fill.
- In a tilted grid, the space drawn between two rows belongs to the row above, as a
  flat grid's gap does.
- A warped strategy with a `cellAt` hook gets `preview.cursor` at the same point
  `cellAt` gets.
- A warp followed by a tilt measures scrollable overflow with the pointer its inner
  passes ran with, and keeps an `overflow` that a custom pass reports itself.
- The north corners of a desktop window under `swell` stay under the pointer while
  resizing, as the south corners do.
- `swell` transforms registered channel rectangles even when a layout places no
  children, and a pane that a custom pass withholds has no flat rect for a
  placement proposal to match.
- A grid row divider under a magnifying `swell` splits into one handle per
  column, as it does under a lift, so each handle sits on its cell's drawn edge.
  Its id is `track-y-0:col-0` rather than `track-y-0` while the swell is active.
- Dragging a resize handle across the swell axis keeps it under the pointer, where
  a grid span used to snap to the next row or column early.
- Dragging a tilted desktop window taller than the desktop moves it steadily with
  the pointer, where a small title drag could send it far away.
- Under a warp, a frozen grid cell that spans rows or columns clears the widest
  frozen neighbor in any of them, and a frozen track with no frozen cell before
  it in its own row or column closes up by the drawn size of the track before.
- `emacsFrame` keeps a side window at its fraction when the side across from it
  closes, and drops the pin, width and preferred size `main` was saved with,
  which could take the left side's place or room. With two sides that leave the
  main area less than their mean fraction, such as 0.4 and 0.4, closing one
  still widens the other.
- `fromI3Layout` gives a window saved without a `percent` the mean of its
  siblings' percentages, as i3 does. It used to take whatever they left when
  that was more.
- `fromI3Layout` lays out a window saved on its own, keeps an empty container
  that names its `layout` as a container, and refuses a save with windows in
  `floating_nodes`, which it used to leave out without saying so.
- Column pockets validate both dimensions. Warp strategies can declare
  channel-rectangle attachments explicitly. Zoomed desktop panes stay fitted
  when the viewport changes, and compact title controls leave room to resize.
- Grid track fitting preserves wider spans and fractional fixed columns.
  Resize uses the pressed row's pitch. Compact grid drops can insert before
  panes already placed by flow.
- Grid seams follow the rows and tracks that the resize will draw, with
  consistent pointer and keyboard movement. Span bounds and cell drops
  follow the fitted grid capacity.
- Flowed pages find fitting rows with fewer layout passes. A float dragged
  out of a filled pane keeps its grab position in scrolling content.
- A pager with its bar on top moves every part of a grid's column seams, so a
  tilted page draws them in the right rows.
- Desktop raises and Depth controls keep cascade positions and child order.
  Raises update the pane's paint rank and emit `node.placementChanged`.
  Shading keeps the title at its displayed position, and restoring an icon
  keeps move-locked neighbors in place.
- Desktop icon previews and drops use the same cell rules. Floating a tab
  clears carried icon state, and the foreground windows paint above icon
  controls.
- Tilted layouts preserve floating grab points and keep frozen grid tracks
  spaced at each depth.
- Grid fit sizes cells using the packed rows. Compact grids can accept a pane
  beside a span that was already unplaced, whether that span has a cell or flows
  and fits no hole.
- The Blender presets in `windease/nuts` no longer let one seam destroy a
  split that holds several editors, and an area left after a merge fills the space.
- Config diagnostics check an inner strategy's conflicting options by that strategy's
  own schema when they are given flat. `desktopStrategy` used to miss a conflict over
  a key it declares too, and to report one over a value only it accepts.
- `withStrategy` in `windease/nuts` drops the config keys the new strategy does not
  read, such as `columnWidth` on a switch from `column` to `shelf`. They used to
  stay and be reported as unknown.
- `packItemCount` no longer counts an inherited property as children when a pack
  preset's root id is the name of one, such as `constructor`.
- The `staircase-widths` pack preset steps from 600px down in a 600px atlas, so every
  item adds a segment to the skyline outline. Growth used to stop at the sixth item.
- The MSDF, CJK, power-of-two, stb, Google Keep and phone newspaper pack presets
  describe the fixtures they ship.
- `runScenario` in `windease/nuts` hands the strategy the `pointer` and `preview` of
  the input it is given. It used to drop both.
- `malformedRects` in `windease/nuts` also reports a placement whose `turn` has a
  negative or non-finite size or angle. It used to check only the reserved rect.
- `runScenario`, `malformedRects` and `outOfBounds` in `windease/nuts` return ids of
  the type the strategy or placements use, such as `NodeId`, instead of `string`.
- Raising a pane that floats over a desktop, under `floatingStrategy(desktopStrategy())`,
  puts it above the other floating panes. It used to write a `rank` the floating layer does
  not read. A desktop window is no longer ranked against the panes floating over it.
- Raising a desktop icon leaves its `rank` alone, since the icon layer sets the depths of its
  icons and does not read it. The icons of a desktop inside a desktop are still ranked.
- Under a desktop's `minimize: 'icon'`, a shade standing in for an icon that the full icon layer
  left out draws beneath the open windows of its layer, as an icon does. It used to keep the
  window's depth, so a raised window could stay behind it.
- Grid configuration diagnostics flag orientation when a fixed cell width
  determines the column count.
- Grid resize deltas follow the rendered seam under alignment, and a zero
  delta preserves fractional track sizes.

### Split fixes

- Strict splits check retained spacing, existing panes, the configured strip
  axis and grid cells. New panes keep the requested minimum size.
- Split wrappers inherit the original pane's grid placement and selected tab
  slot. Flattened panes keep their supplied order around pins, and unsplitting
  restores the survivor's outer slot without carrying over inner resize state.
- A one-row split at a root uses direction `x`. Two-axis requests for that
  shape are refused before creating an empty column.
- Saved placements keep independent nested values. Indexed grafts keep the
  saved cell and lock, and legacy split snapshots retain direction, gutter
  spacing, and the translated slots of their pinned panes.
- Loading a snapshot in place records one history step. Snapshots preserve saved pin slots and migrated split limits and locks.
- Flat migrations keep all saved visible panes in strict splits. Loading a
  snapshot skips the remaining children of a parent rejected by a callback.
- Snapshots copy nested data, keep stable tree order, and check focus before
  replacing a store. Hydration also restores unlisted roots before their children.
- Older snapshots retain vertical stacks, binary split capacity, and nested
  split layouts whose saved state omitted hidden panes. Grafts preserve saved
  IDs and respect the destination's pin rules. Standalone restores ignore
  legacy parent-relative locks.

- Recursive splits saved before their first layout migrate with their nested resize seams intact.
- Migrated split panes fill the available space even when a fixed-size sibling is hidden.
- A strict `split` with `direction: 'both'` is accepted beside a fixed-width pane, or with
  `fill: false`, when every pane can be drawn at its floor. It used to be refused because
  the columns it makes did not count their panes' floors.
- A strict `split` of a row that holds a group refuses when the panes inside the group would
  not fit, as it does for a flat row. It used to count the group as needing nothing.
- A strict `split` or `splitInto` is judged by the tree it leaves, then taken
  back if a pane does not fit, so a collapse policy is asked about the real
  wrapper, row, or column. A flatten or a root split used to ask about the tree
  before it.
- A stack keeps showing its default tab when that tab is split beside a pinned
  one.
- Older version-5 snapshots recover surviving panes and their pin slots when
  linked records are missing. A single warning identifies the affected IDs.
- Strict splits preserve outer slot sizing and check the projected layout
  after collapse and config changes.
- Snapshot restore handles wide and deep trees, selects grafted tabs after
  registering their children, and preserves pinned slots and first-pane
  sizing in legacy splits.
- Splitting a turned pane keeps its slot when the strip has `crossAlign` set and gives the pane
  more room than its footprint, through a share or a fixed width past `maxSize`. The new
  group could be drawn taller or shorter than the pane it replaced.
- Splitting a root with `hints.render: 'flow'` clears that hint, so the strip or grid the split
  asks for is drawn. The root used to stay in flow, with no gutters.
- A strict `split` or `splitInto` counts the panes the mounted host's `includeChild` lets
  through, and throws `NoSpaceError` when the host would leave out a pane the split makes.

## 2.5.0

### Added

- **`<DragProvider touchHold={{ delay, slop }}>` tunes the touch hold.** The
  450ms a `touchScroll: 'hold'` press holds still and the 8px it may drift were
  fixed; both now take the provider's values, for reorder children and
  `DragHandle` alike. The **Reorder / Touch Hold** story picks the delay.

### Changed

- **A resizable grid finds its seams' reach about twice as fast.** Its cell
  packer keeps one bitmask per row instead of a byte per cell; the worst
  measured case, 100 panels alternating 10 and 8 wide, went from 360ms to
  170ms a layout. Every layout and reach is unchanged.

- **`LayoutItem.placement` carries the whole placement bag**, custom keys
  included, so a strategy reads `item.placement.pinned` or a key of its own
  from the same field as `size`. `LayoutItem.meta` is deprecated: it is the
  same object until 3.0, when it carries the node's own `node.meta` instead.
  Built-in strategies still read `meta` from an item built by hand. The
  **Custom Strategy / Placement Keys** story is a strategy written against the
  public API, reading its own key through a drag, a drop refusal, and a
  save and restore. See
  [Breaking changes](README.md#250--layoutitemmeta-renamed-placement).

### Fixed

- **A viewport change no longer animates after all when another render lands
  before the next frame.** A container dropped its settle transition only for
  the render whose viewport changed. The browser compares styles once per frame,
  so a second render in the same frame put the transition back, and panes eased
  from their old size. Nested containers then measured the in-between sizes and
  could raise "ResizeObserver loop completed with undelivered notifications".
  The transition now stays off for two frames after a viewport change.

## 2.4.0

### Added

- **`transaction.end` carries `threw: true` when the callback threw**, so a
  history listener can tell a transaction that finished from one that left a
  partial mutation behind. The payload is unchanged otherwise.

- **`touchScroll: 'hold'` drags by touch after a press and hold**, so a swipe
  still scrolls a list whose every row reorders. A finger held within 8px for
  450ms picks the source up; moving sooner leaves the touch to the page. It is
  a `reorder` container config key, a `<DragHandle touchScroll>` value, and a
  `useDragHandle(id, { touchScroll })` option. The **Reorder / Touch Hold**
  story shows it.

- **Drops onto a paged grid target the page shown.** Under
  `pageStrategy(inner)` in `'assigned'` mode, `inner.canAccept` is judged
  against the page shown, so a full page refuses a drop, and `drop.cell` lands
  a child in the free cell under the pointer. Strategy `canAccept` takes a
  third argument, `{ state, sourceId }`, and `cellAt`'s input gains `state`;
  both are optional. The **Paged grid / Cell drop** story shows it.

- **A custom `dropIntent` can place a drop on a later page.** Its context
  gains `visibleIndex(seam)`, which turns a seam counted among the `rects` it
  was handed into the `insert` index a drop expects; the two differ wherever a
  strategy draws fewer children than are visible, as a paged container, a
  stack, and a grid's overflow do. The tiles in **Pages / Flowed** drag with a
  resolver that uses it.

- **`drop.wrap` puts a split-dropped pane in a container of its own.** A
  splitting container that names one, `{ strategyId, kind?, config?,
  allowsPinning?, autoPrune? }`, wraps the pane a split drop places, unless the
  pane already has that strategy. The Golden Layout and Dockview presets wrap
  in a one-tab stack, as both products do.

- **`withReorder(preset, mode)`** (`windease/nuts`) sets `config.reorder` on
  every container of a preset that leaves it unset.

- **A stack inside a splitting container can be split by a drop on its edge.**
  While the cursor is over the pane a stack shows, the nearest enclosing
  `splitOnDrop` container asking for a split there takes the drop; over its
  tab band the stack keeps it. Other nested containers keep their own seams. `DropTarget` gains `splits` and `cedes`.

- **The strip a split drop creates takes `reorder`, `touchScroll`, and `drop`**
  from the container it splits, under `splitConfig`, so a pane dropped into a
  split can be dragged again.

- **`floating`, `desktop`, `page` and `warp` forward `getDropPreview`** when
  their inner strategy has one, reshaping its answer as their own layout does.
  `getDropPreview`'s input gains `state` and `pointer`, and its answer may carry
  `affordances`, `unplaced`, `overflow`, `channels` and `sticky`, which the host
  now keeps, so handles and page switchers stay up during a drag. Grid's answer
  carries all of them. The answer's type is exported as `DropPreview`.

### Changed

- **Desktop's `overflow` and `resize` are renamed `overflowMode` and
  `resizable`**, as strip and grid already call them, along with
  `placement.resize`. The old names are deprecated and still work until 3.0.
  See [Breaking changes](README.md#240--desktops-overflow-and-resize-renamed).

- **Justified rows have a floor by default.** `minRowHeight` defaults to half
  of `rowHeight`, so the row breaks no longer crush a run of panoramas into
  one row a few pixels tall. A layout whose rows all stay above half the
  target is unchanged; `minRowHeight: 0` restores the old breaks.

- **The Exotic grid and tree presets declare how their panes drag.** The
  home-screen, Launchpad, and Windows 8 grids set `reorder: true`; Grafana,
  Windows 11 Snap, every tree preset, and Photoshop's workspace set
  `reorder: 'handle'`, so a pane moves by its title bar, or a floating panel
  by its tab. The Excel, periodic-table, and keyboard presets set
  neither, so their cells no longer drag in the stories, matching the products.

- **The i3 preset's stacked containers set `tabs: 'stacked'`** rather than a
  fixed `headerSize`, so a window moved into one adds a 20px title bar, as i3
  does.

- **The FancyZones preset sets `snap: 'fill'`** in place of `snapToPanes`, so a
  window released over a zone fills it, as FancyZones does, and takes its own
  size back when dragged off.

- **The Launchpad presets page their apps.** `lp-page` is a flowed
  `pageStrategy(grid)`, so the 40-app preset shows 35 on its first page and the
  other five on a second, behind page dots, and an app dropped on a full page
  pushes the last one onto the next rather than being refused. A host that
  renders the grid presets registers `page-grid`; the new `GRID_STRATEGIES`
  holds every strategy they name.

- **A `tmux-zoomed` strip preset** saves one of three panes zoomed with
  `zoom`, the first preset to set it. The **Exotic / Strip** story's Zoomed
  picker sets or clears any preset's zoom.

- **The Golden Layout and Dockview presets set `drop: { split: true }`** on
  their rows and columns, so a tab dropped on a stack's edge splits it.

### Fixed

- **`deserialize` and `graft` reject a snapshot that links to a node it lacks.**
  A `childOrder` or `rootIds` entry with no node was skipped, so a damaged
  snapshot loaded as a shorter tree, and an in-place `deserialize` replaced the
  live tree with it. Both now throw `InvariantViolationError`
  (`missing-child`, `missing-root`) before touching the store.

- **An instant `turnTo` that cuts a running turn short lands inside its
  history bracket.** The bracket closed first, so a history integration
  snapshotting on `transaction.end` recorded the mid-turn angle and missed the
  final one.

- **Changing one key of a declared container config no longer rewrites the
  others.** The whole declaration was re-sent whenever any key changed, so
  changing a stack's `headerSize` snapped its tab back to the declared
  `activeId`. Only the keys whose declared value changed are written now.

- **A config change made while a `<Zone>` or container `<Panel>` is
  arrange-locked applies when the lock lifts.** It was recorded as applied and
  then lost until the prop changed again. `reconcileContainerConfig` now
  returns the declaration its next call should diff against.

- **`preserveStoreOrder` keeps children the binding never observed in their
  store slots.** They were moved after the observed ones, so a pane registered
  imperatively between two JSX panes jumped to the end on the next render. A
  `ChildSort` may now place imperative ids itself; ones it leaves out are still
  appended.

- **A forced `stackNodes` or `splitInto` that builds a new group no longer
  throws halfway.** `force: true` passed the lock checks but was dropped on the
  inner moves, so a move-locked source threw `LockedError` after the group was
  built and the onto-child moved into it, leaving a half-built group.

- **A panel added under a mounted zone no longer updates the zone mid-render.**
  Registering the new node during its first render invalidated the zone's
  layout, and React warned "Cannot update a component (`ZoneWithLayout`) while
  rendering a different component (`Panel`)". The zone now hears of the change
  from the panel's layout effect.

- **`HistoryController` rejects a `NaN` capacity.** It used to slip past the
  clamp and disable eviction, so the stack grew without limit; it now throws a
  `WindeaseError` with code `invalid-history-capacity`. A fractional capacity
  rounds down, and `Infinity` still keeps everything.

- **The types load under `moduleResolution: NodeNext`.** `dist/layout/turn.d.ts`
  imported `../layout-types` with no extension, so a NodeNext project checking
  library types got TS2835, and the layout types behind it fell back to `any`.

- **A drag within a grid previews the reorder.** The other children used to
  hold still until the drop, because grid's drop preview left a child dragged
  within its own grid at its old index; the **Grid / Dock** library now makes
  room while the pointer is down. Grid's `layout({ preview })` also applies a
  previewed `cell` now, as its `getDropPreview` already did, so the two agree.

- **A drop previewed into a paged container shows on the page shown.** Under
  `pageStrategy`'s `'assigned'` mode the dragged child was counted on page 0,
  so its preview showed only there, and the layout never reported
  `isPreview`; it now previews where `land` puts it.

- **A scrolled container stays where it was when content past its left or top
  edge comes and goes.** The compensating scroll counted a margin the `style`
  prop had pinned (or `fit` had left off), so it scrolled for a margin the box
  never got, and at the far end of the scroll it compensated a shrinking margin
  twice, after the browser had already clamped it. Sweeping the cursor across
  the duel board's hand while it was scrolled to its end left it 88px short.

- **A resizable grid of flowed items under a row cap lays out 18–28× faster.**
  200 panels of 6×8 cells in 24 columns under `maxRows: 420` took 1.97s per
  layout and now take 0.07s; 100 under `maxRows: 220`, 0.39s to 0.02s. Grids
  whose panels leave columns empty in every row were slowest and gain most:
  100 panels 7 cells wide under `maxRows: 272` now take 0.07s, and 100
  alternating 10 and 8 wide under `maxRows: 400`, 0.65s. The seams' reported
  ranges are unchanged.

- **A drop onto a later page of a paged container lands on that page.** The
  built-in drop resolver counted its index among the children drawn, while a
  drop's index counts every visible child, so a drop on page 2 inserted on
  page 1. The same held for a stack's hidden tabs and a grid's unplaced
  overflow. A custom `dropIntent` still returns an index among visible
  children.

- **Every strip seam follows the pointer under `justify: 'between'`.** Only the
  first did: a pane's growth narrows every gap, so in three 100px panes in a
  600px row a 40px drag on the second seam moved it 20px. The pane now grows by
  as much as it takes for its seam to land under the pointer, here 80px. The
  same holds when shrinking a pane in a full `'center'` or `'between'` row,
  where the free space it opened moved the seam half the drag.

- **A strip seam follows the pointer in a full row whose panes fill around it.**
  A pane before the seam sized by `placement.share`, or left to fill, took up
  half of what the dragged pane gave or gained, so the seam moved half the
  drag, under every `justify`. And shrinking a pane in a full `justify: 'end'`
  row opened the space before the row, leaving the seam where it was. The
  panes after the seam now take the change and the ones before it hold.

## 2.3.0

### Added

- **`<Panel settleMs>`** sets the settle duration for the children of a
  `<Panel>` promoted to a container, as `<Zone>` and `<Container>` already
  allow. `LayoutInfo` gains `mode` (`'placed' | 'flow'`).

### Changed

- **Seam join is now called burying a pane.** `overshoot: 'destroy'` replaces
  `overshoot: 'join'` and `joinOnOvershoot`, `buryThreshold` replaces
  `joinThreshold`, and `trackBury`, `commitBury`, `affordance.bury` and
  `[data-bury-armed]` replace their `join` names. The old names are deprecated
  and still work until 3.0. See
  [Breaking changes](README.md#230--seam-join-renamed-bury).

- **A throttled store publishes machine state, not just records.** Under a
  `throttle` policy, a node held by dwell now reports its published
  `lifecycle`, `focus` and `transit` state; before, the published record shared
  truth's machines and showed the new state at once. `send` on a published
  record still acts on truth. A consequence: under a throttle,
  `getNode(id) !== getNodeTruth(id)` even after a flush.
- **`deserialize` and `graft` validate the whole snapshot before changing
  anything.** A duplicate child, a parent and child that disagree, a root with
  a membership, two nodes sharing an id, or a node no root reaches throws and
  leaves the store as it was; before, an in-place `deserialize` could leave it
  half-restored. `graft` rejects nodes its root does not reach instead of
  dropping them.
- **`splitInto` refuses a `resize`-locked pane whose `size` or `share` it
  would clear**, before changing anything, instead of clearing it.

### Fixed

- **Changing a preset's `placement`, `lock`, `hints`, `meta`, `pinned` or
  `config` prop no longer makes React warn "Cannot update a component while
  rendering a different component".** After mount, presets apply these props
  to the store in a layout effect instead of during render.
- **Unregistering a node mid-turn no longer breaks every later frame.**
  `store.tick` threw on each frame afterward and left the `'turn'` transaction
  open, which stopped undo.
- **`unsplit` works on groups that coalesce.** It threw on any `autoUnsplit` or
  `autoPrune` group with two or more children, which is every group
  `splitInto` and `stackNodes` build. `unregisterNode(id, { rehome })` no
  longer throws when `id` is an `autoPrune` container, and a `moveNode` within
  one parent no longer dissolves a one-child `autoUnsplit` group.
- **`stackNodes` and `splitInto` check their locks before changing anything.**
  Stacking onto an existing stack moved the node and then threw on the stack's
  `arrange` lock; it now shows the new tab regardless, as `setActiveChild`
  does. `splitInto` no longer applies a stale pin index when the source's
  `autoUnsplit` parent dissolves during the split.
- **A destroy lock holds on a throttled store** when the locked node was
  registered in the same tick.
- **Focus leaves a container that is destroyed or hidden.** It now moves
  outside the container and emits `focus.successor`; before, destroy cleared
  focus silently and hide left it on a node off screen. The successor also no
  longer returns `null` when the only focusable nodes sit under a root that was
  never explicitly shown, and "position N of M" counts only siblings on screen.
- **`deserialize` keeps child order under `raise: 'focus'`.** Restoring focus
  raised the focused child, so every undo restacked windows.
- **`graft` re-pins a pinned subtree root where it lands**, rather than at the
  index it held in the parent it was serialized out of.
- **`ContainerHost.layout()` drops a child as soon as it is unregistered**,
  rather than after the next store notification. `getDropPreview` now passes
  content-sized panes their measured `natural`, so the preview matches the
  layout the drop commits.
- **Drag and drop:**
  - A browser `pointercancel` (a scroll takeover, a system gesture) cancels
    the drag instead of committing the drop.
  - A drag ends only on its own pointer's release; a second finger lifting no
    longer drops it.
  - A stack or split onto a child of an `arrange`-locked parent shows as
    rejected on hover, instead of accepted and then failing on drop.
  - A drop lands at the slot the preview showed when the container holds
    hidden or never-shown children; before, a drop after the last pane could
    land before it.
  - A drop whose target unregistered mid-drag cancels with `'unregistered'`,
    and the element loses `data-drop-target`. A drop re-checks `accepts`,
    `acceptPolicy`, `canAccept` and the locks against the store as it stands.
- **Layout strategies:**
  - `pocket` on `shelf`, `column`, `skyline` and `justified`: small items the
    pocket cannot hold no longer land on top of the flow, and are no longer
    dropped when there is no pocket. They pack below the rest under the
    container's `overflowMode`.
  - `grid` no longer drops a pinned child that fits only when pins are placed
    first, such as a 2×2 pin under `maxRows: 2`.
  - `grid`'s `cellAt` measures the grid as shown during a drag, so a visibly
    empty cell accepts the drop when auto columns would change without the
    source. Its config check accepts `orientation: 'fit'`.
  - `strip` reads `maxItems` as a whole count: a fractional cap no longer lets
    layout keep one more item than `canAccept` allows, and a non-finite cap is
    ignored rather than sending every item to `unplaced`.
  - A zoomed `stack` child ignores a negative or non-numeric `padding`, as the
    unzoomed layout does.
  - The `LayoutEvent` docs now say gesture deltas are per move, as every
    shipped `reduce` already treats them, not cumulative.
- **React bindings:**
  - Preset panes (`<Panel>`, a nested `<Zone>`) no longer remount their
    content on first placement, on a tab switch, or on a hide and show, so
    effects, iframes and component state survive. A withheld or hidden preset
    pane stays mounted with `display: none`, and drops `data-node` while it is.
    A root `<Zone hidden>` is now hidden too.
  - `<Panel hidden>` inside a laid-out zone is no longer drawn in normal flow
    over the placed panes; `hidden` on first mount no longer throws; and the
    prop no longer triggers React's "Cannot update a component while rendering
    a different component" warning.
  - `<Container>` keeps one box element as it switches between empty, flow and
    placed, so its ResizeObserver no longer ends up watching a detached
    element.
  - A seam or reveal handle that unmounts, or whose pointer is canceled,
    mid-drag ends the drag, so settle animation resumes and
    `data-workspace-dragging` clears.
  - `useChildren` and `useRootNodes` return current records after `setMeta`
    or a hide.
  - `<Zone>` and a laid-out `<Panel>` follow `<Container>`'s settle rules: no
    animation during a resize gesture here or above, under
    `prefers-reduced-motion` (now followed live, in all three), or on a
    viewport resize.
- **Wrapping strategies forward every hook their inner strategy has.**
  `floatingStrategy` and `desktopStrategy` forward `command` and `land`, so a
  `pageStrategy` inside either still pages and still pins arrivals to the page
  in view. `pageStrategy` hands a command it does not know (anything but
  `page` / `next` / `prev`) to its inner strategy, and runs the inner `land`
  after its own. `warp` answers `cellAt` through its passes' inverses, so
  grid's `drop.cell` works under a warped grid. `floatingStrategy` no longer
  hands its floating children to the inner strategy's `reduce`. Under
  `pageStrategy`, `canAccept` and `cellAt` stay unforwarded, since neither is
  told which page shows.
- **A child registered and never shown takes no room.** Layout skipped only
  `hidden` and `destroyed` children, so a `mounted` one got its slot and, in a
  resizable `strip`, a live seam, while `Container` renders only `visible`
  children: an empty gap. Layout now places only `visible` children, matching
  what renders.

## 2.2.0

### Added

- **`align` on `gridStrategy`**, `justify` for rows: where leftover height goes
  when fixed cell heights or pixel row tracks leave the container taller than
  the rows. Same values as `justify`; rows move as whole tracks.
- **Close, minimize, and zoom boxes on desktop windows.** `desktopStrategy`
  takes `controls`, the boxes each title band carries in order, and
  `controlsSide`, the end they sit at; a window's `placement.controls` overrides
  them, and `[]` turns them off. `minimizable: true` still works and means
  `controls: ['minimize']`. Close emits the new `node.closeRequested` event for
  the host to answer, also sent by the new `requestClose`. Zoom fills the desktop
  and keeps the rect it replaced in `placement.zoomRecord`, restored by a second
  press or a drag of the title band. `listOf` lets a `configSpec` check a list
  key. See [Desktop windows](README.md#desktop-windows).
- **`useStack` reports the tab band.** Called inside the stack's own layout —
  its `overlay`, an affordance renderer, or a child — it returns `band`, and
  each tab its `bar` under `tabs: 'stacked'`, read from the channels
  `stackStrategy` already emits. Elsewhere both stay undefined.
- **`autoPrune` removes a container a removal leaves empty.** Set it with
  `store.setAutoPrune`, `createNode`'s container, or a preset node. An
  `autoUnsplit` parent it leaves with one child collapses in the same
  transaction. The Golden Layout translator sets it on every stack, so a stack
  whose last tab is dragged out is removed, as in Golden Layout.
- **A floor for justified rows.** `justifiedStrategy` takes `minRowHeight`,
  the counterpart of `maxRowHeight`: a row takes one photo fewer rather than
  shrink below it to fill the width. The `flickr-justified-rows` preset in
  `windease/nuts` sets it to 240, Flickr's −25%. See
  [Justified rows of photos](README.md#justified-rows-of-photos) and the
  **Justified** story's min row height slider.

- **Tiebreaks in a packer's `sort`.** `shelf`, `skyline` and `column` take a
  list of orders, compared in turn: `sort: ['height', 'width']` places the
  tallest first and the widest among equal heights. The
  `stb-strip-among-tiles` preset uses it, as stb_rect_pack sorts. Strategy
  authors can declare such a key with `oneOrList(values)` in a `configSpec`.
  See [Sorting before packing](README.md#sorting-before-packing).

- **Drop a grid child into the cell under the pointer.** `drop: { cell: true }`
  on a grid makes a drop over an empty cell write the child's `placement.cell`,
  in the same transaction as the move, where a drag always dropped it into the
  flow. A new `{ kind: 'cell' }` drop intent carries it, and
  `LayoutStrategy.cellAt` is the hit-test, which grid implements. See
  [Putting a grid child at a cell](README.md#putting-a-grid-child-at-a-cell).

- **Grid cells stick while the sheet scrolls.** A grid cell's
  `placement.sticky` is `'y'` to hold at the top edge, `'x'` at the left, or
  `true` for both, as Excel's frozen headings and row numbers do. Sticky
  tracks stack in order, a sticky track's seam moves with it, every seam
  draws above the headings it crosses so a width drags from the heading row,
  and the cells
  report through `LayoutResult.sticky` as a strip's sticky panes do. See the
  **Frozen headers** grid story. The `excel-frozen-panes` preset in
  `windease/nuts` uses it: the sheet is now 10 × 30 cells that scroll both ways
  instead of a `maxRows` trim to 6 rows.

- **Composite config nests under `inner`.** `floatingStrategy(inner)` and
  `desktopStrategy(inner)` hand `config.inner` to the strategy they wrap, as
  `pageStrategy` already did, so `{ inner: { gap: 4 } }` is the shelf's gap
  and not the desktop's. A config with no `inner` still works flat. The config
  check now reads nested specs: a typo under `inner` is traced as
  `inner.gapp`, and a flat inner key beside `inner` as ignored. The composite
  presets and the Tear-out story use the nested form.

- **`autoUnsplit` at registration, and in presets.** `createNode`'s `container`
  takes `autoUnsplit`, and a `PresetNode` takes `autoUnsplit` and
  `allowsPinning`. The Emacs preset's main split collapses when a window is
  dragged out of it, and Golden Layout's translator sets both flags.

- **Removing a zone can keep its panels.** `store.unregisterNode(id, { rehome:
  targetId })` moves the zone's children to `targetId` and then removes the
  zone, in one transaction. Before, removal always destroyed everything in the
  zone, panels the user dragged in included. A lock that refuses the move
  throws and changes nothing unless the call is forced. `<Zone rehome>` and
  `<Panel rehome>` do it on unmount. See
  [Workspace: seams between separate roots](README.md#workspace-seams-between-separate-roots).

- **`store.getRoot(id)`**: the root zone a node sits under, or the node itself
  for a root. With it, "which zone holds focus" is
  `store.getRoot(store.focusedId)`. See
  [Workspace: seams between separate roots](README.md#workspace-seams-between-separate-roots).

- **`<Workspace>`: seams, hiding and zoom for zones that are separate roots.**
  Root zones placed by your own CSS could already trade panels and keyboard
  focus; now a `seams` entry draws a draggable seam between two of them,
  `overshoot: 'hide'` on it hides a root pushed past its floor and leaves a
  handle to drag it back, and `hints.zoom` on a root, or the `zoom` prop, lays
  one root over the rest. Each
  root sits in a `<WorkspaceRoot>`, which takes the dragged size as an inline
  `width` or `height`. The size is stored on the root as the new
  `hints.size: { w?, h? }`. `arrangeWorkspace` and `dispatchWorkspaceSeam` are
  the same thing without React, over boxes the host measures. `lock.resize` on
  a root freezes the seams beside it, and a sized root whose neighbor is hidden
  is marked `data-workspace-fill` so CSS can give it the room. See
  [Workspace: seams between separate roots](README.md#workspace-seams-between-separate-roots).

- **Keyboard move for floating items and desktop windows.** Their drag handle
  is now a tab stop named "move …", and the arrow keys move the item one
  `affordanceKeyStep` per press on the axes it can drag along. `Affordance`
  gains `travel: { x?, y?, step? }`, which a strategy sets on a handle that
  moves freely and so has no `bounds` to report. `floatingStrategy`'s handle
  now carries `label: 'move'`.

- **Focus and a screen-reader tree for a canvas host.** No new API: a
  `<Container>` whose chrome draws nothing leaves an invisible, focusable,
  named proxy over each pane the canvas paints. The recipe is in the README
  under [Canvas hosts](README.md#canvas-hosts) and runs as the **Canvas host**
  story.

- **`oversize` on a strip.** Under `overflowMode: 'unplaced'` the first pane
  is placed even when it alone is longer than the container, and was always
  clamped to it. `oversize: 'overflow'` lays it out in full and reports the
  excess as `overflow`.

- **`collapsePolicy` in a grid.** `gridStrategy` now honors the store's
  `collapsePolicy`: a column or row whose every child is an empty container the
  policy collapsed is held at the policy's extent, and the other tracks take
  the room. See
  [Collapsing a container that empties](README.md#collapsing-a-container-that-empties).

### Changed

- **`maxRowHeight` now steers justified row breaks.** Breaks that keep every
  row at or under it win over breaks that only deviate less from `rowHeight`,
  where before a row past it was merely left ragged. A layout that set
  `maxRowHeight` may break its rows differently.

- **`placement.share` is per axis.** It takes `{ w?, h? }`, like `size`, and a
  seam drag writes that form, so a pane moved from a row into a column no
  longer reads its width share as a height. A bare number is still read on
  either axis. A pane with no share, beside shares that leave it less than the
  mean share, now gets the mean share instead of what is left, which was often
  nothing. A pane dragged to nothing stores a 0px size instead of clearing its
  share. The i3, Golden Layout, Dockview, Emacs and trading-desk presets write
  per-axis shares. See [Breaking changes](README.md#220--placementshare-is-per-axis).

- **Drag sources work by touch.** `<DragHandle>` and each `reorder: true`
  wrapper now set `touch-action: none`, and the shipped stylesheet sets it on a
  `data-windease-handle` grip under `reorder: 'handle'`. Before, a finger that
  moved scrolled the page and the browser canceled the drag unless your CSS
  set it. A touch on a drag source no longer scrolls the page; the new
  `touchScroll` prop on `<DragHandle>`, and container config key beside
  `reorder`, turns it off. See
  [Reordering children by drag](README.md#reordering-children-by-drag).

- **`SerializedNode.hints` is typed as `NodeHints`.** A snapshot already carried
  every hint; the type listed `minSize` and `preferredSize` only, so reading
  `maxSize`, `aspect`, `turn`, `sizing` or `render` off one needed a cast.

- **`lock.resize` applies to every node.** It needed `membership`, so
  `setLock(rootId, { resize: true })` was dropped silently. A root now keeps
  it, and `lock: true` on a root includes it. Nothing read a root's size before
  `<Workspace>`, so only its seams are affected.

- **`AcceptContext.items` is typed as the layout items it holds.** An
  `acceptPolicy` was already handed each child as `strategy.canAccept` sees it;
  the type listed `id` only, so reading `meta` or `hints` off one needed a cast.

- **`new Store({ successorPolicy, navigationPolicy })`** are the names for the
  options that were `chooseSuccessor` and `resolveNavigation`, matching
  `collapsePolicy`, `acceptPolicy` and their own `SuccessorPolicy` /
  `NavigationPolicy` types. The old keys are deprecated and still work; the new
  one wins where both are set. The exported `chooseSuccessor` and
  `resolveNavigation` functions keep their names.

### Fixed

- **Seams and span handles drag under `floatingStrategy`.** It drew its inner
  strategy's affordances but never forwarded their dispatch, so under
  `floatingStrategy(stripStrategy)` or `floatingStrategy(gridStrategy)` a seam or
  span drag did nothing. It and `desktopStrategy` also forward `cellAt` now, so
  grid's `drop.cell` works under either.
- **A tab torn out over `pageStrategy` floats on the shown page.** `page` now
  carries its inner strategy's float hook, below the bar and, under
  `mode: 'assigned'`, with `placement.page` set to the page in view; before, a
  `tear: 'float'` drag found no surface to float on.
- **A resizable grid of flowed items under a row cap lays out about 10× faster.**
  100 panels of 6×8 cells in 24 columns under `maxRows: 220` took 5.3s per
  layout and now take 0.4s; 200 under `maxRows: 420`, 2.0s. The seams' reported
  ranges are unchanged.
- **`floatingStrategy` ignores an infinite drag delta.** It saved the clamped
  edge, so one event from a zero view scale threw a panel against the wall; an
  infinite axis is now dropped like a `NaN` one, as `desktopStrategy` already
  did, and both trace it on `layout`.
- **Home and End reach the right end on a mirrored icon layer's seams.** Under
  an `iconFrom` that flips an axis, an inner seam's value now reads in the
  desktop's frame, where it used to run backward and send Home to the far end.
- **A preset pane hidden by anything but its `hidden` prop stays hidden.** A
  `<Panel>` or `<Zone>` with `hidden` unset showed itself again on its next
  render, which undid a seam join's `overshoot: 'hide'` and any
  `store.hideNode`. With `hidden` unset it now shows once, on mount.
- **A seam join's hide hands a controlled pane its restored size.** The sizes
  it puts back go through `onPlacementChange`, where they used to go to the
  store and be overwritten by the host's next render. `ContainerHost` gains
  `writePlacement` for the same routing without React.
- **A docked tab forgets its float.** `dockNode`, and so a tab dropped back
  on a tearable stack, now drops the tab from `floatingStrategy`'s saved
  corners and gives back the `preferredSize` the tear replaced. A strategy's
  `float` hook can carry a `release` for its own state.
- **A raised child stays on top in a declarative `<Zone>`.** A zone whose
  config sets `raise` keeps its store order the way a `reorder` zone does,
  where the next render used to put the raised child back in JSX order.
- **A grid seam scrolled under a frozen column or heading row can't be grabbed
  through it.** Its hit area is clipped to the part outside the frozen pane.
  `frozenBands` and `clipUnderBand` are exported for hosts that draw seams
  themselves.
- **A reveal handle at the window's right edge opens in WebKit.** WebKit hands
  a press within its overlay scrollbar's strip to the scrollbar, so the drag
  sent no moves and never armed. The handle now reads the release point from
  the window, and a drag past the threshold shows the pane; only the armed
  highlight during that drag is missing.

- **A full container takes a stack or split drop.** A drop that wraps one of a
  container's children in a new group leaves its child count where it was, but
  `accepts.max`, `strategy.canAccept` and `acceptPolicy` were asked about a list
  with the dragged node added, so a `strip` at `maxItems: 2` refused a stack
  that would have left it at two. They now see the list without the dragged
  node, the wrapped child standing for the group that takes its slot. A stack
  drop onto a child of a container that is itself a stack still adds a child.

- **A click that raises a window is no longer cancelled by the raise.**
  `<Container>` drew a `raise` container's children in child order, so raising
  one moved its element mid-press: the click never fired, and a pointer capture
  taken on it was dropped. Children of a container with `raise` set now keep
  the DOM slot they first rendered in and stack by `z-index` alone.

- **A drop preview shows the slot past a pinned child.** Hovering a slot a
  pinned child holds reported that slot as `hover.insertIndex`, so the
  insertion preview opened a gap the drop then did not take. The hover now
  reports the index the drop lands at.

- **A second drop-target registration no longer drops the first one's answers.**
  `useDropTarget(zoneId, ref, { acceptPolicy })` on a zone its `<Container>`
  had already registered replaced that registration whole, so the container's
  insertion index was lost and every drop appended. Registrations for one id
  now stack: the latest answers, and each field it leaves out falls to the one
  before. Unregistering one leaves the others in place.

- **A strip seam follows the pointer under `justify: 'center'` and `'end'`.** In
  a row with room to spare, a drag of 40px moved the seam 20px under `'center'`
  and not at all under `'end'`, where the pane grew away from the pointer
  instead. Under `'center'` the pane now grows on both sides. Under `'end'` the
  seam resizes the pane after it, so that seam's `affects` names the following
  pane and its `bounds` are the seam's offset along the row; `childId` and the
  affordance id are unchanged. `resizeMode: 'neighbor'` and `'between'` behave
  as before.

- **Dragging a seam no longer stretches the other panes across free space.** In
  a strip sized by `preferredSize` with room left over, the first seam drag
  stored one size, and every pane without one then grew to fill the row: two
  100px panes in 600px became 140 and 460. The panes the drag does not touch
  now hold where they rendered, stored as `placement.size`.

- **`overflowMode: 'squeeze'` scales a strip sized by `preferredSize`.** A strip
  whose panes state no `placement.size` or `share` takes each pane's extent from
  `hints.preferredSize`, and such a row never squeezed: two 400px panes in a
  600px strip stayed at 400 and reported 200px of `overflow`. They now scale to
  300 each, down to each pane's `hints.minSize`, and report only what the floors
  will not absorb — what the README has always said `squeeze` does. A pane with
  no `minSize` can now shrink to nothing; give it a floor, or set
  `overflowMode: 'scroll'` to keep every pane at the size it asked for.

- **A share capped by `hints.maxSize` gives its excess to the other shares.** In
  a strip where every pane has a `placement.share`, a pane held at its cap left
  the rest of its share empty: `0.5` / `0.5` in 600px with a 100px cap gave 100
  and 300. The uncapped shares now grow to fill the row, 100 and 500, as a pane
  with no share always has. A row whose shares are all capped is still short.

- **No `localStorage` warning under Node.** Loading windease no longer reads
  `localStorage` when `process.versions.node` is set, so Node 25+ stops printing
  its "localStorage is not available" warning on every thread that imports it.
  Under Node, `WINDEASE_TRACE` is the only switch.

## 2.1.0

### Added

- **`repelStrategy`: items placed where they ask, kept apart.** Each item's
  placement `x` / `y` is the spot it wants. Items place in order, later ones
  nearer; one that would overlap a placed item moves to the nearest free spot
  `gap` off the placed items' edges, and stays put and overlaps when none is
  within `drift`. Deterministic: the same items always give the same rects.
  The container is not consulted; the host decides what bounds apply.

- **`anchorOrigin`: `cornerOrigin` with a `center` anchor.** `ANCHORS` and
  `Anchor` name the five; the corners behave exactly as `cornerOrigin`.

- **A pane hidden by `overshoot: 'hide'` can be dragged back.** Every hidden
  child of such a strip leaves a handle over the place it would open,
  `reveal-x-<id>` or `reveal-y-<id>`. Dragging it past `joinThreshold` the way
  the pane opens and releasing shows the pane at the size it was hidden with;
  Enter or Space on the handle does the same. A hidden child has a handle
  whatever hid it. `Affordance` gains `reveal`, a strategy's `layout` input gains
  `hidden`, and `trackReveal` and `commitReveal` drive the gesture for hosts
  without React. See
  [Dragging a hidden pane back](README.md#dragging-a-hidden-pane-back).

- **An empty container can give its room back.** A new `collapsePolicy` store
  option is asked, each time a parent is laid out, about every child that is a
  container with nothing to show, and answers with the extent to hold it at.
  Two built-ins are exported: `stay`, which is what a store with no policy
  does, and `collapse({ to, dragTo })`, which takes an empty container to `to`
  pixels (zero by default) and, with `dragTo`, opens it while a drag it would
  accept is in flight. Nothing is stored, so the container's own
  `placement.size` is what it returns to when a pane arrives. `stripStrategy`
  honors the answer; a collapsed child has no seam beside it, and at no extent
  holds no gap, takes no drop and is skipped by keyboard navigation. Headless
  callers describe the drag through `ContainerHost.setDrag` or the last
  argument of `runStrategyForContainer`. See the README's
  [Collapsing a container that empties](README.md#collapsing-a-container-that-empties)
  and the `Policies / Collapse` story.
- **`PlacedRect` carries `collapsed: true`** for a child the collapse policy
  holds, and `LayoutItem` carries the `collapse: { extent }` a strategy reads.
  `<Container>`, `<Zone>` and `<Panel>` clip a collapsed child to its rect.

- **A node can be turned, and the layout reserves the room it needs.** A new
  `hints.turn`, in degrees, rotates a node about its own center *and* makes a
  strategy that honors it reserve the rotated axis-aligned box, so siblings
  flow around the turn as it happens rather than being overlapped by it — a
  card tapped sideways on a table. The placed rect is that reserved box and
  carries `turn: { deg, w, h }`, the box the child is drawn at, which the React
  `Container` centers in the rect and rotates. This is the counterpart to the
  `angle` channel `bow` emits: an `angle` is decoration the layout reserves
  nothing for, a `turn` is a footprint. `stripStrategy` honors `turn`; the
  other strategies ignore it, as they already ignore `aspect`.
- **`stripStrategy` learned a cross axis.** A new `crossAlign` config —
  `'stretch'` (the default, unchanged), `'center'`, `'start'`, `'end'` — lets a
  child that declares a shape, via `hints.aspect` or `hints.turn`, take its
  cross extent from that shape instead of being stretched to fill the row.
  This closes a gap `hints.aspect`'s own documentation admitted.
- **A turn can be eased without the library owning a clock.**
  `store.turnTo(id, deg, { ms, ease })` registers a turn and `store.tick(now)`
  advances it, taking the time as an argument so a consumer's own loop — or a
  test's fake clock — drives it. `driveWithRaf(store)` is the DOM convenience
  over `tick`. A whole turn is bracketed in `transaction.begin`/`end` labelled
  `'turn'`, so a history integration records one undo step, not one per frame.
  New `turn.started` event; new `turnedExtent(w, h, deg)` helper.

- **A layout can deform around the pointer, and a strip can overlap instead of
  shrinking.** Four pieces that compose into a board drawn in perspective, and
  separately into a dock that magnifies under the cursor. `layout()` takes a
  new transient `pointer` input, container-relative and never persisted, which
  a strategy or pass reads to deform around the cursor; `<Container pointer>`
  and `ContainerHost.observePointer(el)` feed it, and both are opt-in because
  binding one re-runs the layout on every pointermove. `stripStrategy` takes a
  fourth `overflowMode`, `'overlap'`, which keeps every pane at full extent and
  shortens the step between them until the row fits — a hand of cards rather
  than a tab strip — floored by a new `peek` (default 24px) so a covered pane
  stays clickable, with what the floor cannot absorb reported as `overflow` as
  under `'squeeze'`. And `warp(strategy, passes)` composes a strategy with pure
  deformation passes: `tilt` for a one-point perspective, `swell` for
  cursor-driven magnification, `bow` for bending a run onto a curve. A pass
  writes to the rect when it changes where a child is or how big it is, and to
  a channel when it only changes how the child looks, so hit-testing, midpoint
  insertion and affordances keep working against screen-space rects. `warp`
  runs gesture coordinates back through each pass's inverse, which is the part
  a CSS `perspective` gets silently wrong. See the `Exotic / Board` story.

- **`warp` reports what its passes deformed past the container as `overflow`.**
  A pass that moves rects can put a child outside an edge the base strategy had
  no reason to mention — `swell` parts a run by `(gain - 1) · reach / 2` on each
  side — and a host sizes its scroll extent from `overflow`, so until now there
  was nothing for it to scroll to. The reported value is the larger of the two
  per edge, never a replacement, since a strategy's own number can describe
  children a union of rects cannot see.

- **`<Container unclipped>` / `<Zone unclipped>` let a `fit` frame show what
  the fitted box puts outside it.** The counterpart to
  `.windease-zone--unclipped`, which the frame's own inline `overflow` would
  otherwise win against. Note that a frame cannot both scroll on one axis and
  spill on the other: CSS resolves an `overflow-y: visible` beside an
  `overflow-x: auto` to `auto` on both.

- **`gridStrategy` takes `orientation: 'fit'`, which reads the container.**
  `wide` and `tall` auto-balance on the item count alone — `ceil(sqrt(n))` and
  `floor(sqrt(n))` columns — keeping the grid square and saying nothing about
  the shape it is squaring inside, so ten items in a container half again as
  tall as it is wide take four columns and three short rows. `fit` picks the
  count that makes the cells biggest and squarest for the container it is
  given. Reach for it whenever the container is not roughly square or changes
  shape. `wide` stays the default, so no existing grid moves; without a
  container `fit` falls back to it.

- **A packer can gather its small items into a pocket.** `pocket: { w, h }` on
  `shelfStrategy`, `columnStrategy`, `skylineStrategy` or `justifiedStrategy`
  holds back every item whose width and height are both under that size, packs
  the rest as usual, and then packs the held-back ones together into the
  largest empty rectangle the pack left — instead of each taking a spot in the
  flow and leaving a hole in the rows. Equal areas break toward the
  bottom-right, and the pocket never sits closer than `gap` to what is placed.
  Every item still gets a rect; each pocketed one carries a `pocket: 1`
  channel. What the pocket cannot hold follows the container's own
  `overflowMode`. See
  [Gathering the small items into a pocket](README.md#gathering-the-small-items-into-a-pocket).

- **`windease/nuts`, a third entry point: the Novel UI Torture Suite.** 62
  layouts lifted from real software — Blender, i3, Mac OS 9, Photoshop, Excel,
  a Flickr photo wall — as data, with the pathology corpora beside them (a
  zero-size container, 150 tabs, 10,000 items). `presetToStore` turns a preset
  into a live store; `presetScenario` and `runScenario` point one container's
  case at a single strategy, your own included; `overlaps`, `outOfBounds`,
  `malformedRects` and `dropped` are the checks the library's own suite runs
  against the results. `fromI3Layout`, `fromGoldenLayout`, `fromDockview` and
  `emacsFrame` convert those products' layout formats into presets. The corpus
  moved out of `src/test-utils/exotic/`, where it was internal. See
  [The torture suite](README.md#the-torture-suite-windeasenuts).

- **`pageStrategy(inner)` shows one page of children at a time.** Under
  `mode: 'assigned'` each child's `placement.page` names its page — virtual
  desktops; under `mode: 'flowed'` children fill a page until `inner` runs out
  of room — pagination. `bar` reserves a strip of switcher affordances, and the
  page shown lives in container state, so switching undoes. A window moved in
  from elsewhere lands on the page shown. See [Pages](README.md#pages).

- **Strategies can take commands, and see children arrive.** Two optional
  `LayoutStrategy` hooks: `command(state, cmd, context)`, sent by
  `ContainerHost.command(cmd)` and by `command` on `useContainerLayout` and a
  container's `overlay`, for keyboard shortcuts and other requests with no
  affordance behind them; and `land(ctx)`, called with children that just moved
  in from another parent, in the same undo step as the move.

- **Children reorder by drag when their container declares `reorder`.** Set
  `reorder: true` in a container's config and every child becomes draggable by
  the wrapper `<Container>` or the preset already renders, with no
  `DragHandle` in the chrome: it reorders within the container and moves to any
  other container that accepts it, under the usual locks and `accepts` rules.
  `reorder: 'handle'` starts a drag only from an element inside the child
  marked `data-windease-handle`. A press on a seam or other affordance, or in a
  text field, never starts one, and without a `DragProvider` the key does
  nothing. A preset zone that declares `reorder` keeps the order the user
  dropped rather than reverting to JSX order. See
  [Reordering children by drag](README.md#reordering-children-by-drag).

- **`<DragProvider dragThreshold>`**: how many pixels a press travels before it
  becomes a drag. Default 4; `0` starts on press.

- **A split can refuse to push panes below their floors.** Pass
  `strict: { size, minSize? }` to `store.split` or `store.splitInto`, with the
  node's current extent, and a split that would leave any pane under its floor
  (`hints.minSize`, raised to `minSize`) throws the new `NoSpaceError`
  (`code: 'no-space'`) before changing anything, as tmux refuses with "no space
  for new pane". Gaps and padding of the container the panes land in count.
  See [Refusing a split below the floors](README.md#refusing-a-split-below-the-floors).

- **A floating item can fill the pane it is dropped on.** `snap: 'fill'` in
  `floatingStrategy`'s config makes the inner strategy's panes zones, as in
  FancyZones: an item dragged over one fills it, and follows it through
  resizes and reflows. Dragged off every pane, it returns to its own size.
  `'corner'`, the default, is the corner snapping it always did. See
  [Floating chrome over a tiled zone](README.md#floating-chrome-over-a-tiled-zone).

- **A stack's tabs can sit on any edge, or stack as one title bar per tab.**
  `side: 'top' | 'bottom' | 'left' | 'right'` in a stack's config puts the tab
  band on that edge and the body beside it. `tabs: 'stacked'` is i3's stacked
  layout: each child gets a `tabSize` title bar (default `headerSize`), so the
  band grows with the child count. The stack still draws nothing; it reports
  the band, and each stacked bar, to every child as channels, and
  `stackBands` computes the same rects. See
  [Which edge the tabs sit on](README.md#which-edge-the-tabs-sit-on-and-stacked-title-bars).

- **A tab can be torn out of a stack and docked back, from config.** Set
  `tear: 'float'` in a stack's config: dragging a tab out onto the nearest
  container above it whose strategy floats children (`floatingStrategy`,
  `desktopStrategy`) floats it there, top-left corner at the drop point, at the
  stack body's size or at `tearSize`. Dropping a floating child back on the
  stack docks it as a tab. Each is one transaction, so one undo step.
  `floatNode` and `dockNode` do the same from host code, and
  `accepts: 'tear'` makes a container take tear-outs and refuse every other
  drop. A custom strategy joins in by carrying the new optional `float` hook.

- **`justifiedStrategy` lays out justified rows, like Flickr and Google
  Photos.** Each item keeps its aspect and every row but the last is scaled to
  fill the width exactly. Config: `rowHeight` (the target, default 200), `gap`,
  `maxRowHeight`, and `justifyLast` to stretch the last row too. Row breaks are
  chosen to keep the rows' heights as close to `rowHeight` as possible overall.
  See [Justified rows of photos](README.md#justified-rows-of-photos).

- **`hints.aspect` states the width ÷ height a node keeps when scaled.**
  `justifiedStrategy` reads it before the measured or preferred size; no other
  built-in strategy honors it yet.

- **Strip `step` sizes panes in whole multiples of a number.** `step: 12` on a
  strip's config rounds each pane to 12px, the way tmux and Emacs size panes in
  character cells. The last pane without a pixel `size` takes the rounding
  remainder, so the row still fills. Seam drags land on whole steps, each arrow
  press moves a seam one step, and a seam's reported range narrows to whole
  steps.

- **Strip `overshoot: 'hide'` hides a pane pushed past its floor instead of
  closing it.** The seam arms exactly as `joinOnOvershoot` does, but releasing
  hides the pane, the way VS Code closes a sidebar dragged shut, and puts the
  rest of the row back at the sizes the drag found. `store.showNode` returns
  the pane at its old size. `overshoot: 'join'` is the same as
  `joinOnOvershoot: true`, which keeps working. `AffordanceJoin` gains
  `action: 'destroy' | 'hide'`, and `captureSeam` and `commitJoin` carry out a
  release for hosts that drive seams without React.

- **`zoom` on a strip's or stack's config fills the container with one
  child.** Like tmux's prefix-z, the named child takes the whole container and
  the rest go to `unplaced` with their placements untouched, so clearing
  `zoom` restores the row. A zoomed strip emits no seams; a zoomed stack child
  covers the `headerSize` band too. An id naming no visible child is ignored.

- **`placement.sticky` keeps a strip pane in view while the rest scroll.**
  Under `overflowMode: 'scroll'`, a pane whose placement sets `sticky: true`
  holds at the start of the row once the scroll reaches it, like Firefox's
  pinned tabs, and draws above what scrolls under it. The strategy reports
  where each sticky pane sticks in `LayoutResult.sticky` (carried on
  `ContainerLayout.sticky`) and never sees the scroll; `<Container>`, `<Zone>`
  and `<Panel>` apply it with the new `stuckRect(rect, inset, scroll)`. That
  scroll is in layout pixels; under a `view`, the new `toLayoutScroll(scroll,
  view)` converts a scroller's offset to them.

- **Masonry takes a column count, and centers fixed-width columns.**
  `columnStrategy` accepts `cols`, which fixes the number of columns and widens
  them to fill the container (Unsplash's three columns), and `justify: 'start' |
  'center' | 'end'`, which places fixed-width columns in the width they leave
  (Pinterest's centered feed). `cols` and `columnWidth` are mutually exclusive,
  and `justify` does nothing with `cols`; `checkStrategyConfig` reports both.

- **Packers can turn items a quarter to fit.** With `rotate: true`,
  `shelfStrategy`, `skylineStrategy` and `columnStrategy` may place an item
  turned 90°, with its rect's `w` and `h` swapped. Every placement then carries
  a `rotation` channel, `90` or `0`, which `useChannelsForSelf` reads. Shelf
  turns an item to fit the rest of the current row, skyline to leave its top
  lower, and column to span fewer columns without growing the layout; an item
  too big for the container upright turns if turned it fits.

- **Packers can fill a fixed box and hand back what did not fit.** With
  `overflowMode: 'unplaced'`, `shelfStrategy`, `skylineStrategy` and
  `columnStrategy` treat the container as a bin: an item that would cross its
  bottom or right edge goes to `unplaced` instead of being placed past it, and
  a later item that fits still goes in. The default, `'scroll'`, packs past
  `container.h` and reports `overflow` as before.

- **Packers can sort before they pack.** `shelfStrategy`, `skylineStrategy` and
  `columnStrategy` take `sort: 'height' | 'width' | 'area' | 'max-side'`, which
  places the largest item first by that measure, keeping the given order among
  ties. The default `'none'` is the order given, as before. Sorting changes
  where items land, not which are placed, and the result still lists them in
  the order given.

- **A container can refuse drops from its config.** Set `accepts` in any
  container's `config`: `false` refuses every drop, `{ kinds: ['panel'] }`
  refuses a dragged node whose `kind` is not listed, and `{ max: 3 }` refuses a
  drop that would leave more than three visible children (reordering inside
  the container still works). It needs no callback, so a snapshot or preset can
  carry it. The drag checks `lock.accept` first, then `accepts`, then
  `acceptPolicy`, then the strategy's `canAccept`; `acceptPolicy` returning
  `true` does not override `accepts`.

- **Stack and split drops can be switched on from container config.**
  `drop: { stack: true, split: true }` in a container's `config` does what the
  `stackOnDrop` and `splitOnDrop` props do on `<Container>`, `<Zone>` and
  `<Panel>`, so a snapshot or preset carries it. A prop that is set, `false`
  included, wins over the config.

- **`checkStrategyConfig` accepts `accepts` and `drop` on every strategy.** They
  are container keys no strategy's `configSpec` declares, so setting either
  would otherwise trace an unknown key. A near miss such as `accept` still
  traces, now suggesting `accepts`.

- **Container config `raise: 'focus' | 'click'` brings a window to the top
  without host code.** When a child of the container, or anything inside it,
  takes focus, the store moves that child last in `childOrder`, where desktop
  and floating draw it on top. `'click'` also raises on a click that moves no
  focus, through `<Container>`. A pinned child keeps its slot, other pins are
  routed around, a container locked against `arrange` is left alone, and the
  focus change and the raise are one transaction. `store.raise(id)` does the
  same on demand.

- **Stack config `show: 'dropped'` makes an arriving child the active tab.** A
  child moved in by `moveNode` or `moveNodes` (the first of the batch), or
  registered into the stack, is written to `activeId`, so a drop shows what
  was dropped without a `node.moved` listener. A reorder inside the stack
  activates nothing. Set it after registering a stack's initial children, or
  the last one registered becomes active.

- **Stack config `fallback: 'next' | 'prev' | 'first'` picks the tab that shows
  when the active one goes.** When the active child is unregistered, hidden or
  moved out, `'next'` activates the visible tab after it and `'prev'` the one
  before, each taking the other side at an end; `'first'` clears `activeId`.
  Without the key nothing changes: the departed id stays in config and the
  stack shows its first child. The write is part of the same `unregisterNode`
  or `moveNodes` transaction.

- **`placement.share` sizes a strip pane as a fraction of its row.** Unlike a
  pixel `placement.size`, it survives a container resize: a row saved at 3840px
  and shown at 960px keeps its proportions, where pixel sizes were squeezed and
  left a pane without one nothing. Pixel sizes are taken out first, shares split
  what they leave, and panes with neither share the rest. A seam drag on a row
  holding any share writes shares back, so the row stays proportional. See
  [Sizing panes by share](README.md#sizing-panes-by-share).

- **`justify` on `stripStrategy` places the space panes leave.** When capped or
  hint-sized panes don't fill the row, `'center'` and `'end'` move them and
  `'between'` spreads the space into the gaps. The default `'start'` is today's
  layout. See [When panes leave room](README.md#when-panes-leave-room).

- **`drag` on `desktopStrategy`.** `drag: true` puts a `drag-xy` affordance over
  each window's title band, `handleSize` tall (22 by default), and dragging it
  writes the window's `x` / `y`; `'x'` and `'y'` move on one axis only. A window's
  own `placement.drag` overrides the config, and `lock.move` refuses the drag. The
  desktop also hands its inner strategy's affordances to that strategy's
  `dispatchAffordance`, which it dropped before. See
  [Desktop windows](README.md#desktop-windows).

- **`clamp` on `desktopStrategy`** keeps windows reachable. `'bar'` keeps each
  window's title band inside the desktop, `'all'` the whole window where it fits.
  It applies on layout as well as on drag, so a window restored from a layout
  saved on a larger screen is pulled back into view, with a `layout` trace.

- **`overflow` on `desktopStrategy`, and overflow past the left and top edges.**
  `LayoutResult.overflow` gains optional `left` and `top` for content at negative
  coordinates, and the desktop now reports them: a window at `x = -1800` used to
  be unreachable. `<Container>` and the presets put a matching margin before the
  box, and scroll `scrollRef` by it so the origin stays put on screen.
  `overflow: 'clip'` reports no overflow at all; `'scroll'`, the default, is
  the old behavior plus the two new edges.

- **`minimizable` on `desktopStrategy`.** Each window gets a `click` affordance at
  the right of its title band that flips `placement.minimized`, and an iconified
  window gets one over its icon to restore it. The built-in affordance layer now
  renders `click` affordances, as a named `<button>`; it rendered them as inert
  drag handles before.

- **`resize` on `desktopStrategy`.** `resize: true` gives each window a
  `resize-x` or `resize-y` affordance on each edge and a `resize-xy` on each
  corner, inside the window's border: edges `edgeSize` thick (6 by default),
  corners twice that. Dragging one writes `placement.size`, and the left and top
  edges also write `x` / `y` so the opposite edge stays put. A window stops at
  its `hints.minSize` (twice `edgeSize` without one) and `hints.maxSize`, and a
  growing edge stops at the desktop's edge. Each edge reports `bounds` as its
  position, so a keyboard press moves it the way the arrow points. `lock.resize`
  refuses the resize, `lock.move` refuses the left and top edges, a shaded window
  gets no edges, and a window's own `placement.resize` overrides the config. See
  [Desktop windows](README.md#desktop-windows).

- **`wrap` on `desktopStrategy`** restarts the cascade at the top-left once the
  next window would leave the desktop on either axis, as classic window managers
  do. A window too big for the desktop still starts at the top-left. Without it,
  the cascade runs on past the edge as before.

- **`iconFrom` on `desktopStrategy`** picks the corner the icon layer fills
  from: `'top-left'` (the default), `'bottom-left'` (Windows 3.1, rows going up),
  `'top-right'` or `'bottom-right'`. The inner strategy still lays icons out from
  the top-left, and the desktop mirrors its placements, affordances and overflow
  into the corner, and mirrors pointer deltas, preview cursors and navigation
  directions back on their way in, so any inner strategy works unchanged. Rows
  that run past the top are reported as `overflow.top`.

- **Placement `layer: 'top'` keeps a window above the rest, on `desktopStrategy`
  and `floatingStrategy`.** For GIMP's docks and Mac OS 9's palettes. On a desktop,
  windows without it take `z` 1 up in child order and top-layer windows follow, so
  raising a window moves it to the top of its own layer and never over a
  top-layer one. On floating, which leaves its items at `z` 0 and to DOM order, a
  top-layer item takes `z` 2 and up in child order. Any other value is the normal
  layer. See [Desktop windows](README.md#desktop-windows).

- **An affordance handle stacks at its rect's `z`**, so a window's title band sits
  above that window and below the ones in front of it. `Affordance.label` names
  what a gesture does (`'move'`), and the handle's accessible name uses it in
  place of "resize".

- **A config spec can list booleans beside strings**, as `drag: [true, false,
  'x', 'y']` does.

- **A grid child can sit at a given cell.** `placement.cell: { col, row }`
  puts a child's top-left corner at that zero-based cell, the way a Grafana
  panel sits at its `gridPos`; the rest flow into the free cells in order. A
  cell that collides or falls outside a capped grid goes to `unplaced`. A move
  or reorder clears `cell`, so dragging a celled child drops it into the flow.

- **Grid cells can keep a fixed size.** `cell: { w, h }` in the grid config
  stops cells stretching to fill the container; with a fixed width and no
  `cols`, the grid fits as many columns as the width holds and wraps the rest.
  `gridTiling` takes an optional container for that fit.

- **Grid `justify` places the leftover width.** When the occupied columns don't
  span the container, `justify: 'start' | 'center' | 'end' | 'between' |
  'evenly'` puts the leftover before, around or between whole columns, so an
  iOS-style dock spaces its icons evenly.

- **Grid tracks can have their own sizes.** `tracks: { cols, rows }` in the grid
  config sizes each column or row by index: a number of pixels, or
  `{ share: n }` of what the pixel tracks and gaps leave, as CSS `fr` does.
  `tracks.cols` sets the column count when `cols` is unset; rows past the list
  take the fixed `cell` size, or one share. With `resizable`, a tracked axis gets
  a seam after each pixel track and between two share tracks, and a drag writes
  the new sizes back into the config. `justify` and `cell` compose with it.

- **Grid `compact: 'up'` gives a dashboard gravity.** Celled children float up
  into the free rows above them, as Grafana's panels do, and the rest flow
  around them. Two colliding cells no longer send the lower one to `unplaced`:
  it is pushed down beneath the other, so a resize seam can grow a panel into
  the one below it, which moves down. Only the layout moves; `placement.cell`
  keeps the row it states.

- **`Affordance.name` sets a seam's whole accessible name**, for a seam whose
  subject is not the panes it moves. Grid track seams read "resize column 2".

- **`ConfigSpec` accepts `'object'`** for a config key that holds a plain
  object, such as grid's `cell`.

- **Pan and zoom a container with `view`, or fit a designed size with `fit`.**
  `<Container view={{ x, y, scale }}>` and `<Zone view>` draw the laid-out box
  translated and scaled; layout is unchanged. `fit="contain" | "width"` scales
  the designed `viewport` to the space the container is shown in, so a
  1024×768 desktop fits a 512px frame. Window drags, seams, resize handles and
  drops all follow the pointer under a scale, nested scales included, and
  arrow-key steps stay in layout pixels. Headless, `ContainerHost.setView` sets
  it and `layout().view` reports it; `fitScale`, `fitView`, `zoomView`,
  `toLayoutDelta` and `toLocalPoint` are the pure arithmetic, and
  `elementScale` / `observeFit` the DOM helpers over them.

- **`AcceptPolicy`**, the type a drop target's `acceptPolicy` already had. Its
  signature was written out structurally at all six places that take one —
  `DropTarget`, `DropTargetOptions`, `useDropTarget`, `useDropIntentTarget`,
  `<Container>` and the presets' `drop` bag — where it could drift apart
  silently. Additive: every existing callback still typechecks.

### Changed

- **A `DragHandle` drag starts after 4px of travel, not on press.** A click on
  a handle, or on a button inside one, now clicks, and the click that ends a
  drag is swallowed. `<DragProvider dragThreshold={0}>` restores starting on
  press. `useDragHandle` follows the gesture on `window` from the press, so only
  its `onPointerDown` does anything; the other three handlers remain as no-ops.
  A secondary-button press no longer starts a drag.

### Fixed

- **Tiles no longer trail a resize.** `Container`'s settle animation eased every
  child toward its new rect whenever the viewport changed, so while a window
  edge was dragged the tiles chased a moving target and visibly lagged behind
  it. A render whose viewport differs from the last one now places children
  without the transition; rearranges at a steady size still animate. A
  rearrange that lands in the same render as a resize is not animated.

- **A fitted container no longer grows its box to the overflow extent.** `fit`
  scales the designed viewport into the frame it measures, so sizing the box to
  `viewport + overflow` as well moved what the scale was computed against: the
  content resized whenever a child left the box, which with a deforming pass is
  every time one is turned. Fitting and scrolling are alternatives, and `fit`
  now wins where both are asked for.

- **A floating item draws over the tiles under it.** `floatingStrategy` gave
  its floating items `z` 0, the same as the panes the inner strategy tiled, so
  one stayed on top only by being rendered later — a legend registered before
  the panes disappeared behind them. Floating items sit at `z` 1 now, and
  `layer: 'top'` still lifts one to 2 and up, which is how one floating item
  stays above another. A host that worked around this by registering floating
  children last can stop.

- **A filled strip under `step` no longer reports a phantom overflow.** The
  pane taking the rounding remainder could come out a float hair long (tmux's
  40-pane row ended 4.5e-13px past the edge), and the strip reported that as
  `overflow`. Excess under 1e-6px, the packer's tolerance, now counts as none.

- **A pane can refuse to be hidden by `overshoot: 'hide'`.** The seam armed on
  whichever pane it squeezed, the editor included, and nothing could stop it:
  `lock.destroy` does not apply to a hide. The new lock axis `hide`
  (`lock: { hide: true }`) keeps a pane out of the join, so its seam clamps at
  the floor like any resize, and makes `store.hideNode` throw `LockedError`
  unless passed `{ force: true }`. `lock: true` does not include it, so existing
  locked panes still hide. See [Hiding instead of closing](README.md#hiding-instead-of-closing).

- **A stack with `show: 'dropped'` keeps the `activeId` it is built with.**
  Registering its tabs one by one counted each as an arrival, so building the
  tree left the last tab active. Children registered in the same synchronous
  task as the stack, before anything writes its `activeId`, are now part of the
  build and leave the declared tab showing. A tab registered later, as when a
  user opens one, still becomes the active tab.

- **A resizable grid of celled items under a row cap lays out in milliseconds.**
  Working out how far each item's seam can grow copied the whole grid for
  every span it tried, and for a celled item recounted every cell each time.
  A 200-panel dashboard (`placement.cell` on each, `resizable: true`,
  `maxRows: 420`, no `compact`) took 27s per layout and now takes 5ms. The
  seams' reported ranges are unchanged.

- **Pressing a window's title bar or minimize box raises it under `raise`.**
  The desktop draws those controls in the affordance layer beside the window,
  so the window's own click-raise never saw the press; only a click on its body
  raised it. A press on an affordance that belongs to one child now raises that
  child when its parent sets `raise`.

- **A drop preview's cursor is in the container's own pixels.** `LayoutPreview.cursor`
  promised container-relative coordinates and got the page's; a strategy
  reading it was off by the container's offset, and by its scale under a view.
  No built-in strategy reads it.

- **Keyboard navigation sees panes where a scaled container draws them.** A
  container shown under a `view` published its children's rects unscaled, so
  directional navigation compared positions they no longer occupied.

- **Drag auto-scroll runs at the same on-screen rate inside a scaled
  container.** The ramp is in screen pixels and a scroller scrolls in its own.

- **A grid seam drag under `overflowMode` resolves against the cells drawn.**
  The drag computed cells without the `hints.minSize` floors `'scroll'` and
  `'unplaced'` hold them at, so a span grew by a different number of cells than
  the pointer crossed.

- **A grid's drop preview keeps its children's spans.** The fast preview path
  handed the strategy bare ids, so every child previewed as one cell while a
  drag hovered.

- **A preset's own render error is no longer reported as an id collision.**
  When a `<Panel>` or `<Zone>` threw while rendering — `pinned` passed inside
  `placement`, say — React retried the tree, and the retry found the parent
  already registered by the abandoned attempt and threw `node "…" is already
  mounted by another zone`, naming the parent and hiding the real error. The
  retry now takes over a registration that never committed, so the error that
  surfaces is the one that happened.

- **A default-mode strip seam moves by exactly the drag.** When every pane
  holds a stored size, or the row is squeezed — a layout saved on a bigger
  screen — the drag wrote only the dragged pane's size, so the row rescaled
  around it and the seam moved some other amount, often backward: in a Dockview
  layout saved at 1600px and shown at 960px, a 40px drag moved seams 90–150px
  the wrong way. The panes after the seam now give up the delta, in proportion
  to their size and never past a floor; the panes before it move only when
  those cannot.

- **Panes inside a group move with it while a seam drag resizes the group.**
  A seam drag switched off the settle transition only in the container that
  owns the seam, so a container nested in a resized pane kept easing its own
  children over `settleMs`: they trailed the group's box and grew in from its
  left edge. The drag now switches it off for every container inside the one
  being resized, and a `<Zone>` honors its own seam drags, which it ignored.

- **`checkStrategyConfig` reports a number config that is `NaN` or infinite.**
  It checked only the type, so `cols: NaN` passed as a number.

- **`gridStrategy` no longer hangs on a `NaN` or infinite number.** `cols: NaN`,
  or a `NaN` or infinite `placement.span` in a grid with no row cap, looped
  forever looking for a cell. A non-finite `cols`, `rows`, `maxCols`, `maxRows`
  or `maxItems` is now ignored, as if unset, and a fractional one rounds down.

- **A `NaN` span in `gridStrategy` takes one cell.** One `NaN` `span.rows` made
  every rect in the grid `NaN`, and under a row cap a `NaN` span sent its item to
  `unplaced`. An infinite span fills the grid on a capped axis and takes one cell
  otherwise; `cols: Infinity` no longer produces `NaN` rects.

- **`gridStrategy` auto-balance fills `maxCols` × `maxRows`.** It chose columns
  from the square root of the item count, then applied `maxRows` as a hard cap,
  so a 4×1 dock placed two of three items and a 7×5 page placed 30 of 35. Columns
  now grow until the rows hold everything, up to `maxCols`; a lone `maxRows`
  grows columns without limit.

- **`gridStrategy.canAccept` counts capacity as `maxCols` × `maxRows`.** It used
  the same square-root column count and ignored `fill: false`, so a 7×5 page
  holding 30 items refused a 31st.

- **A fixed `rows` grid grows sideways for spanned items.** Columns came from the
  item count alone, so wide and large tiles went to `unplaced` though nothing
  capped the columns. They are now counted by the cells they cover.

- **Large and resizable `gridStrategy` grids lay out in milliseconds.** Each item's
  search for a free cell started over from the first cell, so 10,000 items took
  about 7s; it now starts from the first free one. Under `resizable: true`, each
  seam's reach repacked the whole grid for every candidate span, so 64 tiles took
  over a second; a grid with no row cap now skips the repack, since every span
  fits there, and a capped one repacks only the items after the one resized.

- **`stripStrategy` ignores a size it cannot render.** A NaN, infinite or
  negative `placement.size`, `minSize`, `maxSize` or measurement is treated as
  absent, with a `layout` trace naming the pane and the value. A NaN stored
  size used to render as written and spread into the next sibling's position,
  and a negative `maxSize` gave a negative width.

- **`hints.maxSize` caps a strip pane with no stored size.** It was honored
  only on a pane with a `placement.size`, so an auto pane beside stored-size
  sidebars (Obsidian's note under a 700px readable-line cap) rendered at
  whatever was left over, and a `preferredSize` above the cap rendered as
  asked.

- **`overflowMode: 'unplaced'` counts `preferredSize` when deciding what
  fits.** A row sized by `preferredSize` counted each pane at its `minSize`,
  so it placed every pane and overflowed instead of unplacing the ones that
  did not fit.

- **Strip panes that share the leftover no longer overflow a row that fits.**
  The leftover was split equally and each share floored at its pane's
  `minSize` afterward, so two panes with 400px and 380px minimums overflowed
  780px by 10. A pane whose floor or cap binds now takes it, and its siblings
  share the rest.

- **A `resizeMode: 'neighbor'` seam drag moves only the two panes beside it.**
  In a squeezed row — stored sizes that add up to more than the container —
  the drag wrote squeezed sizes for its pair while the other panes kept their
  larger stored ones, so the row rescaled: a 16px drag of Xcode's navigator
  moved the inspector from 260 to 334. And the first drag on a row sized by
  `preferredSize` moved it onto the stored-size path, where untouched panes
  shared the leftover equally. The drag now also writes the rendered size of
  any other pane that would otherwise move.

- **A strip seam drag never moves against the pointer.** Beside a pane stored
  under its `minSize` — an acme window shrunk to a 2px sliver, a minimized
  Photoshop group — a `'neighbor'` drag could flip direction and write a
  negative size, and a `'redistribute'` drag jumped the pane up to its minimum.
  A pane past one of its limits now stays put when pushed further past it, and
  the seam's `bounds` advertise the same range the drag reaches.

- **A strip's cross axis no longer goes negative.** Padding larger than the
  container, as a host hidden with `display: none` measures, now gives panes a
  cross extent of 0 rather than a negative one, as `stackStrategy` already did.

- **`shelfStrategy`, `skylineStrategy` and `columnStrategy` no longer wrap a row
  that fills the width exactly.** Six tiles of width `100 / 6` sum to
  `100.00000000000001`, so the sixth started a new row and masonry lost a column.
  Width comparisons now allow for float drift, and a sub-pixel excess no longer
  reports `overflow`.

- **`desktopStrategy` cascades a window whose `x` or `y` is `NaN` or infinite**
  instead of placing it there, the same way it treats a window with no position.
  The bad coordinate also no longer turns `overflow` into `NaN`.

- **`floatingStrategy()` with no inner strategy floats every item,** as its
  documentation says. An item without `floating` was neither placed nor
  reported in `unplaced`; it is now placed and dragged like any other.

- **A floating item anchored to a corner stays inside its container.** An item
  taller or wider than the container rested past its top or left edge, taking
  its drag band out of reach; it is now clamped the way a free item is.

- **A floating item whose size is `NaN` or infinite is withheld** into
  `unplaced`, as a zero size already was, instead of rendering a `NaN` rect.

- **A floating drag delta of `NaN` is ignored on its axis** rather than saved,
  which left the item's position `NaN` for good.

- **A floating item dragged after its container shrank moves from where it
  shows.** Its saved position may lie outside the smaller container, and the
  first drag was spent walking that position back to the edge.

- **Moving a pinned node into a container with `allowsPinning: false` drops
  its pin,** with a `node.pinnedChanged` event, as `setAllowsPinning(id, false)`
  already does for the children it has. The carried pin used to survive, and
  later inserts into that container routed around it.

- **A drop's `canAccept` check sees spans.** The drag engine handed the strategy
  `{ id }` for each child, so a grid counting cells read every tile as one cell:
  a 4×2 widget dragged onto a page full by cells was accepted, and `layout()`
  then sent it to `unplaced`. The engine now builds each child, and the dragged
  source, the way layout does, `placement` included. `acceptPolicy` sees the
  same items.

- **Hidden children no longer count against a drop.** Layout skips a hidden
  child, but the drop check counted it, so a `maxItems: 2` grid showing one
  tile and hiding another refused a second visible one. The check now sees the
  children layout lays out.

- **A container over capacity can reorder its own children.** A drag within
  one parent asked `canAccept` about the list it already held, so a grid
  holding more children than it has cells, with the rest in `unplaced`, refused
  every reorder. A drop within the source's own parent adds no child and now
  skips `canAccept`; `acceptPolicy` is still asked, and can still refuse.

## 2.0.0

### Removed

- **`store.hasFocus(id)`**, deprecated in 1.2.0. Use `canFocus(id)`, which it
  delegated to.

- **`canAccept(sourceId)` on a drop target**, deprecated in the version below.
  Use `acceptPolicy`, which also sees the prospective child list and the
  container's config. All three forms are gone: the `useDropTarget` option, its
  bare-callback third argument, and the `DropTarget` field a host driving
  `DragEngine` supplies. `DragController.registerDropTarget(id, el, options)`
  loses its third positional parameter with them.

- **`BuiltinAffordanceKind`'s `'keypress'` and `LayoutEvent`'s `kind: 'key'`**,
  neither ever emitted, dispatched, or handled — a keyboard resize reaches a
  strategy as a synthesized `'drag'`. `LayoutEvent['payload']`'s `key` field
  goes with them.

  See [Breaking changes](README.md#breaking-changes) for all three.

### Added

- **`desktopStrategy(inner?)`** lays out overlapping windows at the `x` / `y`
  their placement carries, stacked by child order: each window's `z` is its rank
  plus one, and items marked `icon` are tiled beneath at `z` 0 by `inner`. A
  `minimized` window shades in place, or becomes an icon under
  `minimize: 'icon'`. See [Desktop windows](README.md#desktop-windows).

- **`<Container>` and the presets set `z-index` from a placement's `z`** when it
  is nonzero. No shipped strategy emitted one before `desktopStrategy`; a custom
  strategy that did now gets a `z-index` too.

- **`scrollRef` and `edgeScroll` on the container presets.** `<Zone>` and
  `<Panel container={…}>` take the pair `<Container>` has: the wrapper's offset
  reaches the geometry a keyboard navigation compares, and a drag held near that
  wrapper's edge scrolls it on the same ramp. A preset dock was the one place
  neither reached.

- **The container presets preview a drop.** `<Zone>` and `<Panel container={…}>`
  now lay their children out as if the drop had happened while one is hovering:
  the row opens the gap an insert would leave, and on a split the hovered pane
  shrinks to the half it will actually get with `div.windease-split-preview`
  over the other. Both take the same `splitPreview` prop `<Container>` has —
  `'layout'` (default), `'element'`, `'none'` — and both build the preview from
  the intent their own hit-test already resolved. The pane in flight renders
  transparent, published to its own shell through `LayoutInfo.previewSourceId`,
  so the drag ghost is the only copy the user follows.

- **`shelfStrategy`, `columnStrategy` and `skylineStrategy`** pack boxes of
  varied fixed sizes: in rows, in masonry columns, and bottom-left into the
  lowest free spot. Each item keeps its own size, the container's width is the
  only bound, and height past `container.h` comes back as `overflow`. Config:
  `gap`, plus `columnWidth` on `columnStrategy`. See
  [Packing boxes of fixed sizes](README.md#packing-boxes-of-fixed-sizes).

- **`LayoutResult.channels`** carries per-placement numbers the core never
  reads — an opacity, a rotation, an LOD tier — from a strategy to its host.
  Deliberately untyped (`Map<id, Record<string, number>>`): the library commits
  to the transport, not to a vocabulary it has no predicate over, and every
  value being a `number` is what lets a host interpolate two results without
  knowing what any key means. `ContainerHost` republishes it unchanged and
  leaves the field absent when a strategy emits none.

- **`useChannelsForSelf(id)`** reads this node's channels from the enclosing
  container's last pass — the counterpart to `useLayoutForSelf`. `LayoutInfo`
  carries `channels` beside `placements`, so `<Zone>` and `<Panel>` publish them
  to their subtree.

- **`store.moveNodes(ids, toParentId, at?)`** moves a set of nodes into one
  parent as a single operation. The set is validated in full before the first
  mutation — a `moveNode` loop that meets a locked node halfway throws with the
  earlier nodes already moved, and `transact` does not roll back. `at` resolves
  once so the run lands in source order rather than reversed, and the source
  container is judged for `autoUnsplit` on the state after the whole batch, so
  it cannot dissolve out from under the rest of the run. See
  [Moving several panes at once](README.md#moving-several-panes-at-once).

- **`placeRunRespectingPins(order, movingIds, desired, pinnedIndexOf)`** is the
  existing `placeRespectingPins` rule for a whole run: the moving ids take
  consecutive free slots at or after `desired`, so a batch inserted next to a
  pin stays contiguous instead of being interleaved with it.
  `placeRespectingPins` is now the single-node case of it.

- **`DropIntentContext` is exported from `windease/react`.** It is the argument
  type of the public `<Container dropIntent>` / `<Zone dropIntent>` prop, and
  had no importable name — a consumer writing the callback anywhere but inline
  could not annotate it.

- **`gridTiling(items, options)`** reports the columns and rows a grid config
  produces, taking no container and laying nothing out. A host sizing a grid to
  its own content previously had to call `gridStrategy.layout()` at a throwaway
  height and invert the cell arithmetic to recover the row count — a grid
  derives its tiling from the item count, the spans and the config alone, so
  the number was always available without a pass. Reports counts rather than an
  extent: grid has no opinion about row height. See
  [Sizing a grid to its rows](README.md#sizing-a-grid-to-its-rows).

- **Three built-in policies are now replaceable.** Each is tri-state: return a
  value to choose it, a deliberate negative to refuse, or `undefined` to fall
  through to the built-in. A policy that throws, or answers with something the
  library cannot use, is traced and treated as `undefined`.

  - `new Store({ chooseSuccessor })` — who takes focus when the focused node is
    destroyed or hidden, from `{ store, departing, reason }`. `null` focuses
    nobody, deliberately.
  - `new Store({ resolveNavigation })` — how a direction or intent resolves to a
    node, consulted ahead of `strategy.navigate` and the geometric fallback. The
    id it returns must name a focusable, visible node.
  - `acceptPolicy` on `<Container>`, `<Zone>` and `<Panel>` — whether a container
    takes a drop, from `{ items, options, sourceId }`. This one widens as well
    as narrows: `true` accepts where the strategy would refuse. `lock.accept`
    still refuses regardless; a lock is not a policy.

  Acceptance and capacity stay separate decisions, which bites on a `strip`:
  `maxItems` caps what the strategy places as well as what it accepts, so
  `acceptPolicy: () => true` on a full strip takes the pane and then withholds it
  into `unplaced`, where it renders nothing.

  New exported types: `SuccessorInput`, `SuccessorPolicy`, `NavigationPolicy`
  and `AcceptContext` — the last also from `windease/react`. See
  [Replacing the built-in rules](README.md#replacing-the-built-in-rules), and
  the playground's Policies section, which runs each policy beside the built-in
  it replaces.

- **`<Container edgeScroll={{ margin, maxRate }}>`** reshapes the auto-scroll
  ramp a drag follows near the edge of a scrolling container; the previously
  hardcoded values are its defaults. A tuning bag, not a policy: nothing to
  refuse, nothing to defer to. `<Container>` only — the presets take no
  `scrollRef` and never auto-scroll at all. `EdgeScrollOptions` is exported from
  `windease` and `windease/react`. See
  [Telling windease where the scroll got to](README.md#telling-windease-where-the-scroll-got-to).

- **Strategies can declare conflicting config keys**, through
  `LayoutStrategy.configConflicts`, and `ContainerHost` traces them alongside
  the typos `configSpec` already catches. Two shapes: `exclusive` keys that
  cancel each other, and an `ignored` key that some other key's branch never
  reads. `gridStrategy` declares its own — setting `cols` has always made
  `maxCols`, `rows` and `orientation` dead config, silently.

- **Eight public props that had no demo now have one, each operable and each
  covered by a Playwright spec.** `affordanceHitPad`, `affordanceKeyStep` and
  `affordanceTabStops` in `Affordance tuning / Tuning`; `overlay` in
  `Affordance tuning / Layout overlay`; `onPlacementChange` and
  `onChildOrderChange` in `Controlled`; `FocusProvider announce` in
  `Announcements`, which unhides the live region so the spoken text is on
  screen; and `dropIntent` in `Declarative / Custom drop intent`, which refuses
  a stack onto a pane too narrow for a tab strip. Guide chapters 4.01, 5.02,
  6.05, 7.08 and 7.11 embed them.

- **A guide, published beside the playground.** Sixty-four chapters across ten
  sections, ordered by what each capability costs to adopt rather than by the
  order features shipped — which surfaces that resize needs no `DragProvider`
  and that keyboard and drag are parallel opt-ins, neither gating the other.
  Chapters embed the existing stories by importing them, so a demo cannot drift
  from the page describing it. Written as MDX under `src/guide`, excluded from
  the published build. Every chapter carries a first-draft banner: the prose has
  not been edited or checked line by line against the code.

- **Monospace across the playground and guide is 2px smaller.** Ladle renders
  inline `code` at the body's own 16px, and monospace at a serif's px reads a
  size too big. Body code drops to 14, code blocks and table cells to 11;
  headings keep their own proportion.

- **`Flow mode / FlowVersusPlaced` demonstrates what flow gives up instead of
  asserting it.** Both modes now pass `affordances` and `settleMs`, so placed
  gets draggable gutters and a settle transition and flow visibly gets neither
  — the props are inert there rather than rejected. A "rotate order" control
  makes the transition visible without a drag.

- **`Policies/Accept` starts with room in one zone.** Every zone was seeded at
  its `maxItems` cap, so no drop could visibly re-lay-out a destination —
  acceptance was always immediately followed by withholding, and the layout
  looked frozen on any drop. Lenient now holds one pane, so the first drop
  resizes both panes and the second demonstrates the cap.

- **The README and `docs/concepts.md` said there were two built-in strategies.**
  There are four. Both documents still carried the 0.9.0 line that "there is no
  separate stack strategy", written before 1.3.0 reused the name for tab
  stacking — which the README then documented 600 lines further down, and which
  `concepts.md` denied outright. `floatingStrategy` was missing from both lists,
  and `concepts.md` counted `split` as a strategy when `store.split` is a verb
  over the tree. The 0.9.0 migration row now says which `stackStrategy` it
  means.

- **The README said panels carry `transit` and `focus`.** `transit` comes with
  `membership`, so any node with a parent has one, a nested zone included;
  `focus` is opt-in per node through `createNode({ focus: true })`, which
  `<Panel>` passes and `<Zone>` does not. The old wording reintroduced a panel
  type in the same list that opens by saying there are no types.

- **Every symbol in the API reference now carries a description.** The
  generated reference had rendered 143 of its 230 entries — including `Node`,
  `LayoutStrategy`, `createNode` and each error class — as a bare signature
  over a populated member table, because the TSDoc sat on the members rather
  than the declaration. No API changed.

- **`overflowMode: 'unplace'` is now `'unplaced'`.** Breaking, on both
  `stripStrategy` and `gridStrategy`. The mode populates `LayoutResult.unplaced`
  and every trace and doc calls the result "unplaced", so the config value now
  matches the thing it produces. `'unplace'` was also a coined verb — English
  does not unplace anything — where `unplaced` is an ordinary adjective.
  `configSpec` rejects the old value, so a stale config surfaces as a `layout`
  trace rather than silently falling back to `'squeeze'`.

### Fixed

- **`reconcileChildOrder` no longer throws when a child is reported twice.**
  A container preset rendered twice under `<StrictMode>` collected each child's
  report twice, and the duplicates reached `setChildOrder` as a list that was
  not a permutation. Each id now counts once, in the position of its first
  report, with the `order` of its latest.

- **A `<Zone>` with JSX children no longer throws `NodeNotFoundError` on mount
  under `<StrictMode>`.** StrictMode's simulated unmount removes the zone, and
  its panels with it; React then replays mount effects child-first, so each
  panel re-registered under a zone that was not back in the store yet. A child
  whose parent is missing now waits for it, and the parent restores its waiting
  children in their original order.

- **`store.subscribe` can now be passed detached.** It was a prototype method
  reading `this.subscribers`, so the idiomatic
  `useSyncExternalStore(store.subscribe, …)` threw
  `Cannot read properties of undefined (reading 'subscribers')` — the first
  thing a consumer wiring the store into React writes. It is an arrow property
  now; the signature is unchanged.

- **A strategy's `navigate` answer is now validated.** The id came back cast,
  so a strategy naming a node with no `focus` capability reached
  `store.focusNode` and threw `CapabilityMissingError` out of the keydown
  listener, killing the keypress. An unusable id and a `navigate` that throws
  are both traced on `workspace` and answered by the geometric search instead —
  the same contract `resolveNavigation` already held a replacement policy to.

- **A nested container preset was never placed by its parent's strategy.**
  `<Zone>` inside a `<Zone>`, and a `<Panel container={…}>` inside one, both
  published their own `LayoutScope` around themselves and so looked up their own
  rect in their children's placements instead of their parent's. Finding none,
  they rendered in flow at full size, stacking on top of each other rather than
  tiling — only the leaf `<Panel>`s were ever positioned. The scope now wraps a
  preset's content, not the preset.

  A nested container preset also keeps its placement box across the pass that
  first places it. Gaining one mid-flight remounted the subtree, and a remounted
  descendant re-registered under a fresh owner token while the store still held
  the old one — `node "x" is already mounted by another panel`.

- **Two nodes reported `focused` after a focus succession.** When the focused
  node was destroyed or hidden, the departing node was never sent `blur` — it
  kept `node.focus.state === 'focused'` alongside its successor, and emitted no
  `node.transitioned`, so a host drawing a focus ring from the node field drew
  two of them. `store.focusedId` was always right; only the node field lied.

- **The announcements docs listed two spoken changes where the announcer has
  always spoken three.** A reorder among siblings is announced too, and was
  missing from both the README and guide 6.05.

- **`updateContainerConfig` no longer republishes a patch that changed
  nothing.** The merge branch always allocates, so the existing reference check
  never fired and a host recomputing its config from a `ResizeObserver` emitted
  `container.configChanged` and scheduled a notify on every tick. Now compared
  by value, matching what the React reconciler already did on its own path.

### Changed

- **`Rect` now carries a required `z`.** Breaking for hand-built rects; every
  rect the library emits sets it, so read sites need no `?? 0`. The shipped
  strategies are planar and emit `0`. See
  [Breaking changes](README.md#breaking-changes).

- **`DropTarget.canAccept(sourceId)` is replaced by `acceptPolicy`**, which sees
  the prospective child list and the container's config, and can widen a
  strategy's answer as well as narrow it. A target registered by hand moves over
  with `useDropTarget(id, ref, { acceptPolicy })`, which forwards the new bag.
  See **Removed** above.

- **A prospective split now previews as a layout, not a shade.** Hovering a pane's cross-axis
  edge with `splitOnDrop` lays the destination out as if the drop had happened: the pane under
  the cursor shrinks to the half it will actually get and the dragged pane's rect fills the
  other, both placed by running the strategy the new strip will be created with — `splitConfig`
  included — so the preview and the committed layout cannot disagree. Insertion has previewed
  this way since it shipped; a split was the odd one out.

  `<Container splitPreview>` accordingly grows a `'layout'` member and defaults to it. Nothing
  in the API broke, but panes now move during a hover — see
  [Breaking changes](README.md#breaking-changes) for what that touches and how to opt out.

### Fixed

- **A split intent no longer flips to an insert mid-hover.** The drop hit-test read live DOM
  rects, so once a preview displaced a pane the next `pointermove` resolved the intent against
  geometry the preview itself had produced — cross into a pane's top band and the pane shrank
  out from under the cursor, turning the drop back into a plain insert. Only reachable with the
  new layout preview; the hit-test now resolves against the un-displaced row.

- **A preset rendering in flow now reports its children's geometry.** A `<Zone>` or `<Panel>`
  that both hosts a container and declares `hints.render: 'flow'` runs no strategy, so it has
  no placements to publish — and nothing measured the children the browser had arranged
  instead. They reached the focus registry with no rects at all, so directional keyboard
  navigation could not score them: arrow keys neither moved within such a column nor crossed
  out of it. The presets now measure in flow, as `<Container>` already did.

- **A drag no longer dies partway through on WebKit.** A `<DragHandle>` and an affordance hit
  area are plain elements the browser was free to drag itself, and WebKit does: partway through
  a pointer gesture it starts a native drag and stops delivering pointer events entirely — no
  further `pointermove`, no `pointerup`, no `pointercancel` — so the pane or seam freezes where
  it was and the handle never learns the gesture ended. Both now refuse it. Reproduced on Linux
  WebKit, where a floating panel dragged off a corner it had snapped to could not leave.

## 1.3.0

### Added

- **A drop hit-test on the declarative presets.** `<Zone>` and
  `<Panel container={…}>` take `stackOnDrop`, `splitOnDrop` and `dropIntent`, and
  resolve a cursor into an insertion index, a stack or a split — the hit-test
  `<Container>` runs, now shared by both. Before this a preset drop appended
  regardless of where the cursor was, and neither tab-stacking nor drop-on-edge
  reached the declarative API at all. A preset that hosts a layout now publishes
  `data-node-container`, and a child it places imperatively publishes
  `data-node`, so both are visible to the harvest. Presets draw no split preview
  band; that stays a `<Container>` render.

- **`floatingStrategy(inner?)`.** Places items marked `floating` in their placement bag
  free over the container — snapping to corners by per-axis distance, with the eligible
  corners per item in `snapCorners` — and hands every other item to the wrapped strategy
  against the full container, so tiling is unchanged and the panel reserves no space.
  `handleSize` confines the drag handle to a band, since an affordance covering the whole
  panel makes the panel's own controls unclickable; a host wanting a different grab rule
  turns the built-in handles off and dispatches `floating:drag:<id>` itself. `snapToPanes`
  adds every placed pane's corners to the snap targets, and the item remembers which pane
  it caught so it rides that pane through a reflow. Stacking order stays the host's, and
  an item nothing has sized yet is withheld into `unplaced` rather than placed at zero
  size.

- **Drop intent.** `resolveDropIntent(rects, cursor, axis, options)` turns child rects and a
  cursor into what the drop is asking for — `insert` at a seam, `stack` onto a child, or
  `split` a child — instead of only an insertion index. Main-axis bands resolve to
  `insert`, cross-axis bands to `split`, and the centre to `stack`, with corners going to
  the main axis; `band` is the fraction of the child each band takes, 0.25 by default and
  clamped so a centre always survives. Bands are carved only for the intents `options`
  enables, so with none enabled it returns exactly what `insertionIndexByMidpoint`
  returns. `DropTarget` and `useDropTarget` take `getDropIntent` beside the existing
  `getInsertionIndex`, which still works unchanged. A `split` intent also carries the
  `axis` of the strip it would create — the cross axis of the container that resolved it.
- **Tab stacking.** Pass `stackOnDrop` to `<Container>` and a drop in the middle of a pane
  puts both panes in one tabbed stack. `stackStrategy` places the active child in the
  container less its `headerSize` band and reports the rest in `unplaced`; `activeId` in
  the container config picks it, falling back to the first child. `store.stackNodes`
  performs the wrap — a new container in the onto-pane's slot, inheriting its placement,
  holding both — validating every lock and cycle before opening its transaction, so a
  refused call writes nothing and a host recording history per transaction gets one undo
  step. It carries `autoUnsplit`, so dragging the last tab out dissolves it. The tab strip
  is the consumer's to draw; `useStack(containerId)` gives `{ tabs, activeId, activate }`,
  and `<DragProvider stackConfig>` says what config a drop-created stack gets. Activation
  writes through `updateContainerConfig`, which `lock.arrange` gates.
- **Drop on edge.** Pass `splitOnDrop` to `<Container>` and a drop near a pane's
  cross-axis edge splits that pane: its slot becomes a two-pane strip holding it and the
  dropped pane, dropped one first for a `'start'` edge. `store.splitInto(sourceId,
  ontoId, { id, axis, edge, config })` performs the wrap, validating every lock and cycle
  before opening its transaction, so a refused call writes nothing and a host recording
  history per transaction gets one undo step. The strip inherits the onto-pane's placement
  and pinned index, and clears `placement.size` on both children, each having been measured
  against the parent it left; it carries `autoUnsplit`, so dragging either pane back out
  dissolves the pair. `<DragProvider splitConfig>` says what config a drop-created strip
  gets — the seam is already draggable without it. `splitPreview` (`'element'` by default)
  positions a `div.windease-split-preview` over the half the drop would take, with a
  default appearance in `styles.css`; `'none'` leaves the drawing to you.
  `splitOnDrop` and `stackOnDrop` are independent, and with split on and stack off the
  centre of a pane still resolves to an insert.
- **`<Container dropIntent>`.** Replaces the built-in drop hit-test outright, receiving the
  measured child rects with the dragged node removed, the cursor, the container's axis and
  the dragged node's id. The container keeps doing the measuring and the axis inference.
  This is how band thickness, quadrant hit-tests and per-pane refusals are expressed, so no
  `band` prop ships.

- **Seam join.** On a strip with `resizeMode: 'neighbor'`, `joinOnOvershoot: true` lets a
  seam drag end in a destroy: push the seam past a pane's floor, keep pushing, and
  releasing there closes that pane. Off by default, because the gesture deletes a pane
  with no confirmation step; `joinThreshold` is how many main-axis pixels past the floor
  it arms at, 24 by default. The pane about to close and its seam both carry
  `data-join-armed`, which `styles.css` gives a visible default — override those two
  selectors to restyle. `Escape` cancels, a cancelled pointer never commits, and from
  the keyboard `Enter` commits an armed seam while `End` still only resizes. A pane
  under `lock: { destroy: true }`, or holding a descendant that is, never arms, and its
  seam still resizes down to the floor. The destroy runs in one transaction, so a host
  recording history per transaction gets a single undo step. `trackJoin`,
  `DEFAULT_JOIN_THRESHOLD`, `TrackJoinInput`, `JoinState`, `destroyBlockedBy` and
  `Affordance.join` / `AffordanceJoin` are exported for a host driving its own seams.
- **`store.setAutoUnsplit(id, true)`.** A container opted into this collapses when a
  removal leaves it holding one child, lifting the survivor into the grandparent with
  the group's placement and pinned index. Opt-in on the container, because the trigger
  cannot live in `removeNode` — a zone the consumer created on purpose would evaporate
  the moment it emptied. It fires on the transition only, not on any container that
  happens to hold one child, so a group can still be built up a pane at a time. The
  collapse joins the removal's transaction rather than landing as a second undo step.
- **`LayoutStrategy.configSpec`.** A strategy that declares the keys it understands gets
  typos in `container.config` reported as `layout` traces instead of silently taking the
  default. `strip` and `grid` declare one; a strategy without one is not checked.
  `checkStrategyConfig(name, config, spec)` is exported for hosts that would rather
  assert on config than read traces. See [Breaking changes](README.md#breaking-changes).
- **In-flow render mode.** A container declaring `hints.render: 'flow'` runs no
  strategy: its children render as ordinary in-flow elements and the consumer's CSS
  arranges them, for a host adopting windease into a layout that is already a working
  CSS grid. Drag and drop is unaffected — the hit-test always measured the DOM — and
  directional navigation still works because the rects reach the resolver by
  measurement, composed into the same space as every placed container. What a flow
  container gives up is everything downstream of the strategy pass: placements,
  affordances, `unplaced`, `overflowMode`, `hints.sizing`, and the settle animation.
  `ContainerLayout` gains `mode`, `strategyId` becomes optional on a flow `<Zone>`,
  and the drop axis is read off the arrangement CSS produced rather than off a
  config a flow container has no reason to set (`axisFromRects`, exported).
  Additive: a container that declares nothing behaves exactly as before.
- **Keyboard move.** `Shift` plus an arrow moves the focused pane into the slot that
  arrow would have navigated to — a reorder among siblings, a reparent when the target
  lives in another container — so one resolution backs both gestures and a strategy's
  `navigate?` override applies to moving as well as to navigating. Focus rides along
  and `bindAnnouncer` speaks the result. Every refusal is silent rather than thrown:
  the edge of the tree, a `move`-locked pane, an `accept`- or `dragOut`-locked
  container, an `arrange`-locked parent, or a move that would nest a node in itself.
  `resolveMove` returns the plan and `applyMove` performs it, both exported for a host
  binding its own keys.
- **Scroll offset as an input.** `ContainerHost.setScroll({ x, y })` with
  `observeScroll(el)` beside it, mirroring `setViewport` / `observe`, and
  `scrollRef` on `<Container>` to wire it. Placements stay unscrolled; what moves is
  the position a pane is *reported* at, which is what directional keyboard navigation
  compares — so a scrolled container is no longer navigated against positions its
  panes have left, and a scrolled container beside an unscrolled one now agree about
  where they are. Each container answers for its own offset, so nesting composes, and
  a flow container needs none because it is measured from the DOM. `ContainerLayout`
  gains `scroll`. Scrolling does not re-run the strategy.
- **Auto-scroll during a drag.** Dragging a pane toward the edge of a scrolling
  container scrolls it, and keeps scrolling while the cursor is held there rather
  than moving one step per pointer event. Driven by the same `scrollRef`, so a
  container without one never auto-scrolls. `edgeScrollDelta(bounds, point, options)`
  is the arithmetic alone — pure, exported, and the whole of what the engine does;
  `DropTarget.scroll` is the seam the DOM host fills, keeping the scrolling itself
  out of `DragEngine`. `DropTargetOptions` takes `scrollEl` and `edgeScroll`.
- **`overflowMode` on grid**, the same `squeeze` / `scroll` / `unplace` vocabulary
  strip uses. A grid derives its cells from the container, so it only overflows once
  an item states a `hints.minSize` floor: `scroll` holds the cells at their floor and
  reports the excess, `unplace` keeps the rows that fit and sends the rest to
  `unplaced`, composing with the existing count caps. `squeeze` is the default and is
  what grid has always done, so nothing changes for a container that declares nothing.
- **`overflowMode` on strip**, with the host box sized to it.
- **Affordances and content sizing in the declarative path.** `hints` is a prop on
  `<Zone>` / `<Panel>`, and affordances reach the presets, so the declarative and
  imperative paths no longer disagree about what a container can express.
- **`store.setActiveChild(containerId, childId)`.** Shows a child of a stack. No lock
  gates it — `arrange` governs how a container's children are arranged, and which one a
  stack shows is not an arrangement, so a stack locked against rearrangement still
  switches tabs. `useStack().activate` writes through it, and refuses an id that is not a
  child of the container.
- **A name on a preset pane a screen reader lands on.** `<Zone>` / `<Panel>` gave a pane
  that declares `focus` the same roving tab stop `<Container>` gives the children it
  renders, but not the `role="group"` and `aria-label` that go with it there — so arriving
  by keyboard announced nothing. A pane that declares no focus takes no tab stop and still
  gets neither.

### Changed

- **`<Zone config>` and `<Panel container={{ config }}>` are reconciled.** Re-rendering
  with a changed `config` prop was silently ignored, so the only way to change one was
  `store.updateContainerConfig` — the prop read as controlled and was not. It is now
  diffed against what the last render declared: a key the prop drops is deleted, and a key
  a gesture wrote (a stack's `activeId`) is left alone, so a tab click is not undone by the
  next render. Skipped entirely while the container is `arrange`-locked, like the other
  reconciled fields.
- **Destroying a subtree refuses when any node in it is destroy-locked.**
  `unregisterNode` asserted `lock.destroy` on the id it was handed and then cascaded with
  no further checks, so a locked descendant died silently. It now throws `LockedError`
  naming the descendant that refused, and writes nothing. `{ force: true }` and
  `withLocksSuspended` still destroy through it — which is what React unmount, `unsplit`
  and `hydrate` already use. A host that relied on the cascade to clear a locked
  descendant now has to force the call.
- **A seam with no room to move reports `aria-disabled`.** A container squeezed under the
  sum of its panes' `minSize` floors leaves every pane at its floor, and the seam between
  them reported a slider whose `aria-valuemin` equalled its `aria-valuemax`. It keeps its
  tab stop and its position in the reading order; what changes is that it no longer
  promises travel it cannot make.
- **A child a strategy withheld now renders nothing under `<Zone>` / `<Panel>`.** It
  previously fell back to normal flow, unpositioned, because those presets treat a missing
  rect as "nobody is placing me" — which is still what flow mode and an unregistered
  strategy mean. `unplaced` now carries the difference, and `<Container>` has always
  dropped these children, so the two paths agree. Affects grid `overflowMode: 'unplace'`
  and `maxItems` overflow rendered through the declarative presets: those cells disappear
  rather than stacking up below the zone. Render them from `useIsUnplaced` or the
  container view if you were relying on the old behaviour.
