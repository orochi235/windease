# Handoff

For the next session in this repo. Branch: `main`, nothing in flight. Unpushed work:
`git log --oneline @{u}..HEAD`. Open work is in [`TODO.md`](../TODO.md).

## Last session (2026-11-30)

- **skulkr set up** (`.skulkr/config.mjs`, committed). Reviews and fixes run on this Mac under
  `~/.claude-msb`; only the gate (`onto test`) goes to the fleet. No round has run yet.
- **`Gesture` / `useGesture` exported**, with `onArm` on `AffordanceRenderArgs` and the
  **Custom seam** story. CHANGELOG has it under `## Unreleased`. The full fleet suite passed on
  the commit.

## Decided in conversation, not in the code

- windease is registered in `~/.config/skulkr/tenants.json` **read-only**, so the skulkr service
  never starts a round on its own. Making it live is Mike's call: `skulkr tenants rm windease`,
  then `skulkr tenants add ~/src/windease/.skulkr/config.mjs` without `--read-only` (the service
  then starts at its 23:00 default, up to 4 areas, $40 cap).
- The `stories` areas are on the **low** tier (`skulkr tier stories low`), kept in skulkr's state
  directory, not the repo.
- `skulkr` is not on PATH here; run it as `node ~/src/skulkr/bin/skulkr.mjs`.

## Candidates for next

From the session-start survey: retire the stale duel-board entry in `TODO.md` (CI confirmed its
fix on 2026-11-12), recheck the typedoc and Ladle versions the TS 7 workarounds wait on, or the
grid reach repacking cost.
