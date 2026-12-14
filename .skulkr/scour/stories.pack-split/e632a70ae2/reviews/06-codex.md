## Switching between long preset tabs carries over the previous tab's scroll position
- where: src/react/stories/presetCode.tsx:213 (PresetCode)
- scenario: Open a nested preset with long JSX and Mechanics listings, such as the Emacs side-window preset. Scroll one listing down, then open the other for the first time. Both listings use the same scrolling panel and reuse the same pre/code elements, so the newly selected listing can open at the old offset instead of its first lines.
- evidence: read
- severity: low
- fix:
- size: function
- cause: one scroll container reused for all tabs
- confidence: sure

## Elided JSX can leave the last child's pin outside the copied list
- where: src/react/stories/presetCode.tsx:91 (presetJsx)
- scenario: Generate JSX for an Emacs frame built with nine side windows using the repository's emacsFrame builder, which pins them to slots 0 through 8. At the default limit the listing emits slots 0 through 6 and slot 8, so the copied JSX has eight children and an out-of-range pin. The omitted child should not make the example throw when mounted.
- evidence: read
- severity: low
- fix:
- size: function
- cause: child elision keeps absolute pin indices
- confidence: likely

## A standalone focusable preset is emitted as a Panel that requires a parent
- where: src/react/stories/presetCode.tsx:58 (presetElement)
- scenario: Use { id: 'inspector', meta: { title: 'Inspector' } } as a preset's mechanics. presetToStore builds it as a standalone focusable node. Mounting presetElement in the same fresh store context throws the Panel parent error, and presetJsx prints the same unusable root. The conversion should represent the supported root shape or reject it at the conversion boundary with a declared constraint.
- evidence: read
- severity: low
- fix:
- size: design
- cause: all non-container nodes mapped to parent-required Panel
- confidence: sure

## Copying a listing loses a data entry named __proto__
- where: src/react/stories/presetCode.tsx:143 (literal)
- scenario: Use titles({ ['__proto__']: 'Inspector' }) for a child whose ID is '__proto__'. The preset reads that own data entry, but the Data listing prints it as a literal __proto__ property. Evaluating the copied object sets its prototype instead of recreating the own entry, so presetTree no longer merges the title.
- evidence: read
- severity: low
- fix:
- size: line
- cause: property emitted using object-literal prototype setter syntax
- confidence: sure

## The Mechanics tab truncates arrays that define layout
- where: src/react/stories/presetCode.tsx:237 (PresetCode)
- scenario: Open Mechanics for the nine-column grid configuration already used in presetCode.test.tsx, with tracks.cols set to [10, 11, 12, 13, 14, 15, 16, 17, 18] and no explicit cols. The listing drops the 17px track. Copying the mechanics yields an eight-column grid whose last track is now at a different index. The child-list preview limit should leave strategy configuration intact.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: recursive array elision does not distinguish children from strategy options
- confidence: sure

## A pane explicitly marked visible can stay hidden after a preset update
- where: src/react/stories/presetCode.tsx:41 (nodeProps)
- scenario: Render presetElement with a child whose hidden field is true, then rerender it at the same position with that child ID and hidden set to false. nodeProps omits the false value. The Panel's lifecycle reconciler leaves a previously hidden node hidden when the prop is absent, although the replacement preset explicitly shows it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: truthiness check drops explicit false
- confidence: sure

## Keyboard focus can skip the selected tab's scrollable listing
- where: src/react/stories/presetCode.tsx:215 (PresetCode)
- scenario: In a browser that does not automatically make scroll containers keyboard-focusable, select a long JSX listing with ArrowRight and press Tab. The panel and its code have no tab stop, so focus leaves the widget and keyboard scrolling cannot reach the clipped lines. The selected panel should be reachable after its tab.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: scrollable tabpanel has no explicit focus target
- confidence: sure

## Files read

src/react/stories/board-cards.ts
src/react/stories/presetCode.tsx
src/react/stories/share-label.ts

<!-- done: 7 findings, files read: 3 -->
