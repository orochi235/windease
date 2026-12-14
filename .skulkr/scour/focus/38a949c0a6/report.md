# focus: saturation

Repeated blind reviews of the area `focus` (7 files, 470 lines) at the frozen commit
`38a949c0a6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.10. `skulkr scour report focus` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       14 |  14 |       14 |  14 |   0 |          – |      – |        – | $0.33 |    $0.02 |     1.7 |
|   2 | codex  |       15 |   5 |       19 |   9 |  10 |       21.0 |    2.0 |     9.6% | $0.47 |    $0.04 |     2.0 |
|   3 | codex  |       15 |   2 |       21 |   7 |   5 |       24.3 |    3.3 |     9.3% | $0.46 |    $0.06 |     2.0 |
|   4 | codex  |       10 |   7 |       28 |  13 |   6 |       38.6 |   10.6 |    18.4% | $0.39 |    $0.06 |     3.1 |
|   5 | codex  |        8 |   4 |       32 |  15 |   7 |       44.9 |   12.9 |    19.6% | $0.37 |    $0.06 |     2.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |         5 |       32 |        5.0 |   12.9 |    19.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                              | where                                                                                                             | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Throttled moves announce a position from before the move                                                                            | src/focus/announcer.ts:22 (positionIn)                                                                            |     1 |     5 | medium   |
| D2  | A pending focus change misattributes structural announcements                                                                       | src/focus/announcer.ts:16 (isFocusInside)                                                                         |     1 |     1 | medium   |
| D3  | An explicit successor-policy refusal is spoken as an empty layout                                                                   | src/focus/announcer.ts:50 (bindAnnouncer)                                                                         |     1 |     3 | low      |
| D4  | An empty focusable container is skipped by successor fallback                                                                       | src/focus/successor.ts:28 (firstLeafDepthFirst)                                                                   |     1 |     3 | medium   |
| D5  | A moved remembered pane can take focus from an unrelated branch                                                                     | src/focus/successor.ts:64 (chooseSuccessor)                                                                       |     1 |     1 | low      |
| D6  | Focus succession can select a tab the stack withholds                                                                               | src/focus/successor.ts:55 (chooseSuccessor)                                                                       |     1 |     4 | medium   |
| D7  | Focus overrides can land inside a hidden subtree                                                                                    | src/focus/successor.ts:10 (isFocusable)                                                                           |     1 |     1 | medium   |
| D8  | A focusable rail drops out of navigation when its last child is hidden                                                              | src/focus/navigable.ts:39 (navigableLeaves)                                                                       |     1 |     3 | medium   |
| D9  | Throttled navigation traverses the new child order before the layout publishes it                                                   | src/focus/navigable.ts:38 (navigableLeaves)                                                                       |     1 |     2 | medium   |
| D10 | One store's navigation policy suppresses the policy of another store                                                                | src/focus/resolve.ts:173 (resolveNavigation)                                                                      |     1 |     3 | low      |
| D11 | Whitespace-only titles suppress the accessible name fallback                                                                        | src/focus/name.ts:13 (accessibleName)                                                                             |     1 |     3 | low      |
| D12 | The public NavIntent documentation promises traversal between groups                                                                | src/focus/types.ts:11 (NavIntent)                                                                                 |     1 |     3 | medium   |
| D13 | A strategy override can send keyboard focus to an unplaced pane                                                                     | src/focus/resolve.ts:111 (builtinResolve)                                                                         |     1 |     3 | medium   |
| D14 | An unchanged reorder is announced as a move                                                                                         | src/focus/announcer.ts:59 (bindAnnouncer)                                                                         |     1 |     2 | low      |
| D15 | Reverse focus cycling skips panes when focusing a pane raises it and reorders the ring                                              | src/focus/resolve.ts:136 (builtinResolve)                                                                         |     2 |     1 | medium   |
| D16 | Backward cycling from a source outside the ring enters at the forward end instead of the last pane                                  | src/focus/resolve.ts:139 (builtinResolve)                                                                         |     2 |     2 | low      |
| D17 | A navigation strategy receives hidden panes among its items                                                                         | src/focus/resolve.ts:96 (builtinResolve)                                                                          |     2 |     2 | medium   |
| D18 | Navigation leaves out an empty pane that layout opened for the current drag                                                         | src/focus/navigable.ts:46 (navigableLeaves)                                                                       |     2 |     2 | low      |
| D19 | A focus raise is announced as a separate pane move                                                                                  | src/focus/announcer.ts:59 (bindAnnouncer)                                                                         |     2 |     3 | low      |
| D20 | Bulk reordering that moves the focused pane produces no announcement                                                                | src/focus/announcer.ts:59 (bindAnnouncer)                                                                         |     3 |     1 | low      |
| D21 | Move announcements count siblings the layout withholds, so the spoken position and total are wrong                                  | src/focus/announcer.ts:21 (positionIn)                                                                            |     3 |     1 | low      |
| D22 | Navigation skips a full-sized empty pane in a grid whose tracks are shared                                                          | src/focus/navigable.ts:58 (navigableLeaves)                                                                       |     4 |     2 | medium   |
| D23 | Arrow and cycle navigation can return a pane that has already been destroyed                                                        | src/focus/resolve.ts:36 (directional), src/focus/resolve.ts:82 (cycleOrder), src/focus/resolve.ts:73 (siblingsOf) |     4 |     1 | medium   |
| D24 | A navigation policy result can move focus to an inactive stack tab                                                                  | src/focus/resolve.ts:202 (resolveNavigation)                                                                      |     4 |     1 | medium   |
| D25 | Root panes have no sibling navigation                                                                                               | src/focus/resolve.ts:70 (siblingsOf)                                                                              |     4 |     1 | low      |
| D26 | Strategy navigation receives items without their collapse extents                                                                   | src/focus/resolve.ts:109 (builtinResolve)                                                                         |     4 |     2 | medium   |
| D27 | A successor's automatic raise changes the name used to announce the departing pane                                                  | src/focus/announcer.ts:54 (bindAnnouncer)                                                                         |     4 |     1 | low      |
| D28 | Cycle navigation breaks spatial ties in publication order                                                                           | src/focus/resolve.ts:81 (cycleOrder)                                                                              |     4 |     1 | low      |
| D29 | When a pane moves past a hidden sibling, the reorder is announced as a move even though the pane's visible position has not changed | src/focus/announcer.ts:73 (bindAnnouncer)                                                                         |     5 |     1 | low      |
| D30 | Mounting a child container inside a visible focusable parent drops the parent from the focus ring because it is no longer a leaf    | src/focus/navigable.ts:46 (navigableLeaves)                                                                       |     5 |     1 | medium   |
| D31 | Directional navigation can return a pane the store already holds as hidden, because the published geometry still includes it        | src/focus/resolve.ts:36 (directional)                                                                             |     5 |     1 | medium   |
| D32 | Removing a pane on the current page can move focus to a pane on an inactive page                                                    | src/focus/successor.ts:101 (chooseSuccessor)                                                                      |     5 |     1 | medium   |
