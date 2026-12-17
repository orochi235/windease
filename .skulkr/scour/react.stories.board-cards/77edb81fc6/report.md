# react.stories.board-cards: saturation

Repeated blind reviews of the area `react.stories.board-cards` (9 files, 1091 lines) at the frozen commit
`77edb81fc6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D46 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.22. `skulkr scour report react.stories.board-cards` rewrites this file from the ledger.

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
|   9 | codex  |        1 |   1 |       12 |   7 |   1 |       21.3 |    9.3 |    28.2% | $0.27 |    $0.18 |     1.4 |
|  10 | codex  |        5 |   2 |       14 |   7 |   3 |       21.4 |    7.4 |    22.0% | $0.29 |    $0.18 |     2.0 |
|  11 | codex  |        5 |   3 |       17 |   9 |   4 |       26.2 |    9.2 |    24.3% | $0.33 |    $0.17 |     2.3 |
|  12 | codex  |        3 |   3 |       20 |  12 |   4 |       36.5 |   16.5 |    30.6% | $0.34 |    $0.16 |     1.6 |
|  13 | codex  |        1 |   1 |       21 |  13 |   4 |       40.5 |   19.5 |    32.5% | $0.28 |    $0.16 |     1.4 |
|  14 | codex  |        3 |   2 |       23 |  14 |   5 |       41.2 |   18.2 |    32.4% | $0.31 |    $0.16 |     2.1 |
|  15 | codex  |        2 |   1 |       24 |  15 |   4 |       50.3 |   26.3 |    33.6% | $0.24 |    $0.17 |     1.2 |
|  16 | codex  |        2 |   2 |       26 |  17 |   4 |       59.9 |   33.9 |    35.8% | $0.29 |    $0.16 |     1.9 |
|  17 | codex  |        1 |   0 |       26 |  16 |   5 |       50.1 |   24.1 |    32.1% | $0.25 |    $0.17 |     1.0 |
|  18 | codex  |        3 |   3 |       29 |  19 |   5 |       63.1 |   34.1 |    36.1% | $0.28 |    $0.17 |     1.1 |
|  19 | codex  |        5 |   1 |       30 |  18 |   6 |       55.6 |   25.6 |    31.0% | $0.30 |    $0.17 |     1.2 |
|  20 | codex  |        4 |   3 |       33 |  21 |   5 |       74.9 |   41.9 |    34.1% | $0.26 |    $0.16 |     1.1 |
|  21 | codex  |        3 |   1 |       34 |  21 |   5 |       76.0 |   42.0 |    32.6% | $0.24 |    $0.17 |     1.0 |
|  22 | codex  |        2 |   1 |       35 |  22 |   4 |       92.8 |   57.8 |    33.3% | $0.31 |    $0.17 |     1.7 |
|  23 | codex  |        4 |   3 |       38 |  25 |   4 |      112.7 |   74.7 |    35.7% | $0.34 |    $0.16 |     2.1 |
|  24 | codex  |        2 |   0 |       38 |  24 |   5 |       93.2 |   55.2 |    33.2% | $0.25 |    $0.17 |     1.1 |
|  25 | codex  |        4 |   4 |       42 |  28 |   5 |      117.3 |   75.3 |    36.8% | $0.31 |    $0.16 |     1.6 |
|  26 | codex  |        4 |   3 |       45 |  30 |   6 |      117.1 |   72.1 |    37.4% | $0.31 |    $0.16 |     1.6 |
|  27 | codex  |        4 |   1 |       46 |  29 |   7 |      103.8 |   57.8 |    34.3% | $0.26 |    $0.16 |     1.2 |
|  28 | codex  |        4 |   0 |       46 |  26 |  10 |       78.6 |   32.6 |    29.1% | $0.29 |    $0.17 |     1.3 |
|  29 | codex  |        3 |   1 |       47 |  27 |   8 |       91.0 |   44.0 |    29.1% | $0.29 |    $0.17 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |        9 |       10.2 |    1.2 |    10.0% |       – |
| all sources | Chao2     |        32 |       50 |       29.0 |   42.2 |    28.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                   | where                                                                                           | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Ordinary nonland cards leak into sets reserved for themes                                                                | src/react/stories/board-cards.ts:897 (OPEN_EXPANSIONS)                                          |     – |     0 | low      |
| D2  | Themed auras lack the type and rules cues needed to play them                                                            | src/react/stories/board-cards.ts:998 (cardPool)                                                 |     – |     0 | medium   |
| D3  | Rounding small pools independently can erase later themed runs                                                           | src/react/stories/board-cards.ts:931 (themePlan)                                                |     – |     0 | low      |
| D4  | Themed cards conceal the kind that determines where they can be dropped                                                  | src/react/stories/board-cards.ts:998 (cardPool)                                                 |     – |     0 | medium   |
| D5  | Rounding each run independently silently cuts the last run in smaller pools                                              | src/react/stories/board-cards.ts:931 (themePlan)                                                |     – |     0 | low      |
| D6  | Nonland cards with no theme get expansion marks that are meant only for themed cards                                     | src/react/stories/board-cards.ts:1001 (cardPool)                                                |     – |     0 | low      |
| D7  | Two card name generators form incorrect English plurals                                                                  | src/react/stories/board-cards.ts:449 (nameOf), src/react/stories/board-cards.ts:505 (spellName) |     – |     0 | low      |
| D8  | The This Way Out expansion symbol draws the runner's head outside the green sign                                         | src/react/stories/board-cards/expansions.ts:54 (EXPANSIONS)                                     |     1 |     4 | low      |
| D9  | Lands can print combat abilities even though they can never enter a combat band                                          | src/react/stories/board-cards/generators.ts:152 (textFor)                                       |     1 |     1 | low      |
| D10 | PoolCard lets the deal and the card face disagree about whether a card is a land                                         | src/react/stories/board-cards/card.ts:49 (PoolCard)                                             |     1 |     3 | low      |
| D11 | The Expansion type accepts symbol fields that the renderer silently ignores                                              | src/react/stories/board-cards/expansions.ts:12 (Expansion)                                      |     1 |     6 | low      |
| D12 | Core (unthemed) auras leave out the play instruction that themed auras print                                             | src/react/stories/board-cards/generators.ts:154 (textFor)                                       |     2 |     3 | low      |
| D13 | A land can print mana yields that conflict with each other                                                               | src/react/stories/board-cards/words.ts:217 (FARM_LINES)                                         |     2 |     5 | low      |
| D14 | A generated Core unit can be printed with the artifact type                                                              | src/react/stories/board-cards/words.ts:157 (TYPES)                                              |     3 |     2 | low      |
| D15 | Land text advertises a second mana that turning the card never grants                                                    | src/react/stories/board-cards/generators.ts:152 (textFor)                                       |     3 |     1 | low      |
| D16 | Reliquary cards lose their motif when the card name uses the plural form                                                 | src/react/stories/board-cards/generators.ts:42 (fantasyPlural)                                  |     4 |     1 | low      |
| D17 | The Combo Number Two expansion globe symbol leaves an open seam between its red and white bands                          | src/react/stories/board-cards/expansions.ts:69 (EXPANSIONS)                                     |     5 |     1 | low      |
| D18 | Long themed type lines overflow the card's single-line type row                                                          | src/react/stories/board-cards/pool.ts:98 (cardPool)                                             |     8 |     1 | low      |
| D19 | Sorting the exported mana list changes the seeded card pool, so the deal depends on the order of an exported array       | src/react/stories/board-cards/pool.ts:94 (cardPool)                                             |     9 |     2 | low      |
| D20 | A card with the same name in a theme can be printed with incompatible identities                                         | src/react/stories/board-cards/pool.ts:95 (cardPool)                                             |    10 |     1 | low      |
| D21 | A Core Aura's type line names a different playable kind                                                                  | src/react/stories/board-cards/generators.ts:147 (typeLineFor)                                   |    10 |     2 | low      |
| D22 | Nonland kind rolls hand spells the whole probability of the twelve-miss fallback, skewing the mix of nonland kinds       | src/react/stories/board-cards/generators.ts:92 (kindOfNonLand)                                  |    11 |     1 | low      |
| D23 | Themed cards print cost adjustments that the board never applies                                                         | src/react/stories/board-cards/themes/people.ts:130 (DIVORCE)                                    |    11 |     1 | low      |
| D24 | A Core aura line grants mana production to a unit that cannot produce mana                                               | src/react/stories/board-cards/words.ts:270 (AURA_LINES)                                         |    11 |     1 | low      |
| D25 | Land copies in the same set are dealt with different mana yields                                                         | src/react/stories/board-cards/pool.ts:109 (cardPool)                                            |    12 |     5 | medium   |
| D26 | Core one-shot spells can print instructions that only make sense on a unit                                               | src/react/stories/board-cards/generators.ts:161 (textFor)                                       |    12 |     1 | low      |
| D27 | Themed one-shot spells can print ongoing effects that only a permanent can have                                          | src/react/stories/board-cards/pool.ts:101 (cardPool)                                            |    12 |     1 | low      |
| D28 | Long themed type lines lose their subtype even in the enlarged card view                                                 | src/react/stories/board-cards/pool.ts:100 (cardPool)                                            |    13 |     1 | low      |
| D29 | Themed cards that are not units can print combat rules that apply to themselves, which they can never use                | src/react/stories/board-cards/pool.ts:101 (cardPool)                                            |    14 |     1 | low      |
| D30 | Themed aura instructions leave out that the drop target must be a unit its owner controls                                | src/react/stories/board-cards/pool.ts:101 (cardPool)                                            |    14 |     1 | low      |
| D31 | The blue path in the Combo Number Two expansion symbol is drawn over the red half and covers it                          | src/react/stories/board-cards/expansions.ts:74 (EXPANSIONS)                                     |    15 |     1 | low      |
| D32 | Two Core nonland cards with the same name in the same set can be dealt as different playable cards                       | src/react/stories/board-cards/pool.ts:109 (cardPool)                                            |    16 |     2 | medium   |
| D33 | A farm rules line offers a payment the board has no way to accept                                                        | src/react/stories/board-cards/words.ts:216 (FARM_LINES)                                         |    16 |     1 | low      |
| D34 | Dad Jokes one-shot spells can print a delayed self-return that only a permanent could carry out                          | src/react/stories/board-cards/themes/people.ts:94 (DAD_JOKES)                                   |    18 |     3 | low      |
| D35 | Marginalia one-shot spells can print a recurring self-trigger that only a permanent could have                           | src/react/stories/board-cards/themes/things.ts:78 (MARGINALIA)                                  |    18 |     3 | low      |
| D36 | Divorce one-shot spells can print a lasting restriction on viewing an exiled card that only a permanent could maintain   | src/react/stories/board-cards/themes/people.ts:133 (DIVORCE)                                    |    18 |     1 | low      |
| D37 | Adding a normal-sized theme can silently overfill the slot plan                                                          | src/react/stories/board-cards/pool.ts:52 (themePlan)                                            |    19 |     1 | low      |
| D38 | Copies of the same printing can be dealt with different artwork colors                                                   | src/react/stories/board-cards/pool.ts:112 (cardPool)                                            |    20 |     1 | low      |
| D39 | Dad Jokes one-shot spells can print an ongoing restriction on a controller that only a permanent could maintain          | src/react/stories/board-cards/themes/people.ts:93 (DAD_JOKES)                                   |    20 |     2 | low      |
| D40 | Repeated themed names override the card kinds selected for those slots                                                   | src/react/stories/board-cards/pool.ts:109 (cardPool)                                            |    20 |     5 | medium   |
| D41 | An attached aura can print a tap ability the board gives it no way to use                                                | src/react/stories/board-cards/themes/things.ts:201 (UNDER_THE_SINK)                             |    21 |     1 | low      |
| D42 | Dating one-shot spells can print a permanent-style activated ability that only a permanent could use                     | src/react/stories/board-cards/themes/people.ts:48 (DATING)                                      |    22 |     1 | low      |
| D43 | Under the Sink one-shot spells can print rules that require the card to stay on the table, which only a permanent can do | src/react/stories/board-cards/themes/things.ts:197 (UNDER_THE_SINK)                             |    23 |     1 | low      |
| D44 | Damp's toughness penalty applies to cards that have no toughness                                                         | src/react/stories/board-cards/themes/things.ts:107 (DAMP)                                       |    23 |     1 | low      |
| D45 | Themed permanents can print one-shot effects with no trigger or activation to say when they happen                       | src/react/stories/board-cards/themes/things.ts:199 (UNDER_THE_SINK)                             |    23 |     1 | low      |
| D46 | Reusing an earlier printing of a name replaces the card kind already dealt for that slot                                 | src/react/stories/board-cards/pool.ts:120 (cardPool)                                            |    25 |     5 | medium   |
| D47 | Dad Jokes auras, which stay attached, can print an instruction to untap themselves, which the board cannot carry out     | src/react/stories/board-cards/themes/people.ts:98 (DAD_JOKES)                                   |    25 |     3 | low      |
| D48 | Marginalia one-shot spells can print text about an ongoing controller, which only a permanent has                        | src/react/stories/board-cards/themes/things.ts:81 (MARGINALIA)                                  |    25 |     2 | low      |
| D49 | After a theme is added, the pool's slot plan and the open-expansion set selection no longer agree                        | src/react/stories/board-cards/pool.ts:21 (OPEN_EXPANSIONS)                                      |    25 |     1 | low      |
| D50 | Departures one-shot spells can print instructions that only work while the card is in play                               | src/react/stories/board-cards/themes/things.ts:166 (DEPARTURES)                                 |    26 |     2 | low      |
| D51 | Cookout auras stay attached but can print instructions to turn or untap themselves, which the board cannot carry out     | src/react/stories/board-cards/themes/things.ts:136 (COOKOUT)                                    |    26 |     3 | low      |
| D52 | Hole mana is described as a payment requirement that the story never checks                                              | src/react/stories/board-cards/card.ts:62 (MANA.hole)                                            |    26 |     1 | low      |
| D53 | When no compatible themed name is left, the slot is silently dealt as a different card kind                              | src/react/stories/board-cards/pool.ts:105 (cardPool)                                            |    27 |     2 | medium   |
| D54 | Under the Sink one-shot spells can print a lasting prohibition on combining cards, which only a permanent could maintain | src/react/stories/board-cards/themes/things.ts:196 (UNDER_THE_SINK)                             |    29 |     1 | low      |
