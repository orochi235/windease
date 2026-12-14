# Handoff

For the next session in this repo. Branch: `main`, nothing in flight. Unpushed work:
`git log --oneline @{u}..HEAD`. Open work is in [`TODO.md`](../TODO.md). `skulkr` is not on PATH
here; run it as `node ~/src/skulkr/bin/skulkr.mjs` (below, `$S`), always with
`--config .skulkr/config.mjs`.

## First: finish the skulkr carry fix (2026-12-14)

Built and committed on skulkr branch `carry-successors` (`e56d0b7`, worktree `~/src/skulkr/.worktrees/carry-successors`):
`scour carry` now follows a deleted file to the files that took its code (`src/scourSuccessors.mjs`). Two steps left:

- **Merge it into skulkr `main`.** Not done: another session has uncommitted edits in skulkr's `main` tree, including
  `docs/scour.md`, which the branch also changes, so a fast-forward would refuse. Merge once that tree is committed.
- **Run the carry on windease** once the `react.presets` delve finishes (it was running at 00:05, holding the ledger):
  `node ~/src/skulkr/.worktrees/carry-successors/bin/skulkr.mjs scour carry react.presets-hooks --config .skulkr/config.mjs`
  (or the main checkout after the merge). The dry plan moves all 23 `presets.tsx` defects (D7–D25, D27–D30) to
  `react.presets`, each on the file now holding its code. Since that delve may re-find some of them, rule any
  duplicates in the next ruling round.

## Splitting the large source files (2026-12-14)

Mike's ask, 2026-12-14 ~00:00: "ok, each of those needs to be split. let's take them in order."
"Those" is this list, in this order (non-test, non-story source past ~700 lines):

`src/store.ts`, `src/layout/strip.ts`, `src/layout/grid.ts`, `src/nuts/grid-scenarios.ts`,
`src/dnd/DragEngine.ts`, `src/nuts/tree-scenarios.ts`, `src/container-host.ts`,
`src/react/stories/board-cards.ts`, `src/nuts/strip-scenarios.ts`,
`src/nuts/overlap-scenarios.ts`, `src/nuts/pack-scenarios.ts`, `src/snapshot.ts`,
`src/layout/desktop.ts`, `src/throttle.ts`.

The number this moves: the largest of them, recomputed with
`git ls-files 'src/*.ts' 'src/*.tsx' | grep -vE '\.(test|spec)\.tsx?$|\.stories\.tsx$' | xargs wc -l | sort -rn | head`.
One file per commit, in order; each split leaves no file in its folder past a few hundred lines.

The pattern is `4bf2f1c`, which split `src/react/presets.tsx` (Mike asked to "spread it out
further. we can do another layer of subdirs if it helps"):

- The file becomes a folder of the same name, subfolders where a part has several pieces
  (`presets/panel/`, `presets/zone/`, `presets/shell/`), and an `index.ts` re-exporting exactly
  what the old file exported. Public surface unchanged, so no CHANGELOG entry.
- Importers name `<folder>/index.js` (the resolution here needs it); rewrite them with sed.
- Move code mechanically: a script cutting top-level declarations by line, giving each new file
  the whole old import block, then `npx biome lint --write --unsafe --only=correctness/noUnusedImports`
  and `npx biome check --write` on the folder. The presets script is the model (gone with its
  scratchpad; it cut chunks at `^(export )?(function|const|interface|type|class) NAME`, kept the
  comment lines above each, added `export` to anything another file used).
- Replace the old path in `.skulkr/partition.json` with the new files.
- A hook refuses `npm run typecheck` on this machine. Verify on the fleet:
  `onto do --kind typecheck --task <name> --about "<why>" --expect 3m -- bash -c 'npm run typecheck && npx biome check . && npx vitest run <dirs>'`.

Trap: skulkr batches in `.worktrees/` edit these files. Before splitting one, check
`git -C .worktrees/<w> diff main...HEAD --stat -- <file>` for each; a batch touching it will have to
re-apply its hunk in the new file when it merges. `batch/2026-12-14-scour2` edits `rovingId` in what
is now `presets/shell/PresetShell.tsx`.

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

Three rounds are done: nothing awaited a ruling after the third (the `stories.*` areas).
Next round: whatever delves have filed since.

## Decided in conversation, not in the code

- **Mike's rulings break the public API**, so the next release is probably a major: `createNode`
  refuses `placement` without `parentId` (type and runtime) and `placement.pinned` at creation;
  `LayoutStrategy.dispatchAffordance` returns proposed placements instead of writing;
  `ContainerProps` becomes a union for the `children` form. The rulings' whys say what each needs
  (README/CHANGELOG notes). Additive, from the third round: `ZoneProps` gains `allowsPinning`,
  `autoPrune`, and `autoUnsplit`; `PanelProps` gains `kind`; keyboard moves honor accept policies.
  The rest of his calls change visible behavior without breaking types.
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
