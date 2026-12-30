## A mouse chord can commit a held drag when the pen tip comes up
- where: src/gesture-dom.ts:183 (watchMouseUp)
- scenario: Keep a mouse drag active, then lift a primary pen's tip while holding its barrel button. The pen's chord emits a pointermove naming the released tip and a compatibility mouseup with the barrel button still set. In a browser that exposes this mouseup as a plain MouseEvent, the watcher records the pen event but skips its pen check because buttons is nonzero. It releases the mouse drag at the pen position while the mouse button is still down.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: pen compatibility filtering only handles the final button release
- confidence: likely

## A type-only mouse session survives a new mouse press after a missed release
- where: src/gesture-dom.ts:345 (startPointerSession onPress)
- scenario: Start with the supported press descriptor { pointerType: 'mouse' }, miss the mouseup, then press again in the same window. The new primary mouse pointerdown is ignored because no pointer ID was supplied. Its pressed-button moves keep updating the old gesture and its release commits it. The new press shows the prior mouse press ended and should cancel the old gesture.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: the new-press check requires an ID even for a known primary pointer type
- confidence: sure

## Capture reports success when the pointer is already up
- where: src/gesture-dom.ts:382 (startPointerSession capture)
- scenario: A host tries to capture a mouse pointer after its up event was missed. The session still thinks it is active and the mouse pointer ID still exists, but the pointer has no buttons down. A browser can return from setPointerCapture without taking capture in this state. The method returns true and watches the element as a capture holder even though its contract says a refused capture returns false.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: a nonthrowing capture call is treated as proof of capture
- confidence: sure

## Files read
src/fsm.ts
src/gesture-dom.ts
src/gesture.ts
src/guide/Draft.tsx
src/guide/demos.css
src/guide/demos.tsx
src/guide/draft.css
<!-- done: 3 findings, files read: 7 -->
