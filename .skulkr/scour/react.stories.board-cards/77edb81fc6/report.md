# react.stories.board-cards: saturation

Repeated blind reviews of the area `react.stories.board-cards` (9 files, 1091 lines) at the frozen commit
`77edb81fc6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.31, or 40 occasions have run.
Stopped: D13 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.23. `skulkr scour report react.stories.board-cards` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        4 |   4 |        4 |   4 |   0 |          – |      – |        – | $0.22 |    $0.05 |     1.1 |
|   2 | codex  |        3 |   2 |        6 |   5 |   1 |        8.5 |    2.5 |    51.0% | $0.26 |    $0.08 |     1.1 |
|   3 | codex  |        3 |   2 |        8 |   6 |   2 |       14.0 |    6.0 |    45.0% | $0.23 |    $0.09 |     1.1 |
|   4 | codex  |        2 |   1 |        9 |   6 |   3 |       13.5 |    4.5 |    37.5% | $0.28 |    $0.11 |     1.3 |
|   5 | codex  |        3 |   1 |       10 |   6 |   3 |       14.8 |    4.8 |    32.0% | $0.23 |    $0.12 |     1.1 |
|   6 | codex  |        3 |   0 |       10 |   5 |   2 |       15.2 |    5.2 |    23.9% | $0.23 |    $0.14 |     1.2 |
|   7 | codex  |        3 |   0 |       10 |   5 |   1 |       14.3 |    4.3 |    22.3% | $0.22 |    $0.17 |     1.1 |
|   8 | codex  |        2 |   1 |       11 |   6 |   1 |       17.6 |    6.6 |    24.9% | $0.26 |    $0.18 |     1.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        11 |       14 |       25.1 |   11.1 |    22.8% |       – |
| all sources | Chao2     |        11 |       14 |        8.0 |   11.1 |    22.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                          | where                                                                                           | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Ordinary nonland cards leak into sets reserved for themes                                       | src/react/stories/board-cards.ts:897 (OPEN_EXPANSIONS)                                          |     – |     0 | low      |
| D2  | Themed auras lack the type and rules cues needed to play them                                   | src/react/stories/board-cards.ts:998 (cardPool)                                                 |     – |     0 | medium   |
| D3  | Rounding small pools independently can erase later themed runs                                  | src/react/stories/board-cards.ts:931 (themePlan)                                                |     – |     0 | low      |
| D4  | Themed cards conceal the kind that determines where they can be dropped                         | src/react/stories/board-cards.ts:998 (cardPool)                                                 |     – |     0 | medium   |
| D5  | Rounding each run independently silently cuts the last run in smaller pools                     | src/react/stories/board-cards.ts:931 (themePlan)                                                |     – |     0 | low      |
| D6  | Nonland cards with no theme get expansion marks that are meant only for themed cards            | src/react/stories/board-cards.ts:1001 (cardPool)                                                |     – |     0 | low      |
| D7  | Two card name generators form incorrect English plurals                                         | src/react/stories/board-cards.ts:449 (nameOf), src/react/stories/board-cards.ts:505 (spellName) |     – |     0 | low      |
| D8  | The This Way Out expansion symbol draws the runner's head outside the green sign                | src/react/stories/board-cards/expansions.ts:54 (EXPANSIONS)                                     |     1 |     4 | low      |
| D9  | Lands can print combat abilities even though they can never enter a combat band                 | src/react/stories/board-cards/generators.ts:152 (textFor)                                       |     1 |     1 | low      |
| D10 | PoolCard lets the deal and the card face disagree about whether a card is a land                | src/react/stories/board-cards/card.ts:49 (PoolCard)                                             |     1 |     1 | low      |
| D11 | The Expansion type accepts symbol fields that the renderer silently ignores                     | src/react/stories/board-cards/expansions.ts:12 (Expansion)                                      |     1 |     3 | low      |
| D12 | Core (unthemed) auras leave out the play instruction that themed auras print                    | src/react/stories/board-cards/generators.ts:154 (textFor)                                       |     2 |     3 | low      |
| D13 | A land can print mana yields that conflict with each other                                      | src/react/stories/board-cards/words.ts:217 (FARM_LINES)                                         |     2 |     5 | low      |
| D14 | A generated Core unit can be printed with the artifact type                                     | src/react/stories/board-cards/words.ts:157 (TYPES)                                              |     3 |     2 | low      |
| D15 | Land text advertises a second mana that turning the card never grants                           | src/react/stories/board-cards/generators.ts:152 (textFor)                                       |     3 |     1 | low      |
| D16 | Reliquary cards lose their motif when the card name uses the plural form                        | src/react/stories/board-cards/generators.ts:42 (fantasyPlural)                                  |     4 |     1 | low      |
| D17 | The Combo Number Two expansion globe symbol leaves an open seam between its red and white bands | src/react/stories/board-cards/expansions.ts:69 (EXPANSIONS)                                     |     5 |     1 | low      |
| D18 | Long themed type lines overflow the card's single-line type row                                 | src/react/stories/board-cards/pool.ts:98 (cardPool)                                             |     8 |     1 | low      |
