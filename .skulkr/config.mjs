// skulkr's config for windease: README.md in the skulkr checkout says what each setting does.
// biome-ignore lint/suspicious/noTemplateCurlyInString: shell parameter expansion, not a template.
const NVM =
  'export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"; . "$NVM_DIR/nvm.sh" >/dev/null; nvm use >/dev/null';

export default {
  name: 'windease',

  partition: {
    roots: ['src'],
    extensions: ['ts', 'tsx', 'css'],
    // A story's stylesheet is sample chrome; the stories themselves stay, since the e2e suite drives them.
    exclude: [/\.test\.[^/]+$/, /\.d\.ts$/, /(^|\/)fixtures\//, /^src\/react\/stories\/.*\.css$/],
    // 5 gives `react/container` (5 files) and `react/container-layout` (6, 1,700 lines) areas of their own; smaller
    // directories read with their parent.
    minFiles: 5,
    // `src/react/container` can't be `react.container`: names.json gives that id to `react_1`.
    // `src` → `core`; `src/react/stories` → `stories`; `src/layout` → `layout`; `src/react/dnd` → `react.dnd`.
    areaId: (dir) =>
      dir
        .replace(/^src\/react\/stories$/, 'stories')
        .replace(/^src\/react\/container$/, 'react.container-element')
        .replace(/^src$/, 'core')
        .replace(/^src\//, '')
        .replace(/\//g, '.'),
  },

  // Give Scour smaller review areas while keeping the nightly audit partition.
  saturate: { subareas: { arms: [1600] } },

  // How a batch of fixes is tested before main moves: lint, typecheck, vitest and Playwright, on the fleet (.onto/tests).
  gate: { name: 'test', command: ['onto', 'test'] },

  checks: {
    test: 'npx vitest run <file>',
    typecheck: 'npm run typecheck',
    lint: 'npm run lint',
    tally: {
      test: String.raw`\bvitest run\b.*?\s([\w./@-]+\.test\.tsx?)\b`,
      testPath: String.raw`\.test\.tsx?$`,
      lint: String.raw`\bnpm run lint\b`,
      final: String.raw`\bnpm run typecheck\b`,
    },
    // skulkr runs this itself over each fixer's changed files, rather than taking the fixer's word for it.
    verify: { command: 'npx vitest related --run --maxWorkers=4 {files}' },
  },

  rules: {
    reviewer: [
      "Read the repo's CLAUDE.md and docs/concepts.md first. The core (everything outside `src/react/` and",
      'the `*-dom.ts` adapters) must run with no DOM; a DOM read or write there is a defect. `canAccept` runs on',
      'every pointermove and must stay O(items). Every store operation commits whole or is undone whole, and event',
      'listeners run only after it commits (docs/concepts.md, "Transactions"), so a listener cannot act midway through',
      'one; a write to store state that bypasses `src/store/write.ts` is a defect, since an undo would miss it.',
    ].join(' '),
    fixer: [
      'Do not list a bug fix in CHANGELOG.md. Add a line under `## Unreleased` only when the fix breaks existing code, adds',
      'public API, or changes documented behavior an app may have to react to; a break also needs a README note.',
      'Diagnostics go through `trace(category, …)`, never `console.log`.',
    ].join(' '),
  },

  record: {
    dir: '.skulkr',
    trailer: 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>',
  },

  setup: {
    prelude: NVM,
    install: { lockfile: 'package-lock.json', command: 'npm ci --no-audit --no-fund' },
  },

  // Model jobs run on this machine; only the gate goes to the fleet.
  runner: 'local',

  claude: {
    configDir: '~/.claude-msb',
  },

  // List-price dollars: each job's ceiling, and one run's cap.
  areasPerRound: 4,
  budget: { review: 8, match: 1, fix: 15, capUsd: 40 },
};
