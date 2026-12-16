## Reorders can go silent when the geometry source has no measurements yet
- where: src/focus/announcer.ts:164 (bindAnnouncer)
- scenario: Bind the announcer with a geometry source that currently returns null for every pane and has no placement reports. Focus the first pane in a two-pane strip and reorder it to the second slot before geometry is published. Both panes are in both strategy projections, so the geometry filter removes both and suppresses the announcement. The move handler already uses strategy order when geometry supplies no information, and the same reorder announces correctly when the optional source is omitted.
- evidence: read
- severity: low
- fix: src/focus/announcer.ts
- size: function
- cause: unknown geometry treated as authoritative for reorders
- confidence: sure

## Measured inactive tabs can enter the navigation ring
- where: src/focus/navigable.ts:48 (isOpenPane)
- scenario: A host supplies rectOf alone, as permitted by GeometrySource, and still has the old tab's positive rect just after switching a stack's activeId. Both tabs remain lifecycle-visible. With no collapse policy result, the rect short-circuits the strategy visibility check, so cycle or sibling navigation can choose the now-inactive tab. The current stack selection should exclude that tab even while its old measurement survives.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts
- size: function
- cause: a positive rect bypasses strategy visibility when placement is unknown
- confidence: sure

## Succession misses the tab that will replace a dissolving active split
- where: src/focus/successor.ts:62 (isShownInAncestors)
- scenario: A stack contains a Notes tab followed by an active autoUnsplit group with Editor and Search. Close the focused Editor. The successor projection replaces the group with Search in childOrder but leaves activeId pointing to the removed group, so it rejects Search and the stack can leave focus empty. The actual unsplit transfers activeId to Search, which should receive focus in its inherited visible slot.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/split.ts
- size: function
- cause: promotion projects order and placement without selected-slot config
- confidence: sure

## The focus projection drops real candidates when a hide supplies a hidden slot
- where: src/focus/strategy-visibility.ts:150 (shownChildren)
- scenario: Attach a custom strategy whose layout uses the documented hidden list to display a secondary pane when its primary pane is hidden. Hide the focused primary. The lifecycle has already changed to hidden, but the departure projection omits the node before collecting hidden entries. It sees neither pane and lets focus clear or escape, while the host layout receives the hidden slot and displays the secondary pane.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: hide and structural removal both discard the departing record
- confidence: sure

## Succession evaluates the post-removal layout with pre-removal strategy state
- where: src/focus/strategy-visibility.ts:190 (shownChildren)
- scenario: A custom strategy persists the displayed child's ID, uses it to place that child, and implements depart to clear that ID so layout falls back to the first remaining child. Unregister the focused displayed child. Succession sees the remaining items with the stale selected ID and finds no shown successor. The attached host applies depart on the later destroyed lifecycle event, making a remaining child visible after focus has already cleared.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: removal projection bypasses the strategy's depart hook
- confidence: sure

## Strategy navigation receives a different options bag from layout
- where: src/focus/resolve.ts:129 (builtinResolve)
- scenario: Register a custom strategy on a node constructed with config false or a legacy array config. The host normalizes it to an empty options object for layout. Directional navigation passes the original boolean or array to navigate despite declaring a record, so the override can take a different branch or throw while using options that layout handles normally.
- evidence: read
- severity: low
- fix: src/focus/resolve.ts
- size: line
- cause: unchecked config cast bypasses strategyOptions
- confidence: sure

## Home and End accept a stale source that Next and Previous reject
- where: src/focus/resolve.ts:155 (builtinResolve)
- scenario: Enable lifecycle dwell, hide the focused pane, and resolve navigation from its still-published ID before the flush. Next and Previous reject the source using live eligibility, while Home and End use the stale parent to pick an endpoint and can move focus. All four sibling intents should reject this now-hidden source.
- evidence: read
- severity: low
- fix: src/focus/resolve.ts
- size: line
- cause: endpoint navigation omits the source-eligibility check
- confidence: sure

## A custom headless strategy's fallback option can make it behave like a stack for focus
- where: src/focus/strategy-visibility.ts:88 (usesStackStrategy)
- scenario: A headless host runs a custom strategy directly with runStrategyForContainer. Its config uses fallback: 'first' for its own layout rule, and both Notes and Search remain rendered after Editor closes. With no attached registry the focus projection treats the custom strategy as a stack, narrows the shown set to its first pane, and can skip Search even when it is the next visible focusable sibling.
- evidence: read
- severity: low
- fix: src/focus/strategy-visibility.ts
- size: design
- cause: unqualified option keys are used as strategy identity
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 8 findings, files read: 9 -->
