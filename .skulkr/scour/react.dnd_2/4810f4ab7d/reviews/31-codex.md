## Grid callbacks are told to use a different axis from their built-in resolver
- where: src/react/dnd/useDropIntentTarget.ts:1288 (useDropIntentTarget)
- scenario: Add a dropIntent callback to a normal row-flow placed grid with no declared axis. At the middle of a pane's top edge, ctx.axis is y, so a callback passing that axis to resolveDropIntent classifies the point as an insertion edge. ctx.resolve({ split: true }) uses x and classifies that same edge as a split. The documented main axis should agree with the built-in resolver. Under a quarter turn the callback also gets its legacy axis instead of the resolver's transformed one.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: separate callback and resolver axis rules
- confidence: sure

## Custom-element upgrade watchers keep old grip callbacks alive after the elements upgrade
- where: src/react/dnd/useReorderSources.ts:231 (watchUpgrades)
- scenario: Keep one reorder wrapper mounted while it displays a succession of lazily defined custom widgets alongside transient grip wrappers. Watchers for a tag share a waiting set. Defining the tag removes the registry entry but leaves the set and its callbacks in every surviving watcher's joined collection. A long-lived wrapper accrues one set per tag and retains other callbacks until their grip bindings dispose. The set should be released by each watcher once its tag finishes upgrading.
- evidence: read
- severity: low
- fix: src/react/dnd/useReorderSources.ts
- size: function
- cause: settled subscriptions retained in joined
- confidence: sure

## A CSS-hidden placed pane still receives structural drop intents
- where: src/react/dnd/useDropIntentTarget.ts:411 (visibleDropChild)
- scenario: Keep a placed preset panel lifecycle-visible and set its style to display: none, for example through a responsive class. Its element is still marked data-node and its computed visibility can still be visible. The base-layout path feeds its full placement into the resolver, so dropping in the blank slot can split or stack onto the hidden pane. The measured path already drops boxless elements from the sample.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: line
- cause: display suppression omitted from base-placement eligibility
- confidence: sure

## An external tab strip can render a tab that its click handler refuses to select
- where: src/react/dnd/useStack.ts:159 (useStack)
- scenario: Mount a stack container under a registry that maps a strategy id to stackStrategy, and an external strip under a different registry that maps the same id to floatingStrategy(stackStrategy). Include a visible tab with floating placement. The model reads the mounted host's plain stack and lists the tab. activate consults the strip registry, whose wrapping filter excludes the tab, and returns before setActiveChild can select it using the mounted host's rules.
- evidence: read
- severity: low
- fix: src/react/dnd/useStack.ts
- size: function
- cause: activation overrides the mounted strategy registry
- confidence: sure

## Loading a stylesheet can leave a mounted reorder handle unable to start touch drags
- where: src/react/dnd/useReorderSources.ts:338 (bindGripDisplay)
- scenario: A handle starts as a block and a lazy-loaded stylesheet makes it display: contents around its grip icon. The binding watches mutations on the grip and its ancestors, container-query sizes, and window resize. A stylesheet loading in the document head fires none of those callbacks when the surrounding container has a fixed size. The grip loses its own box without marking its icon to claim touch, so a swipe on the icon scrolls and cancels the drag. The grip's touch claim should follow the loaded stylesheet.
- evidence: read
- severity: medium
- fix: src/react/dnd/useReorderSources.ts
- size: function
- cause: stylesheet load missing from display invalidation
- confidence: sure

## A modal dialog cannot host a drop target if an ancestor is explicitly inert
- where: src/react/dnd/useDropTarget.ts:27 (eligibleElement)
- scenario: Call showModal() on a dialog inside an inert app wrapper and drag between two panes inside the dialog. The modal escapes its ancestor's inertness and accepts pointer input. The registration still walks past the modal and sees the wrapper's inert attribute, so it discards the dialog's active drop target.
- evidence: read
- severity: low
- fix: src/react/dnd/useDropTarget.ts
- size: function
- cause: inert ancestry ignores the modal boundary
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 6 findings, files read: 5 -->
