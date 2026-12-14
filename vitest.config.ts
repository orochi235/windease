import { fileURLToPath } from 'node:url';
import { defaultExclude, defineConfig } from 'vitest/config';

// Exotic files (hostile inputs, pathological trees, other window managers' layouts) are hardening, run on
// demand with `npm run test:exotic`, never in a routine run: npm test, the merge gate, or a fixer's verify.
const EXOTIC = process.env.WINDEASE_EXOTIC === '1' ? [] : ['**/*exotic*.test.{ts,tsx}'];

export default defineConfig({
  resolve: {
    alias: { '#windease': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    globals: false,
    setupFiles: ['./vitest.setup.ts'],
    coverage: { provider: 'v8', reporter: ['text', 'html'] },
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          environment: 'node',
          exclude: [
            ...defaultExclude,
            '**/dist/**',
            '**/.claude/**',
            '.worktrees/**',
            'src/react/**',
            'e2e/**',
            ...EXOTIC,
          ],
        },
      },
      {
        extends: true,
        test: {
          name: 'react',
          environment: 'jsdom',
          include: ['src/react/**/*.test.{ts,tsx}'],
          exclude: [...defaultExclude, ...EXOTIC],
        },
      },
    ],
  },
});
