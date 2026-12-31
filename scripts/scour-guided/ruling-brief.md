# Ruling proposals for skulkr scour defects (windease)

You propose rulings; you change nothing. No edits, no commits, no `skulkr defect rule` calls, no tests run.

Repo: `/Users/mike/src/windease` (read code at HEAD of `main`; other sessions commit there, so never write).
`S=~/src/skulkr/bin/skulkr.mjs`. For each area assigned to you, `node $S question ls <area> --config .scour/config.mjs`
(run from the repo root) lists each defect awaiting a ruling with claim and where. The full defect text (scenario,
cause) is in `~/.local/state/skulkr/windease/scour/<area>/` (`ledger.json`, `report.md`): grep it for the id.

Read `CLAUDE.md` and the parts of `docs/concepts.md` a defect touches before deciding. Two rules from them decide many
defects:
- **The core is DOM-independent, with sanctioned DOM conveniences beside it.** `ContainerHost.observe(el)`,
  `childRectsForContainer()`, `DragController`, `observePixelRatio` and the `*-dom.ts` adapters are the named shape:
  a pure function first, a thin DOM wrapper beside it. A defect that only says "a core module touches the DOM" where
  the touch is one of those wrappers is a `dismiss`; one where the pure function itself reads the DOM is real.
- **An operation commits whole or not at all.** `store.transact` rolls back when its callback throws, so a throw partway
  through is a defect only where a write goes around `src/store/write.ts`, or a listener hears of it before the commit.

Before deciding, check whether it is already handled:
- `.scour/ledgers/rulings.jsonl`, if it exists (grep the area and id): an earlier ruling may exist.
- `git log --oneline -S'<identifier>'` or `git log --grep`: it may already be fixed (propose `fixed` with the sha).

Read the cited code before deciding. Then propose exactly one of:
- `fix`: a real defect a fixer can fix without changing public behavior. Give the direction in one or two sentences.
- `dismiss`: not a defect; say why, citing code or the rule above.
- `fixed`: already fixed; give the commit.
- `question`: real, but fixing it changes the published package's behavior or API (anything exported from
  `src/index.ts` or `src/react/index.ts`, types included) in a way a consumer could notice, or needs a design call
  only the maintainer can make. Write it as a decision request in plain words: what the choice is, the options with
  your recommendation first, and what turns on it, in 2 to 4 sentences.

Read in few, targeted calls. Your final reply is only the table, one line per defect:
`<area> | Dn | fix|dismiss|fixed|question | <direction, reason, sha, or decision request>`
