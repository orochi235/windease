# Handoff

For the next session in this repo. Branch: `main`, nothing in flight. Unpushed work:
`git log --oneline @{u}..HEAD`. Open work is in [`TODO.md`](../TODO.md). `skulkr` is not on PATH
here; run it as `node ~/src/skulkr/bin/skulkr.mjs` (below, `$S`), always with
`--config .skulkr/config.mjs`.

## Duplicates in `react.presets` (2026-12-14)

The carry moved `react.presets-hooks`' 23 `presets.tsx` defects into `react.presets` as D29–D51, after that area's
own first delve filed D1–D28 over the same code. Some of each likely describe the same fault: rule the repeats in the
next ruling round (dismiss one, "duplicate of react.presets Dn").

## Splitting the large source files: done (2026-12-14)

All 14 files Mike listed are folders now (`git log main --oneline --grep '^split '`); each commit body says what went
where. The largest non-test source file is now `src/layout/warp.ts` (776 lines), then `react/stories/board-art.ts`
(725), `layout-types.ts` (687), `store/store.ts` (602: the `Store` class, whose doc comments must stay on its
members) and `react/Container.tsx` (599). Splitting further was not asked.

Fix runs 13, 14, 16, 17, 20, 21, 22, and 26 never landed: their fixer branches (`scour<N>-<area>-b1`/`-b2`,
1–10 commits each) were cut before the splits, so landing one re-applies its hunks into the new modules. Only one
of their worktrees is left, `audit-scour-guide20`, with 163 staged files from a fix that never committed.

## Fleet work left from the same session (onto)

- `onto push --all` once no fleet jobs run and nothing is queued. Nodes are on build `1209.1603`;
  onto `0e0a64f` (one Playwright slice per node at a time) only takes effect on a node after it.
  The queue-side fixes (`a66093e`) already run here.
- Then measure `onto test --spread 0` on windease against unsharded runs (8.8–8.9 min on studio,
  4.4 min on teitou). Its first try spread vitest over 4 nodes; every Playwright slice died
  `EADDRINUSE :61000`, which `0e0a64f` fixes.

## Ruling scour defects (2026-12-13)

Mike's ask, twice: "let's process all of the new skulkr questions that came in".

The number this moves: what awaits a ruling, `node $S scour rule --config .skulkr/config.mjs`.
Delves keep filing while they run, so it is never empty for long; each round rules what is listed
when it starts.

Method: a background general-purpose agent per one to three areas gets "Read
`scripts/scour-guided/ruling-brief.md` and follow it exactly. Your areas: …" and returns a table.
Record each `fix`/`dismiss`/`fixed` line with `node $S scour rule <area> <ids…> <ruling> --why "…"`
(ids as separate arguments; each call commits `.skulkr/scour/rulings.jsonl` on `main`). Bring
`question` lines to Mike with AskUserQuestion, recommendation first, and record his call as `fix`
with a why that starts "Maintainer ruled (<date>):". When a defect repeats an earlier ruling's
fix, say "batch with <area> Dn" in its why.

Four rounds are done; the fourth (2026-12-14) ruled 44 defects in 9 areas and left nothing awaiting a ruling.
Next round: whatever delves have filed since. A `$C`-style unquoted flag variable doesn't split in zsh, so
pass `--config .skulkr/config.mjs` literally.

## Decided in conversation, not in the code

- **Mike's rulings break the public API**, so the next release is probably a major: `createNode`
  refuses `placement` without `parentId` (type and runtime) and `placement.pinned` at creation;
  `LayoutStrategy.dispatchAffordance` returns proposed placements instead of writing;
  `ContainerProps` becomes a union for the `children` form. The rulings' whys say what each needs
  (README/CHANGELOG notes). Additive, from the third round: `ZoneProps` gains `allowsPinning`,
  `autoPrune`, and `autoUnsplit`; `PanelProps` gains `kind`; keyboard moves honor accept policies.
  The rest of his calls change visible behavior without breaking types. Fourth round (2026-12-14), breaking:
  a listener that registers, unregisters, or moves a node while a move or unregister cascade is in flight
  throws; `transact` and `withLocksSuspended` refuse async callbacks (type and runtime); `lock.resize` lets a
  write through that only holds a pane at its rendered size; `LayoutResult.channels` gains declared geometric
  keys that mirror and warp map. Additive: `DropTarget.frame()`, `MoveOptions.placement`, a column-first
  `GridConfig` fill, store methods to change a node's kind and remove its container capability; a drop's
  wrapper inherits the pane's size hints.
- **Delves review with Codex** in every skulkr project (skulkr's default since `5336fe1`);
  matchers and fixers still run on Claude. windease's lanes say `codex` too.
- **windease's scour areas have names** (`.skulkr/scour/names.json`), e.g. `core.store`,
  `layout.grid`, `stories.helpers`, each prefixed with its partition area so tier rules still cover
  it.
- **`scour cut <areas…>` replaces the delve queue** and starts a drain if none runs. To pause, use
  `scour pause` (added in skulkr `b68ec66`), not killing processes; killing drops the running areas
  from the queue.
- windease is registered in `~/.config/skulkr/tenants.json` **read-only**, so the skulkr service
  never starts a round on its own; making it live is Mike's call. The `stories` areas are on the
  **low** tier, kept in skulkr's state directory.

## Candidates for next

- Fix runs: every `fix` ruling queued its area (`node $S scour queue ls --config .skulkr/config.mjs`).
  Nothing has fixed them yet.
- From an earlier survey: retire the stale duel-board entry in `TODO.md`, recheck the typedoc and
  Ladle versions the TS 7 workarounds wait on, or the grid reach repacking cost.
