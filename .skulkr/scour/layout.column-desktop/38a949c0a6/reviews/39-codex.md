## Nested rectangle channels can detach from the frame they name under Warp
- where: src/layout/channel-rects.ts:42 (mapChannelRects)
- scenario: A custom strategy emits an outer frame, an inset frame attached to the outer frame, and a badge attached to the inset frame. Under a nonlinear Warp, the inset frame is written using the outer frame's transform, but the badge gets the original inset as its reference and Warp maps that reference independently. A badge with the same original rectangle as the inset can therefore get different output coordinates and dimensions from the inset itself.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: design
- cause: enclosing lookup supplies original geometry without the enclosing channel's resolved transform
- confidence: sure

## A flat wrapper can hide a required inner option when it shares the same key
- where: src/layout/config-check.ts:378 (checkKeys)
- scenario: A custom icon strategy declares requiredField('number > 0') for handleSize and is wrapped by desktopStrategy. With an empty flat config, desktop's optional handleSize spec replaces the inner spec at the top level, and the shared-field check skips the absent value. The checker reports no problem even though the wrapped strategy receives the same bag with its required field missing. Supplying inner: {} reports the missing field.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: shared-field checks skip missing values before checking requiredness
- confidence: sure

## Zoom can write a restore record that it cannot read on the next click
- where: src/layout/desktop-controls.ts:320 (dispatchControl)
- scenario: A window with measured or preferred dimensions and placement.size carrying a legacy extension value such as 'auto' displays using its fallback dimensions because itemSize finds neither w nor h on that value. Clicking Zoom copies the string as prior.size. zoomOf then rejects the record it just wrote, so the next Zoom click saves the full-screen geometry as a new starting point instead of restoring the window.
- evidence: read
- severity: low
- fix:
- size: function
- cause: zoom writes an unchecked prior size that its own reader rejects
- confidence: sure

## A wrapper reports a missing flat option when the required value was supplied under inner
- where: src/layout/config-check.ts:390 (checkKeys)
- scenario: Wrap a custom icon strategy with desktopStrategy. Its configSpec declares requiredField('number > 0') for a custom iconSpacing key. Pass { inner: { iconSpacing: 12 } }. The nested value passes validation and is forwarded to the icon strategy, but the merged top-level spec independently reports a missing iconSpacing. The top-level field should only be required when the inner strategy actually receives flat options.
- evidence: read
- severity: medium
- fix: src/layout/inner-config.ts
- size: function
- cause: a required field from the nested schema is also mandatory in the inactive flat schema
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/channel-rects.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 4 findings, files read: 6 -->
