## A held resize can cross into a replacement strategy under the same ID
- where: src/react/AffordanceHandle.tsx:103 (samePress)
- scenario: Press a grid track gutter and replace the strategy behind its registry key through StrategyRegistryProvider, keeping the same gutter ID and pane IDs. The mounted handle accepts the next pointer move using the old press offset and the replacement strategy. A store transaction switching the parent's strategy away and back can similarly replace the installation while preserving the compared fields. The old press should end when its strategy installation changes.
- evidence: read
- severity: medium
- fix: src/react/useContainerLayout.ts, src/react/affordances.tsx
- size: function
- cause: strategy identity check compares only the lookup key
- confidence: sure

## Fractional resize ranges can be announced as having no travel
- where: src/react/AffordanceHandle.tsx:657 (AffordanceHandle)
- scenario: A grid track with a minimum of 100px and 100.4px of available extent has a real 0.4px move on End. When the current width is 100px, the separator exposes minimum, maximum and current value as 100, including after End, even though its enabled state and actual track width reflect the fractional range. The grid seam tests explicitly exercise fractional endpoints.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ARIA values are rounded to whole pixels
- confidence: sure

## Overshoot armed to hide can carry over into a destructive bury
- where: src/react/AffordanceHandle.tsx:324 (AffordanceHandle.advanceBury)
- scenario: Push a strip seam far enough to arm hiding, then let the host change overshoot from hide to destroy while the pointer remains down. The seam ID, strategy and panes still match. Another small move into the same clamp reuses the accumulated overshoot, changes the recorded action to destroy and offers the same victim. Releasing now destroys a pane armed under the hide rule. The change of action should invalidate the accumulated overshoot and require a new arm.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: accumulated overshoot is not tied to the bury action
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 3 findings, files read: 6 -->
