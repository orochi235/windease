## Generated JSX fails to typecheck against the React presets
- where: src/react/stories/presetCode.tsx:73 (presetJsx)
- scenario: Paste the Blender preset's JSX into a TypeScript story using windease's Zone and Panel. The emitted id and parentId string attributes are rejected by NodeId-typed props. The element builder brands those same strings with asNodeId before passing them to React.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: JSX serializer omits NodeId conversion
- confidence: sure

## Generated JSX drops the container policies that make Golden Layout work
- where: src/react/stories/presetCode.tsx:20 (nodeProps)
- scenario: Rebuild golden-layout-ide with presetElement or its JSX. Move the last tab out of a generated stack. Its empty wrapper stays behind because autoPrune was dropped. The same conversion loses autoUnsplit on nested rows and columns and restores pinning on containers that explicitly refuse it. presetToStore preserves all three policies.
- evidence: read
- severity: medium
- fix: src/react/presets.tsx
- size: design
- cause: container policy fields omitted from the declarative conversion
- confidence: sure

## Elided JavaScript arrays contain a hole
- where: src/react/stories/presetCode.tsx:131 (literal)
- scenario: Open the Data listing for a pack preset with more than eight children and evaluate the displayed array. The renderer emits a comma before and after the elision comment. JavaScript reads the intervening position as a hole, so the displayed list produces seven children, a missing element and the last child. Passing that data into presetTree eventually attempts to read id off the missing child.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: elision comment joined as an array element
- confidence: sure

## Preset listings produce invalid string literals for multiline content
- where: src/react/stories/presetCode.tsx:117 (literal)
- scenario: Supply a preset data node with a two-line meta.title, such as a heading and subtitle separated by a newline. The generated Data and JSX listings put the raw line break inside a single-quoted JavaScript string. The title renders as data, but the displayed source fails to parse.
- evidence: read
- severity: low
- fix:
- size: line
- cause: string escaping omits line terminators
- confidence: sure

## JSX attribute serialization corrupts ids containing quotes or character references
- where: src/react/stories/presetCode.tsx:73 (presetJsx)
- scenario: Give a node in a typed preset the id `research "draft"` or `sales &amp; support`. The element path preserves the id, while the JSX listing ends the attribute at the quote or decodes the character reference to an ampersand when parsed. Generated source should preserve the original id.
- evidence: read
- severity: low
- fix:
- size: line
- cause: attribute strings interpolated without JSX escaping
- confidence: sure

## Preset detail tabs lack keyboard tab navigation
- where: src/react/stories/presetCode.tsx:164 (PresetCode)
- scenario: Tab to Properties and press Right Arrow to reach JSX. Focus and selection stay on Properties because the tablist installs only click handlers. All four tabs also take separate Tab stops, so Tab from the selected tab moves to the next unselected tab instead of leaving the tablist.
- evidence: read
- severity: low
- fix:
- size: function
- cause: tab roles implemented without keyboard navigation and roving focus
- confidence: sure

## Two preset detail panels share the same ARIA ids
- where: src/react/stories/presetCode.tsx:170 (PresetCode)
- scenario: Render two PresetCode instances in a comparison story and select Data in the second. Its tab's aria-controls points to an id shared by both panels and the second panel's aria-labelledby points to an id shared by both Data tabs. Each tab and panel should resolve to the corresponding element in its own instance.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed ids reused across component instances
- confidence: sure

## Generic nonland cards receive expansion symbols reserved for themed runs
- where: src/react/stories/board-cards.ts:1001 (cardPool)
- scenario: The duel board's default 320-card pool assigns 307 slots to lands and themes after rounding. The remaining 13 become unthemed nonlands. With every expansion already assigned to a theme, those generic cards pick from the full expansion bank, so the board displays reserved symbols on unrelated cards. The stated exception to themed ownership is for lands.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticBoard.stories.tsx
- size: function
- cause: shared expansion fallback for lands and unthemed nonlands
- confidence: sure

## Generated panels lose the preset's custom leaf kinds
- where: src/react/stories/presetCode.tsx:30 (nodeProps)
- scenario: Rebuild the Photoshop preset with presetElement. The ps-canvas leaf declares kind canvas. The generated Panel receives that prop, but Panel hardcodes kind panel and has no kind prop in its type. Chrome consumers see panel instead of canvas, and the printed kind attribute also fails type checking.
- evidence: read
- severity: medium
- fix: src/react/presets.tsx
- size: function
- cause: generated leaf props assume Panel supports custom kinds
- confidence: sure

## A single-component Golden Layout preset throws when rebuilt as JSX
- where: src/react/stories/presetCode.tsx:54 (presetElement)
- scenario: Call fromGoldenLayout with a root component and render presetElement inside a Provider. The converter returns a root leaf, which presetToStore can register without a parent. presetElement renders a Panel with no parent context or prop, so Panel throws during registration. The generated JSX has the same problem.
- evidence: read
- severity: low
- fix:
- size: design
- cause: leaf conversion assumes every leaf has a parent
- confidence: sure

## Files read

src/react/stories/board-cards.ts
src/react/stories/presetCode.tsx
src/react/stories/share-label.ts

<!-- done: 10 findings, files read: 3 -->
