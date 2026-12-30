## Standalone machines count only the responses that return to the same machine
- where: src/fsm.ts:208 (Machine.deliver)
- scenario: Two standalone machines each toggle when the other machine's subscriber fires. Starting either machine gives the nested machine a fresh response count on each round, so the pair keeps delivering roughly twice the documented 1,000-response limit before stopping. The limit should count each response in the chain.
- evidence: read
- severity: low
- fix: src/fsm.test.ts
- size: design
- cause: response ancestry is local to each machine
- confidence: sure

## A type-only pointer session misses the replacement press after a lost release
- where: src/gesture-dom.ts:333 (startPointerSession, onPress)
- scenario: A host follows a mouse with the supported `{ pointerType: 'mouse' }` form. If its previous release was missed, the next primary mouse press should cancel the stale session. The missing original ID bypasses the entire replacement-press check, so the old session can instead release using the new click's pointerup.
- evidence: read
- severity: low
- fix: src/gesture-dom.test.ts
- size: line
- cause: replacement-press detection gates the type match on a known ID
- confidence: sure

## A pen chord can release an unrelated mouse session
- where: src/gesture-dom.ts:183 (watchMouseUp)
- scenario: On a browser delivering legacy compatibility mouse events for a primary pen, hold a real mouse press while lifting the pen tip with its barrel button still down. The pen's pointermove identifies the tip release, but the subsequent compatibility mouseup can carry the barrel bit. The zero-buttons condition skips the pen filter and delivers the mouse session's release even though its button is still held.
- evidence: read
- severity: low
- fix: src/gesture-dom.test.ts
- size: function
- cause: pen compatibility filtering assumes an empty button mask
- confidence: likely

## A native selection drag can strand a custom pointer session
- where: src/gesture-dom.ts:361 (startPointerSession)
- scenario: Start a custom seam from selected text in WebKit, as a host using the README's startPointerSession recipe can do. WebKit can take over as a native selection drag and stop delivering pointer events. The session handles neither native drag start nor its completion, so the seam can stay active with the window listeners attached after release. The built-in handles already guard this WebKit path with holdNativeDrag.
- evidence: read
- severity: medium
- fix: src/gesture-dom.test.ts, README.md
- size: function
- cause: no handling for native drag takeover
- confidence: likely

## Files read
src/fsm.ts
src/gesture-dom.ts
src/gesture.ts
src/guide/Draft.tsx
src/guide/demos.css
src/guide/demos.tsx
src/guide/draft.css

<!-- done: 4 findings, files read: 7 -->
