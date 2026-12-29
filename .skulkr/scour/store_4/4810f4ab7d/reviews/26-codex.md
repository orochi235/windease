## Branching listener loops exhaust the queue before the response limit applies
- where: src/store/transaction.ts:296 (deliver)
- scenario: Subscribe to a pane's meta changes and have the listener increment two different counters in two separate setMeta calls on every event. Each response commits and queues another meta event, so processing one event adds two. The limit measures the depth of each event's ancestry, so the breadth-first queue can exhaust memory while every event is still far below 1,000 responses. The documented loop guard should stop delivery with event-loop.
- evidence: read
- severity: medium
- fix: src/store/transaction.ts
- size: function
- cause: the response limit counts ancestry depth instead of responses across a cascade
- confidence: sure

## Files read

src/store/store.ts
src/store/transaction.ts
src/store/trial.bench.ts
src/store/trial.ts

<!-- done: 1 findings, files read: 4 -->
