# throttle: saturation

Repeated blind reviews of the area `throttle` (11 files, 862 lines) at the frozen commit
`77edb81fc6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D52 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.37. `skulkr scour report throttle` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       10 |   2 |       10 |  10 |   0 |          – |      – |        – | $0.26 |    $0.03 |     1.6 |
|   2 | codex  |       12 |   3 |       14 |   6 |   8 |       15.1 |    1.1 |     7.4% | $0.28 |    $0.04 |     1.6 |
|   3 | codex  |       14 |   1 |       15 |   2 |   5 |       15.3 |    0.3 |     1.6% | $0.29 |    $0.06 |     1.9 |
|   4 | codex  |        6 |   6 |       21 |   8 |   5 |       25.8 |    4.8 |    13.4% | $0.29 |    $0.05 |     1.6 |
|   5 | codex  |        8 |   4 |       25 |   8 |   9 |       27.8 |    2.8 |    10.2% | $0.35 |    $0.06 |     2.2 |
|   6 | codex  |        9 |   2 |       27 |   7 |   8 |       29.6 |    2.6 |     8.1% | $0.39 |    $0.07 |     2.2 |
|   7 | codex  |        4 |   4 |       31 |  11 |   8 |       37.5 |    6.5 |    14.1% | $0.37 |    $0.07 |     2.6 |
|   8 | codex  |        6 |   4 |       35 |  13 |  10 |       42.4 |    7.4 |    15.4% | $0.39 |    $0.08 |     2.9 |
|   9 | codex  |        6 |   2 |       37 |  12 |  12 |       42.3 |    5.3 |    12.8% | $0.35 |    $0.08 |     3.1 |
|  10 | codex  |        6 |   0 |       37 |   7 |  16 |       38.4 |    1.4 |     5.7% | $0.33 |    $0.09 |     2.1 |
|  11 | codex  |        4 |   4 |       41 |  11 |  16 |       44.4 |    3.4 |     9.9% | $0.37 |    $0.09 |     2.3 |
|  12 | codex  |        6 |   5 |       46 |  15 |  17 |       52.1 |    6.1 |    13.5% | $0.39 |    $0.09 |     2.5 |
|  13 | codex  |        6 |   3 |       49 |  16 |  18 |       55.6 |    6.6 |    13.7% | $0.36 |    $0.09 |     1.9 |
|  14 | codex  |        8 |   2 |       51 |  14 |  21 |       55.3 |    4.3 |    10.7% | $0.45 |    $0.10 |     3.1 |
|  15 | codex  |        3 |   3 |       54 |  17 |  21 |       60.4 |    6.4 |    13.3% | $0.42 |    $0.10 |     2.8 |
|  16 | codex  |        4 |   2 |       56 |  17 |  23 |       61.9 |    5.9 |    12.7% | $0.37 |    $0.10 |     2.4 |
|  17 | codex  |        3 |   3 |       59 |  20 |  23 |       67.2 |    8.2 |    15.1% | $0.44 |    $0.10 |     3.1 |
|  18 | codex  |        4 |   2 |       61 |  21 |  23 |       70.1 |    9.1 |    15.5% | $0.37 |    $0.11 |     2.1 |
|  19 | codex  |        4 |   0 |       61 |  20 |  22 |       69.6 |    8.6 |    14.4% | $0.40 |    $0.11 |     2.5 |
|  20 | codex  |        5 |   1 |       62 |  20 |  22 |       70.6 |    8.6 |    13.9% | $0.43 |    $0.12 |     2.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       11 |       17.3 |    6.3 |    24.5% |       – |
| all sources | Chao2     |        23 |       62 |       20.0 |    8.2 |    11.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                     | where                                                                                                        | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A dwell wakeup delays unrelated updates beyond their notify window                                                                         | src/throttle.ts:473 (Publisher.schedule)                                                                     |     1 |     3 | medium   |
| D2  | Published focus points to a node whose published machine is still blurred                                                                  | src/throttle.ts:628 (Publisher.flush)                                                                        |     1 |     3 | medium   |
| D3  | Stagger waves publish root IDs before the matching records                                                                                 | src/throttle.ts:628 (Publisher.flush)                                                                        |     2 |     1 | medium   |
| D4  | A published-event handler can restart dwell on a node that still publishes in the same wave                                                | src/throttle.ts:609 (Publisher.flush)                                                                        |     1 |     3 | medium   |
| D5  | An old flush can publish a new episode after a nested flush drains its original entry                                                      | src/throttle.ts:609 (Publisher.flush)                                                                        |     1 |     3 | medium   |
| D6  | Stagger can publish a moved child's parent link before either parent's child order                                                         | src/throttle.ts:605 (Publisher.flush)                                                                        |     1 |     3 | medium   |
| D7  | A mutation from a published-event handler can skip the stagger interval                                                                    | src/throttle.ts:669 (Publisher.scheduleNextWave)                                                             |     1 |     2 | medium   |
| D8  | A drained microtask can consume a later update's scheduled flush                                                                           | src/throttle.ts:571 (Publisher.runFlush)                                                                     |     1 |     3 | low      |
| D9  | Stagger publishes changes from the same tick in mutation order, not registration order                                                     | src/throttle.ts:588 (flush)                                                                                  |     1 |     3 | low      |
| D10 | Reentrant throttle events can leave a listener's withheld set permanently wrong                                                            | src/throttle/publisher/mark.ts:84 (markDirty)                                                                |     1 |     3 | medium   |
| D11 | A transition sent through a published machine can stay invisible indefinitely                                                              | src/throttle/publisher/gate.ts:11 (publishedRecord)                                                          |     1 |     2 | medium   |
| D12 | Time spent notifying subscribers is added to the remaining dwell delay, so the recheck fires late                                          | src/throttle/publisher/flush.ts:131 (scheduleRecheck)                                                        |     2 |     2 | low      |
| D13 | Reset can notify with a root ID whose record it deleted during the same drain                                                              | src/throttle/publisher/drain.ts:82 (reset)                                                                   |     2 |     2 | medium   |
| D14 | Mutating a shared configuration changes live dwell but leaves the default starvation cap at its old value                                  | src/throttle/publisher/state.ts:93 (createPublisherState)                                                    |     2 |     2 | low      |
| D15 | Dwell timing uses the wall clock, so a backward clock correction can stretch a short dwell to minutes                                      | src/throttle/clock.ts:21 (systemClock)                                                                       |     3 |     1 | low      |
| D16 | Registering a child into a parent held by dwell can publish the child before the parent's child order is published                         | src/throttle/publisher/Publisher.ts:80 (stageRegistration)                                                   |     4 |     3 | medium   |
| D17 | When a subscriber makes an update during a staggered wave, that update can be published without waiting out the notify window              | src/throttle/publisher/flush.ts:33 (schedule)                                                                |     4 |     3 | medium   |
| D18 | Hydration can publish a parent's child order that lists a child which is still withheld                                                    | src/throttle/publisher/drain.ts:77 (reset)                                                                   |     4 |     3 | medium   |
| D19 | Publication events are stamped with the wave's start time, even for records committed after callbacks ran                                  | src/throttle/publisher/flush.ts:153 (publishWave), src/throttle/publisher/drain.ts:80 (reset)                |     4 |     2 | low      |
| D20 | If an ID is registered again before its deletion is published, it keeps its old registration rank                                          | src/throttle/publisher/mark.ts:50 (markDirty)                                                                |     4 |     2 | low      |
| D21 | A full flush skips a node that was pending from the start when a listener adds a structural dependency mid-flush                           | src/throttle/publisher/flush.ts:118 (publishWave)                                                            |     4 |     3 | medium   |
| D22 | Atomic waves publish more nodes than the stagger policy's promised hard per-wave node limit                                                | src/throttle/policy.ts:36 (ThrottlePolicy.stagger)                                                           |     5 |     2 | medium   |
| D23 | Large structural waves traverse every member of the same group again and again, giving quadratic cost                                      | src/throttle/publisher/flush.ts:115 (publishWave)                                                            |     5 |     1 | medium   |
| D24 | A nested flush can deliver a stale pending event after the record it describes has already published                                       | src/throttle/publisher/state.ts:113 (batchEpisodeEvents)                                                     |     5 |     1 | medium   |
| D25 | Docs for the pending payload describe dirty marks and dwell timing that no longer exist                                                    | src/throttle/payloads.ts:39 (PendingPublish.coalesced), src/throttle/payloads.ts:65 (ThrottlePendingPayload) |     5 |     1 | low      |
| D26 | pendingOf reports a node's gate as open while a focus record linked to it is still in dwell                                                | src/throttle/publisher/mark.ts:27 (pendingOf)                                                                |     6 |     1 | low      |
| D27 | Removing withheld children from the published order leaves the published pin slots out of step with that order                             | src/throttle/publisher/flush.ts:10 (projectPublishedOrder)                                                   |     6 |     1 | medium   |
| D28 | Reusing a root ID for a child leaves a permanent phantom root in the published globals                                                     | src/throttle/publisher/globals.ts:74 (publishGlobals)                                                        |     7 |     4 | medium   |
| D29 | Reset during a reentrant focus handoff can expose two nodes as focused at once                                                             | src/throttle/publisher/drain.ts:82 (reset)                                                                   |     7 |     2 | medium   |
| D30 | A projected pin update can permanently drop a nested container's newly added children from the published order                             | src/throttle/publisher/flush.ts:22 (projectPublishedOrder)                                                   |     7 |     3 | medium   |
| D31 | A notify window armed by a subscriber can delay an already-running dwell past its deadline                                                 | src/throttle/publisher/flush.ts:217 (scheduleNextWave)                                                       |     7 |     2 | medium   |
| D32 | Hydrate can publish a node moved by a reentrant call without publishing its destination parent's child order                               | src/throttle/publisher/drain.ts:80 (reset)                                                                   |     8 |     2 | medium   |
| D33 | Cancellation skips scheduled handles that are valid but nullish, which an injectable clock can return, so those timers are never cancelled | src/throttle/publisher/flush.ts:106 (cancelScheduled)                                                        |     8 |     2 | low      |
| D34 | An older dwell wakeup can publish a reentrant edit before that edit's notify window ends                                                   | src/throttle/publisher/flush.ts:164 (publishWave)                                                            |     8 |     2 | medium   |
| D35 | Registration groups that link to each other can stop publication permanently                                                               | src/throttle/publisher/flush.ts:234 (scheduleNextWave)                                                       |     8 |     2 | high     |
| D36 | When a focus handoff involves the empty node ID, two records can be published as focused                                                   | src/throttle/publisher/globals.ts:38 (linkedEntries)                                                         |     9 |     2 | low      |
| D37 | A full stagger wave can publish an edit a subscriber made before that edit's notify window ends                                            | src/throttle/publisher/flush.ts:220 (scheduleNextWave)                                                       |     9 |     2 | medium   |
| D38 | Hydration can publish a child before its newly registered destination parent is published                                                  | src/throttle/publisher/drain.ts:76 (reset)                                                                   |    11 |     4 | medium   |
| D39 | A staggered root deletion moves surviving roots out of order in the published globals                                                      | src/throttle/publisher/globals.ts:85 (publishGlobals)                                                        |    11 |     2 | medium   |
| D40 | A staggered child can be held back by an unrelated dwell on its parent                                                                     | src/throttle/publisher/globals.ts:57 (pendingParent)                                                         |    11 |     2 | medium   |
| D41 | Publishing a burst of roots does cubic work before subscribers are notified                                                                | src/throttle/publisher/globals.ts:85 (publishGlobals)                                                        |    11 |     2 | low      |
| D42 | A reentrant move can let queued overflow publish without waiting out its stagger interval                                                  | src/throttle/publisher/flush.ts:278 (scheduleNextWave)                                                       |    12 |     1 | medium   |
| D43 | A parent edit can trigger a second subscriber notification for the same ready wave                                                         | src/throttle/publisher/flush.ts:154 (publishWave)                                                            |    12 |     1 | low      |
| D44 | Re-registering a root moves its old published record in the globals before the replacement publishes                                       | src/throttle/publisher/globals.ts:82 (publishGlobals)                                                        |    12 |     2 | low      |
| D45 | Unthrottled mutations still read the throttle clock                                                                                        | src/throttle/publisher/flush.ts:85 (schedule)                                                                |    12 |     3 | low      |
| D46 | Changing unrelated keys in a shared dwell configuration alters the starvation cap                                                          | src/throttle/publisher/state.ts:112 (createPublisherState)                                                   |    12 |     1 | low      |
| D47 | Hydration can leave the published focus index pointing at a record whose published machine is blurred                                      | src/throttle/publisher/drain.ts:70 (reset)                                                                   |    13 |     1 | medium   |
| D48 | A reentrant flush can notify subscribers before it delivers its publication event                                                          | src/throttle/publisher/flush.ts:188 (publishWave)                                                            |    13 |     1 | medium   |
| D49 | When hydration absorbs a reentrant edit, a notification timer is left armed with nothing to publish                                        | src/throttle/publisher/drain.ts:86 (reset)                                                                   |    13 |     2 | low      |
| D50 | A pinned reorder joined to structural changes waits out an unrelated lifecycle dwell before publishing                                     | src/throttle/publisher/mark.ts:104 (joinStructuralChanges)                                                   |    14 |     1 | medium   |
| D51 | A burst of metadata edits rescans the entire sibling order on each record sync, giving superlinear cost                                    | src/throttle/publisher/flush.ts:50 (syncPublishedRecord)                                                     |    14 |     1 | low      |
| D52 | If a publication listener keeps triggering flushes and the loop then stops, changes already committed are left unpublished                 | src/throttle/publisher/flush.ts:171 (flush)                                                                  |    15 |     5 | medium   |
| D53 | The pending-event docs contradict themselves about when the dwell gate can be read                                                         | src/throttle/payloads.ts:61 (ThrottlePendingPayload)                                                         |    15 |     1 | low      |
| D54 | Copying a throttle policy loses read-only settings that are defined as prototype getters                                                   | src/throttle/publisher/state.ts:113 (createPublisherState)                                                   |    15 |     3 | low      |
| D55 | Staggered moves can publish a parent/child cycle in a tree that has none                                                                   | src/throttle/publisher/globals.ts:53 (pendingParent)                                                         |    16 |     1 | high     |
| D56 | A burst of child registrations rescans the whole sibling order once per child, giving superlinear cost                                     | src/throttle/publisher/flush.ts:15 (projectPublishedOrder)                                                   |    16 |     4 | medium   |
| D57 | A group that becomes unblocked during a stagger wave loses its oldest-dirty priority in later waves                                        | src/throttle/publisher/flush.ts:246 (publishWave)                                                            |    17 |     1 | medium   |
| D58 | A wide registration burst makes pendingParent rescan the full intended sibling order once per child, giving superlinear cost               | src/throttle/publisher/globals.ts:66 (pendingParent)                                                         |    17 |     1 | medium   |
| D59 | The max-wait trace reports a publication even though its focus partner still blocks it                                                     | src/throttle/publisher/gate.ts:85 (isEligible)                                                               |    17 |     3 | low      |
| D60 | A structural reorder waits out an unrelated child's lifecycle dwell before publishing                                                      | src/throttle/publisher/flush.ts:215 (publishWave)                                                            |    18 |     1 | medium   |
| D61 | A focused pane can be published while an ancestor of it is still hidden (withheld)                                                         | src/throttle/publisher/globals.ts:41 (linkedEntries)                                                         |    18 |     2 | medium   |
| D62 | A burst of root registrations rebuilds the published root list once per record, giving superlinear cost                                    | src/throttle/publisher/globals.ts:87 (publishGlobals)                                                        |    20 |     1 | low      |
