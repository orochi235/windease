## Pasted JSX listings fail to typecheck because node IDs are emitted as plain strings
- where: src/react/stories/presetCode.tsx:71 (presetJsx)
- scenario: Copy the JSX tab for the Blender strip preset into a TSX component → each literal id, and any explicit parentId on a nested Zone, fails assignment to the branded NodeId prop. The element builder brands the IDs and the listing should emit equivalent expressions.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: JSX printer skips the ID conversion performed by the element builder
- confidence: sure

## Golden Layout JSX loses pinning, pruning, and unsplit policies
- where: src/react/stories/presetCode.tsx:20 (nodeProps)
- scenario: Use the Golden Layout IDE preset's declarative tree and move the sole tab out of a stack → the empty stack survives, where the store built from that same preset prunes it. The declarative tree also allows pins in Golden Layout containers and fails to dissolve a nested row or column left with a single child because neither path through nodeProps forwards the preset's container policies.
- evidence: read
- severity: medium
- fix: src/react/presets.tsx
- size: design
- cause: container policy fields omitted at the declarative boundary
- confidence: sure

## Custom leaf kinds disappear when a preset is rendered as JSX
- where: src/react/stories/presetCode.tsx:30 (nodeProps)
- scenario: Give a parented preset leaf kind 'terminal' so a kind-based renderer can select its chrome → the generated Panel receives kind='terminal' but constructs a node with kind 'panel', while presetToStore preserves 'terminal'. The listing also emits a kind prop missing from PanelProps.
- evidence: read
- severity: medium
- fix: src/react/presets.tsx
- size: design
- cause: Panel hardcodes the kind the preset adapter tries to pass
- confidence: sure

## JSX string attributes can break the listing or change an ID
- where: src/react/stories/presetCode.tsx:72 (presetJsx)
- scenario: Build a preset with a container ID derived from the user-facing label 'Desk "2"' → id="Desk "2"" is malformed JSX, although the element builder uses the full ID. An ID containing the literal text '&amp;' also changes on paste because JSX decodes entities in quoted attributes.
- evidence: read
- severity: low
- fix:
- size: line
- cause: raw interpolation into quoted JSX attributes
- confidence: sure

## Multiline sample data breaks the JavaScript and JSX listings
- where: src/react/stories/presetCode.tsx:117 (literal)
- scenario: Supply a two-line title through the preset titles helper or set a meta field to a paragraph with a newline → the Data and JSX tabs put a literal line break inside a single-quoted JavaScript string. Copying the example produces a syntax error instead of reproducing the data.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: string literal escaping omits line terminators
- confidence: sure

## Elided data arrays gain a hole when copied
- where: src/react/stories/presetCode.tsx:132 (literal)
- scenario: Copy an Exotic Pack Data listing with hundreds of children → the displayed array has a comma on both sides of the omission comment, so evaluating the excerpt places a hole between the seventh entry and the last. Feeding that excerpt into presetTree spreads the hole into an undefined child and fails on its id. The excerpt should produce the displayed subset as a dense array.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: elision marker formatted as an array element
- confidence: sure

## Preset tabs leave every tab in the Tab sequence and ignore arrow keys
- where: src/react/stories/presetCode.tsx:164 (PresetCode)
- scenario: Focus Properties with the keyboard and press Right Arrow → focus and selection stay on Properties. Pressing Tab walks the other tab buttons instead of moving past the tab list. The tablist role calls for arrow navigation between tabs and a single tab stop in the list.
- evidence: read
- severity: low
- fix:
- size: function
- cause: tab semantics implemented with click-only selection and default button focus
- confidence: sure

## The Golden Layout JSX leaves the drop behavior declared in its preset inactive
- where: src/react/stories/presetCode.tsx:20 (nodeProps)
- scenario: Render the Golden Layout JSX with the story's drag and strategy providers and try to drag a tab onto a stack edge → the generated Zone carries config.drop.split but never registers as a drop target because acceptsDrops is absent. The split behavior declared in those options cannot run.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: strategy drop options forwarded without enabling the React drop target
- confidence: sure

## A leaf-root preset throws when rendered as an element
- where: src/react/stories/presetCode.tsx:54 (presetElement)
- scenario: Build a Golden Layout preset whose root is a single component with no surrounding row or stack → fromGoldenLayout returns a leaf, and presetToStore creates the root node. Rendering presetElement instead creates a parentless Panel, whose factory throws. The JSX tab emits the same parentless Panel.
- evidence: read
- severity: low
- fix: src/react/presets.tsx
- size: design
- cause: root leaves mapped to a component that requires membership
- confidence: sure

## The JSX listing elides layout options along with long child lists
- where: src/react/stories/presetCode.tsx:72 (presetJsx)
- scenario: Describe a 12-column grid with twelve explicit widths in config.tracks.cols → the live element receives all twelve widths, but the default JSX listing prints only seven leading widths and the last. Restoring a dense array around the elision still leaves a different layout on paste. Only the child listing is advertised as shortened.
- evidence: read
- severity: low
- fix:
- size: function
- cause: child elision limit applied recursively to prop values
- confidence: sure

## Two preset detail sections cross-reference the same tab and panel IDs
- where: src/react/stories/presetCode.tsx:170 (PresetCode)
- scenario: Render two PresetCode components side by side to compare two presets → both emit the same DOM IDs. The second tab's aria-controls can resolve to the first panel, and the second panel's aria-labelledby can resolve to a tab in the first section.
- evidence: read
- severity: low
- fix:
- size: line
- cause: accessibility IDs scoped to tab names only
- confidence: sure

## Themed aura faces omit the card kind needed to play them
- where: src/react/stories/board-cards.ts:998 (cardPool)
- scenario: Deal or draw an aura from a themed set → its visible type is a theme label such as 'Match' or 'Notification', with no Aura designation. CardPrint displays that label as the whole type line, while drop acceptance checks the hidden cardKind and requires a friendly unit as the target. An aura's printed type should identify the special placement rule regardless of theme.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: themed labels replace the mechanical type instead of supplementing it
- confidence: sure

## Unthemed nonlands receive expansion marks reserved for themed cards
- where: src/react/stories/board-cards.ts:1001 (cardPool)
- scenario: Generate the default 320-card pool → the rounded land and theme quotas fill 307 slots, so 13 generic nonlands enter the same expansion fallback as lands and receive marks from the nine theme-owned sets. The generator reserves that fallback for lands and describes the eggplant mark as identifying the dating run, yet an ordinary nonland can carry it without any dating content.
- evidence: read
- severity: low
- fix:
- size: function
- cause: land exception applied to every slot without a theme
- confidence: sure

## Rounding small pool quotas drops whole themes in declaration order
- where: src/react/stories/board-cards.ts:931 (themePlan)
- scenario: Call cardPool(10) for a small sample → the independently rounded quotas produce 12 slots and the truncation always drops Under the Sink and Divorce before the RNG shuffles anything. A 7% theme loses its only slot while several 5% themes keep theirs. Allocation should resolve rounding against the requested total instead of silently favoring earlier declarations.
- evidence: read
- severity: low
- fix:
- size: function
- cause: independent rounding followed by truncation before shuffle
- confidence: sure

## Files read

src/react/stories/board-cards.ts
src/react/stories/presetCode.tsx
src/react/stories/share-label.ts

<!-- done: 14 findings, files read: 3 -->
