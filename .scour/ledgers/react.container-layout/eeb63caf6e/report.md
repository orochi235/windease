# react.container-layout: saturation

Repeated blind reviews of the area `react.container-layout` (6 files, 1731 lines) at the frozen commit
`eeb63caf6e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.43, or 40 occasions have run.
Stopped: D38 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.24. `skulkr ledger report react.container-layout` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        5 |   5 |        5 |   5 |   0 |          – |      – |        – | $0.53 |    $0.11 |     4.9 |
|   2 | codex  |        5 |   4 |        9 |   9 |   0 |       27.0 |   18.0 |    80.0% | $0.42 |    $0.11 |     3.4 |
|   3 | codex  |        6 |   3 |       12 |   9 |   3 |       21.0 |    9.0 |    45.0% | $0.42 |    $0.11 |     3.6 |
|   4 | codex  |        5 |   2 |       14 |   9 |   4 |       21.6 |    7.6 |    34.7% | $0.46 |    $0.13 |     3.6 |
|   5 | codex  |        5 |   2 |       16 |  11 |   2 |       40.2 |   24.2 |    40.3% | $0.45 |    $0.14 |     3.5 |
|   6 | codex  |        6 |   1 |       17 |  10 |   3 |       30.9 |   13.9 |    28.8% | $0.40 |    $0.16 |     2.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        87 |       45 |      100.4 |   55.4 |    33.1% |       – |
| all sources | Chao2     |        87 |       45 |        6.0 |   55.4 |    33.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                     | where                                                                        | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A stable ref can move to another live element while its layout binding stays on the old one                | src/react/container-layout/binding.ts:49 (useElementBinding)                 |     – |     0 | medium   |
| D2  | Keyboard navigation looks up the wrong layout when two views share a scroller                              | src/react/container-layout/layout.ts:220 (useDropContainerLayout)            |     – |     0 | medium   |
| D3  | A change on one overflow axis can also shift the other scroll axis                                         | src/react/container-layout/overflow.ts:251 (compensatedScroll)               |     2 |     1 | medium   |
| D4  | A held screen-space preview stays mapped to an old pointer-surface position                                | src/react/container-layout/layout.ts:286 (useDropContainerLayout)            |     – |     0 | medium   |
| D5  | A scroller ref attached after child layout effects can leave the container without a layout                | src/react/container-layout/binding.ts:47 (useElementBinding)                 |     – |     0 | medium   |
| D6  | A fresh ref wrapper can keep tearing down a live layout binding                                            | src/react/container-layout/binding.ts:44 (useElementBinding)                 |     – |     0 | medium   |
| D7  | The layout hook misdocuments dispatch-only strategies as inert                                             | src/react/container-layout/layout.ts:64 (ContainerLayout.dispatchAffordance) |     – |     0 | low      |
| D8  | Overflow-origin compensation uses the wrong scroll coordinates in a reversed flex scroller                 | src/react/container-layout/overflow.ts:165 (useOverflowOrigin)               |     – |     0 | medium   |
| D9  | Turning fit on drops float and clear from the container's parent layout                                    | src/react/container-layout/styles.ts:109 (splitFrameStyles)                  |     – |     0 | low      |
| D10 | Removing a container can leave its overflow compensation applied to the scroller                           | src/react/container-layout/overflow.ts:234 (useOverflowOrigin)               |     – |     0 | low      |
| D11 | Overflow compensation overwrites a leading margin declared in a stylesheet                                 | src/react/container-layout/overflow.ts:40 (scrollExtentStyle)                |     – |     0 | low      |
| D12 | Fitted styles break variable-backed margin shorthands when a logical margin is also present                | src/react/container-layout/logical.ts:43 (physicalEdges)                     |     – |     0 | medium   |
| D13 | A scroll ref can stay unbound when its element mounts in a separate, later commit                          | src/react/container-layout/binding.ts:58 (useElementBinding)                 |     – |     0 | medium   |
| D14 | A variable-backed transform origin can disable the entire container view                                   | src/react/container-layout/styles.ts:35 (viewedStyle)                        |     – |     0 | medium   |
| D15 | Checking overflow margins can cancel an unrelated CSS transition                                           | src/react/container-layout/overflow.ts:129 (stylesheetMargins)               |     – |     0 | low      |
| D16 | Valid uppercase transform-origin keywords are not recognized, which disables the composed view transform   | src/react/container-layout/styles.ts:24 (originOffsets)                      |     – |     0 | low      |
| D17 | A theme variable that resolves to none invalidates the composed transform, dropping container pan and zoom | src/react/container-layout/styles.ts:47 (viewedStyle)                        |     – |     0 | medium   |
| D18 | Explicit zero margins declared in a stylesheet are overridden by overflow compensation                     | src/react/container-layout/overflow.ts:131 (stylesheetMargins)               |     – |     0 | medium   |
| D19 | Logical margin shorthands lose their second value when it comes from a CSS variable                        | src/react/container-layout/logical.ts:57 (physicalEdges)                     |     – |     0 | medium   |
| D20 | Fitting a container breaks frame styles that reference local custom properties                             | src/react/container-layout/styles.ts:214 (splitFrameStyles)                  |     – |     0 | medium   |
| D21 | Applying a view changes the pivot of a rotation styled by a class                                          | src/react/container-layout/styles.ts:42 (viewedStyle)                        |     – |     0 | medium   |
| D22 | Fitted containers resolve logical insets after they have left the scope needed to resolve them             | src/react/container-layout/scoped-styles.ts:45 (useScopedStyles)             |     – |     0 | medium   |
| D23 | A CSS comment in a margin shorthand changes fitted edge sizes                                              | src/react/container-layout/logical.ts:56 (physicalEdges)                     |     – |     0 | low      |
| D24 | Applying a view erases a container's stylesheet transform                                                  | src/react/container-layout/styles.ts:53 (viewedStyle)                        |     – |     0 | medium   |
| D25 | Overflow compensation misses manual scrolling on the page                                                  | src/react/container-layout/overflow.ts:362 (useOverflowOrigin)               |     – |     0 | medium   |
| D26 | A fitted frame's variable-backed margin does not update when hover changes the variable                    | src/react/container-layout/scoped-styles.ts:86 (useScopedStyles)             |     – |     0 | low      |
| D27 | A fitted frame's ch-unit margins resolve against the surrounding font instead of the container's own       | src/react/container-layout/scoped-styles.ts:50 (useScopedStyles)             |     – |     0 | low      |
| D28 | Resolving logical edges overwrites earlier declarations with empty values                                  | src/react/container-layout/logical.ts:69 (physicalEdges)                     |     – |     0 | low      |
| D29 | An animated overflow margin moves the origin before compensation kicks in                                  | src/react/container-layout/overflow.ts:143 (useOverflowExtent)               |     – |     0 | medium   |
| D30 | An authored margin equal to the overflow margin scrolls the container                                      | src/react/container-layout/overflow.ts:143 (useOverflowExtent)               |     – |     0 | medium   |
| D31 | Reading an authored class transform cancels a running view transition                                      | src/react/container-layout/scoped-styles.ts:61 (stylesheetTransform)         |     1 |     1 | medium   |
| D32 | A replacement layout host emits measurement notifications during render                                    | src/react/container-layout/layout.ts:186 (useDropContainerLayout)            |     1 |     2 | medium   |
| D33 | Teardown leaves scroll introduced by a leading overflow margin on reversed axes                            | src/react/container-layout/overflow.ts:448 (release)                         |     1 |     1 | medium   |
| D34 | A CSS transform animation overrides the container view                                                     | src/react/container-layout/styles.ts:68 (viewedStyle)                        |     1 |     1 | medium   |
| D35 | Loading the baseline stylesheet after mount loses overflow origin compensation                             | src/react/container-layout/overflow.ts:170 (useOverflowExtent)               |     1 |     1 | medium   |
| D36 | An unresolved logical margin can suppress the generated overflow margin                                    | src/react/container-layout/logical.ts:63 (physicalEdges)                     |     2 |     1 | medium   |
| D37 | A fitted container resurrects a class transform overridden by its inline transform                         | src/react/container-layout/scoped-styles.ts:126 (useScopedStyles)            |     2 |     3 | medium   |
| D38 | A stylesheet transform marked important suppresses pan and zoom                                            | src/react/container-layout/styles.ts:68 (viewedStyle)                        |     2 |     5 | medium   |
| D39 | Inline overflow fallback animates the margin after the scroll has already been adjusted                    | src/react/container-layout/overflow.ts:234 (useOverflowExtent)               |     2 |     4 | medium   |
| D40 | A stationary screen-space drop preview uses stale coordinates when the container scrolls                   | src/react/container-layout/layout.ts:297 (useDropContainerLayout)            |     3 |     3 | medium   |
| D41 | Zone drops an explicit view when fit has no designed viewport                                              | src/react/container-layout/binding.ts:211 (useViewBinding)                   |     3 |     2 | medium   |
| D42 | Fitted font-relative spacing misses intermediate font-size transition values                               | src/react/container-layout/scoped-styles.ts:112 (useScopedStyles)            |     3 |     1 | low      |
| D43 | An authored zoom makes negative overflow unreachable                                                       | src/react/container-layout/overflow.ts:44 (scrollExtentStyle)                |     4 |     1 | medium   |
| D44 | The reported visible rectangle counts the generated overflow margin as scrolled content                    | src/react/container-layout/binding.ts:229 (useScrollOffset)                  |     4 |     1 | medium   |
| D45 | Zoom drops an explicitly inherited transform                                                               | src/react/container-layout/styles.ts:54 (viewedStyle)                        |     5 |     2 | medium   |
| D46 | Without the baseline stylesheet, an explicit zero margin is replaced by overflow spacing                   | src/react/container-layout/overflow.ts:322 (fallbackMargins)                 |     5 |     1 | medium   |
| D47 | Fitted self-alignment uses the frame's direction instead of the container's class direction                | src/react/container-layout/styles.ts:250 (splitFrameStyles)                  |     6 |     1 | low      |
