# react.stories.board-cards: saturation

Repeated blind reviews of the area `react.stories.board-cards` (9 files, 1091 lines) at the frozen commit
`77edb81fc6`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.43, or 40 occasions have run.
Stopped: the next defect would cost about $0.45, over the limit of $0.43 (4× the $0.11 going rate). The next defect should cost about $0.45. `skulkr ledger report react.stories.board-cards` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        4 |   4 |        2 |   2 |   0 |          – |      – |        – | $0.22 |    $0.11 |     1.1 |
|   2 | codex  |        3 |   2 |        4 |   3 |   1 |        4.8 |    0.8 |    36.0% | $0.26 |    $0.12 |     1.1 |
|   3 | codex  |        3 |   2 |        6 |   5 |   1 |        9.3 |    3.3 |    59.5% | $0.23 |    $0.12 |     1.1 |
|   4 | codex  |        2 |   1 |        7 |   5 |   2 |       11.7 |    4.7 |    43.9% | $0.28 |    $0.14 |     1.3 |
|   5 | codex  |        3 |   1 |        8 |   5 |   3 |       11.3 |    3.3 |    35.0% | $0.23 |    $0.15 |     1.1 |
|   6 | codex  |        3 |   0 |        8 |   4 |   2 |       11.3 |    3.3 |    23.8% | $0.23 |    $0.18 |     1.2 |
|   7 | codex  |        3 |   0 |        8 |   4 |   1 |       10.6 |    2.6 |    21.7% | $0.22 |    $0.21 |     1.1 |
|   8 | codex  |        2 |   1 |        9 |   5 |   1 |       13.4 |    4.4 |    24.9% | $0.26 |    $0.21 |     1.1 |
|   9 | codex  |        1 |   1 |       10 |   6 |   1 |       16.7 |    6.7 |    28.8% | $0.27 |    $0.22 |     1.4 |
|  10 | codex  |        5 |   2 |       12 |   7 |   2 |       23.0 |   11.0 |    28.6% | $0.29 |    $0.21 |     2.0 |
|  11 | codex  |        5 |   3 |       15 |   9 |   3 |       27.3 |   12.3 |    31.3% | $0.33 |    $0.19 |     2.3 |
|  12 | codex  |        3 |   3 |       18 |  12 |   3 |       40.0 |   22.0 |    38.3% | $0.34 |    $0.18 |     1.6 |
|  13 | codex  |        1 |   1 |       19 |  13 |   3 |       45.0 |   26.0 |    40.4% | $0.28 |    $0.18 |     1.4 |
|  14 | codex  |        3 |   2 |       21 |  14 |   4 |       43.8 |   22.8 |    39.4% | $0.31 |    $0.18 |     2.1 |
|  15 | codex  |        2 |   1 |       22 |  15 |   3 |       57.0 |   35.0 |    40.5% | $0.24 |    $0.18 |     1.2 |
|  16 | codex  |        2 |   2 |       24 |  17 |   3 |       69.2 |   45.2 |    42.6% | $0.29 |    $0.18 |     1.9 |
|  17 | codex  |        1 |   0 |       24 |  16 |   4 |       54.1 |   30.1 |    37.8% | $0.25 |    $0.19 |     1.0 |
|  18 | codex  |        3 |   3 |       27 |  19 |   4 |       69.6 |   42.6 |    42.1% | $0.28 |    $0.18 |     1.1 |
|  19 | codex  |        5 |   1 |       28 |  18 |   6 |       53.6 |   25.6 |    36.9% | $0.30 |    $0.18 |     1.2 |
|  20 | codex  |        4 |   3 |       31 |  21 |   5 |       72.9 |   41.9 |    40.2% | $0.26 |    $0.17 |     1.1 |
|  21 | codex  |        3 |   1 |       32 |  21 |   5 |       74.0 |   42.0 |    38.0% | $0.24 |    $0.18 |     1.0 |
|  22 | codex  |        2 |   1 |       33 |  22 |   4 |       90.8 |   57.8 |    38.6% | $0.31 |    $0.18 |     1.7 |
|  23 | codex  |        4 |   3 |       36 |  25 |   4 |      110.7 |   74.7 |    41.1% | $0.34 |    $0.17 |     2.1 |
|  24 | codex  |        2 |   0 |       36 |  24 |   5 |       91.2 |   55.2 |    38.0% | $0.25 |    $0.18 |     1.1 |
|  25 | codex  |        4 |   4 |       40 |  28 |   5 |      115.3 |   75.3 |    41.8% | $0.31 |    $0.17 |     1.6 |
|  26 | codex  |        4 |   3 |       43 |  30 |   6 |      115.1 |   72.1 |    42.2% | $0.31 |    $0.17 |     1.6 |
|  27 | codex  |        4 |   1 |       44 |  29 |   7 |      101.8 |   57.8 |    38.5% | $0.26 |    $0.17 |     1.2 |
|  28 | codex  |        4 |   0 |       44 |  26 |  10 |       76.6 |   32.6 |    32.4% | $0.29 |    $0.17 |     1.3 |
|  29 | codex  |        3 |   1 |       45 |  27 |   8 |       89.0 |   44.0 |    32.2% | $0.29 |    $0.18 |     1.5 |
|  30 | codex  |        2 |   2 |       46 |  28 |   8 |       93.4 |   47.4 |    33.1% | $0.24 |    $0.18 |     1.0 |
|  31 | codex  |        1 |   1 |       47 |  29 |   8 |       97.9 |   50.9 |    33.9% | $0.25 |    $0.18 |     1.0 |
|  32 | codex  |        3 |   1 |       48 |  29 |   9 |       93.3 |   45.3 |    33.1% | $0.24 |    $0.18 |     1.1 |
|  33 | codex  |        1 |   0 |       48 |  29 |   9 |       93.3 |   45.3 |    33.1% | $0.24 |    $0.19 |     2.4 |
|  34 | codex  |        1 |   0 |       48 |  29 |   9 |       93.3 |   45.3 |    33.1% | $0.27 |    $0.19 |     1.5 |
|  35 | codex  |        1 |   0 |       48 |  29 |   8 |       99.1 |   51.1 |    32.8% | $0.25 |    $0.20 |     0.9 |
|  36 | codex  |        2 |   0 |       48 |  29 |   8 |       99.1 |   51.1 |    32.4% | $0.27 |    $0.20 |     1.8 |
|  37 | codex  |        2 |   1 |       49 |  30 |   8 |      103.7 |   54.7 |    33.2% | $0.26 |    $0.20 |     1.1 |
|  38 | codex  |        1 |   0 |       49 |  29 |   9 |       94.5 |   45.5 |    31.7% | $0.29 |    $0.21 |     1.7 |
|  39 | codex  |        0 |   0 |       49 |  29 |   9 |       94.5 |   45.5 |    31.7% | $0.16 |    $0.21 |     1.1 |
|  40 | codex  |        1 |   1 |       50 |  30 |   9 |       98.8 |   48.8 |    32.5% | $0.33 |    $0.22 |     1.7 |
|  41 | codex  |        2 |   2 |       52 |  32 |   9 |      107.5 |   55.5 |    33.9% | $0.31 |    $0.21 |     1.8 |
|  42 | codex  |        1 |   0 |       52 |  31 |  10 |       98.9 |   46.9 |    32.5% | $0.31 |    $0.22 |     1.5 |
|  43 | codex  |        2 |   1 |       53 |  32 |   9 |      108.6 |   55.6 |    32.9% | $0.34 |    $0.22 |     1.9 |
|  44 | codex  |        3 |   2 |       55 |  34 |   9 |      117.8 |   62.8 |    33.9% | $0.33 |    $0.22 |     2.0 |
|  45 | codex  |        2 |   2 |       57 |  36 |   9 |      127.4 |   70.4 |    35.2% | $0.28 |    $0.22 |     1.4 |
|  46 | codex  |        1 |   0 |       57 |  35 |  10 |      116.9 |   59.9 |    33.9% | $0.26 |    $0.22 |     1.4 |
|  47 | codex  |        1 |   0 |       57 |  34 |  11 |      108.4 |   51.4 |    32.6% | $0.25 |    $0.23 |     1.7 |
|  48 | codex  |        2 |   0 |       57 |  32 |  13 |       95.6 |   38.6 |    30.0% | $0.29 |    $0.23 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         9 |        8 |        9.0 |    1.0 |    15.0% |       – |
| all sources | Chao2     |        51 |       60 |       48.0 |   38.1 |    29.2% |       – |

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
| D55 | A second theme in the same expansion can overwrite a slot's dealt kind                                                   | src/react/stories/board-cards/pool.ts:171 (cardPool)                                            |    30 |     6 | medium   |
| D56 | A Dad Jokes spell can print a rule about its ongoing controller, which only a permanent has                              | src/react/stories/board-cards/themes/people.ts:89 (DAD_JOKES)                                   |    30 |     4 | low      |
| D57 | The Combo Number Two expansion symbol draws its blue half over the red half                                              | src/react/stories/board-cards/expansions.ts:77 (EXPANSIONS)                                     |    31 |     1 | low      |
| D58 | The turn-rule filter excludes enchantments even though their card faces rotate                                           | src/react/stories/board-cards/card.ts:38 (rulesFor)                                             |    32 |     1 | low      |
| D59 | The Joint Filing pile-splitting spell gives the opponent a choice of piles but never states what happens as a result     | src/react/stories/board-cards/themes/people.ts:127 (DIVORCE)                                    |    37 |     2 | low      |
| D60 | The farm damage rule includes targets that have no toughness                                                             | src/react/stories/board-cards/words.ts:216 (FARM_LINES)                                         |    40 |     1 | low      |
| D61 | The Joint Filing end-of-turn rule asks players to return half of a single card                                           | src/react/stories/board-cards/themes/people.ts:130 (DIVORCE)                                    |    41 |     4 | low      |
| D62 | The Dad Jokes hunger condition leaves the card in its default state                                                      | src/react/stories/board-cards/themes/people.ts:90 (DAD_JOKES)                                   |    41 |     1 | low      |
| D63 | Themed flavor text can replace the entire effect of a one-shot spell, leaving the card with no effect                    | src/react/stories/board-cards/pool.ts:145 (cardPool)                                            |    43 |     2 | low      |
| D64 | Flame Broiled prints a controller-only turn rule that the board lets either side ignore                                  | src/react/stories/board-cards/themes/things.ts:136 (COOKOUT)                                    |    44 |     2 | low      |
| D65 | Second Harvest prints a no-look restriction on a card that remains open to repeat inspection                             | src/react/stories/board-cards/themes/people.ts:40 (DATING)                                      |    44 |     1 | low      |
| D66 | Printed one-shot spell instructions never resolve                                                                        | src/react/stories/board-cards/words.ts:227 (SPELL_LINES)                                        |    45 |     2 | medium   |
| D67 | Joint Filing can print a one-shot spell as an ongoing effect                                                             | src/react/stories/board-cards/pool.ts:144 (cardPool)                                            |    45 |     2 | low      |
