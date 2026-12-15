# throttle: saturation

Repeated blind reviews of the area `throttle` (10 files, 862 lines) at the frozen commit
`77edb81fc6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.32, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.12); the next occasion's chance of a new finding is under 20% (0.6%). The next defect should cost about $2.30. `skulkr scour report throttle` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       10 |   2 |       10 |  10 |   0 |          – |      – |        – | $0.26 |    $0.03 |     1.6 |
|   2 | codex  |       12 |   3 |       14 |   6 |   8 |       15.1 |    1.1 |     7.4% | $0.28 |    $0.04 |     1.6 |
|   3 | codex  |       14 |   1 |       15 |   2 |   5 |       15.3 |    0.3 |     1.6% | $0.29 |    $0.06 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       15 |       15.1 |    0.1 |     0.6% |       – |
| all sources | Chao2     |         6 |       15 |        3.0 |    0.1 |     0.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                    | where                                                     | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------|-----------------------------------------------------------|------:|------:|----------|
| D1  | A dwell wakeup delays unrelated updates beyond their notify window                                        | src/throttle.ts:473 (Publisher.schedule)                  |     1 |     3 | medium   |
| D2  | Published focus points to a node whose published machine is still blurred                                 | src/throttle.ts:628 (Publisher.flush)                     |     1 |     3 | medium   |
| D3  | Stagger waves publish root IDs before the matching records                                                | src/throttle.ts:628 (Publisher.flush)                     |     2 |     1 | medium   |
| D4  | A published-event handler can restart dwell on a node that still publishes in the same wave               | src/throttle.ts:609 (Publisher.flush)                     |     1 |     3 | medium   |
| D5  | An old flush can publish a new episode after a nested flush drains its original entry                     | src/throttle.ts:609 (Publisher.flush)                     |     1 |     3 | medium   |
| D6  | Stagger can publish a moved child's parent link before either parent's child order                        | src/throttle.ts:605 (Publisher.flush)                     |     1 |     3 | medium   |
| D7  | A mutation from a published-event handler can skip the stagger interval                                   | src/throttle.ts:669 (Publisher.scheduleNextWave)          |     1 |     2 | medium   |
| D8  | A drained microtask can consume a later update's scheduled flush                                          | src/throttle.ts:571 (Publisher.runFlush)                  |     1 |     3 | low      |
| D9  | Stagger publishes changes from the same tick in mutation order, not registration order                    | src/throttle.ts:588 (flush)                               |     1 |     3 | low      |
| D10 | Reentrant throttle events can leave a listener's withheld set permanently wrong                           | src/throttle/publisher/mark.ts:84 (markDirty)             |     1 |     3 | medium   |
| D11 | A transition sent through a published machine can stay invisible indefinitely                             | src/throttle/publisher/gate.ts:11 (publishedRecord)       |     1 |     2 | medium   |
| D12 | Time spent notifying subscribers is added to the remaining dwell delay, so the recheck fires late         | src/throttle/publisher/flush.ts:131 (scheduleRecheck)     |     2 |     2 | low      |
| D13 | Reset can notify with a root ID whose record it deleted during the same drain                             | src/throttle/publisher/drain.ts:82 (reset)                |     2 |     2 | medium   |
| D14 | Mutating a shared configuration changes live dwell but leaves the default starvation cap at its old value | src/throttle/publisher/state.ts:93 (createPublisherState) |     2 |     2 | low      |
| D15 | Dwell timing uses the wall clock, so a backward clock correction can stretch a short dwell to minutes     | src/throttle/clock.ts:21 (systemClock)                    |     3 |     1 | low      |
