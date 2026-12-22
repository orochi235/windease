## Escape leaves the custom seam at its dragged position
- where: src/react/stories/CustomSeam.stories.tsx:341 (BuryWithUseGesture)
- scenario: Drag the Files/Editor seam partway right, then press Escape. The instructions say Escape backs out, but the pane widths stay where the drag put them. The same discrepancy applies after resizing with arrow keys. The move handler writes immediately and cancellation only clears the pending close and ends the session.
- evidence: read
- severity: low
- size: line
- cause: cancellation instructions imply reverting live resize writes
- confidence: sure

## Dropping at the same visible lane position can change the board order
- where: src/react/stories/CustomStrategy.stories.tsx:86 (boardDropIntent)
- scenario: Move Invoice and Refund to the board and use the flip buttons to make the board order Audit (Later), Invoice (Later), Refund (Now), Payroll (Later), Taxes (Later). Drop Invoice on the upper half of Payroll. Invoice remains between Audit and Payroll on screen, but moves after Refund in the saved order. Flip Refund to Later and it now appears above Invoice even though the Invoice drag made no visible reorder. A drop back into the same position in the source lane should preserve its existing child-order slot.
- evidence: read
- severity: low
- size: function
- cause: a lane-local seam is anchored to only one edge of an interleaved child-order interval
- confidence: sure

## Files read

src/react/stories/CustomSeam.stories.tsx
src/react/stories/CustomStrategy.stories.tsx
src/react/stories/DeclarativeDrop.stories.tsx
src/react/stories/DeclarativePlayground.stories.tsx
src/react/stories/Desktop.stories.tsx

<!-- done: 2 findings, files read: 5 -->
