## Initial-focus preflight discards the mount state of arrange-locked zones
- where: src/nuts/preset-initial.ts:205 (loadPresetNodes)
- scenario: Render a preset Zone with `lock: { arrange: true }` and a saved page selection in `state`, then request initial focus on a pane on that page. The actual Zone seeds its state in its factory before the lock can suppress reconciliation (src/react/presets/zone/Zone.tsx:121). The declared trial registers a state-less node and tries to restore state only through the lock-checked reconciler, so the trial can select the default page and reject the visible pane, or accept a pane on the default page that the mounted Zone withholds.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: declared trial omits constructor state
- confidence: sure

## The declared focus trial runs built-in layouts for zones that actually use flow
- where: src/nuts/preset-initial.ts:277 (noteLayouts)
- scenario: Render a stack preset with visible panes A and B, `activeId: 'a'`, and initial focus B under a provider whose registry omits stack. ZoneShell draws both children in flow when the provider lacks the strategy (src/react/presets/zone/ZoneShell.tsx:68). The trial falls back to the core stack implementation, decides A is the only visible pane, and throws before B can mount.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback strategy lookup ignores declared renderer availability
- confidence: sure

## Initial focus can raise a pane out of the viewport that admitted it
- where: src/nuts/preset-initial.ts:381 (assertPresetInitialFocus)
- scenario: Load a 300px-wide strip with `overflowMode: 'unplaced'`, `raise: 'focus'`, two 200px panes A and B, and initial focus A. The trial at 300px admits A, then rolls its viewport note back. The real focus call checks raise eligibility without that viewport (src/store/focus/focus.ts:242), where both 200px panes count as shown. Raising A puts B first, so the layout at 300px now withholds the focused A.
- evidence: read
- severity: medium
- fix: src/nuts/preset.ts
- size: function
- cause: measured visibility is lost before the focus raise
- confidence: sure

## Files read

src/nuts/index.ts
src/nuts/invariants.ts
src/nuts/preset-initial.ts

<!-- done: 3 findings, files read: 3 -->
