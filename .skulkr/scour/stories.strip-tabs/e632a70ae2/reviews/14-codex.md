## The layout map shows windows beyond a fitted desktop's visible edge
- where: src/react/stories/StrategyMap.tsx:89 (mapTree)
- scenario: In Exotic Desktop's GIMP preset, drag photo.jpg 150 layout pixels right from its initial x=220. Its right edge moves to x=850. The fitted desktop clips it at x=800, but Properties draws the full 480px window and expands the SVG extent to include the hidden 50px. The map should honor the fitted host's clip rectangle.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticDesktop.stories.tsx, src/react/stories/presetCode.tsx
- size: function
- cause: map clipping inferred only from strategy config
- confidence: sure

## The layout map positions home-screen icons inside the group title area
- where: src/react/stories/StrategyMap.tsx:79 (mapTree)
- scenario: Open Properties for the Exotic Grid iPhone home screen preset. The live page and dock lay out their grids beneath separate group headers. Only the Windows Start presets supply content insets, so the map starts the iPhone grids at the groups' outer origins and gives them the headers' space. It draws both rows of icons higher than the live layout.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticGrid.stories.tsx
- size: function
- cause: missing nested group content insets
- confidence: sure

## The justify row preset publishes partly reset layouts
- where: src/react/stories/Strip.stories.tsx:247 (setJustifyRow)
- scenario: Change Justify from capped to full. The callback clears Inbox's cap and writes its pixel size while Docs and Music still have their old caps. Unthrottled store listeners can observe each of those intermediate states before the rest of the preset is applied. Switching the row preset should publish the complete change in one transaction.
- evidence: read
- severity: low
- fix:
- size: function
- cause: multi-pane preset update has no transaction
- confidence: sure

## The incoming preview tab announces a selected tab without an associated panel
- where: src/react/stories/TabStack.stories.tsx:146 (TabStrip)
- scenario: In Show and Fallback, drag Notes over Docs and hold. The preview adds an accessibility-visible button with role tab and selected state, clears selection and sequential tab stops from all real tabs, and gives the preview tab neither a tab stop nor a panel. The destination Container renders only a placeholder for incoming Notes, so a screen reader can encounter a selection with no accessible content. The preview should preserve an operable semantic tab model or provide the complete relationship.
- evidence: read
- severity: low
- fix:
- size: function
- cause: visual preview is exposed as the semantic selection
- confidence: sure

## Files read

src/react/stories/StrategyMap.tsx
src/react/stories/Strip.stories.tsx
src/react/stories/SuccessorPolicy.stories.tsx
src/react/stories/TabStack.stories.tsx

<!-- done: 4 findings, files read: 4 -->
