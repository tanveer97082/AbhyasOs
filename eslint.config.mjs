import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';
import tsParser from '@typescript-eslint/parser';

export default [
  {
    ignores: ['**/dist/**/*', 'node_modules/**/*', 'apps/android/**/*', 'apps/web/public/**/*', 'apps/php/public/**/*', 'apps/php/data/**/*'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
  {
    // App TypeScript sources. Parser-only setup (typescript-eslint umbrella
    // plugin needs a registry install; parser ships in the lockfile):
    // core error rules catch real bugs (unreachable code, constant
    // conditions, dup keys) while unused-var stays a warning so the gate
    // is signal without 32k-line-monolith noise. Portal JS runtime stays
    // out of scope until it is ported to TS (see docs/architecture-audit.md).
    files: ['apps/**/*.ts', 'packages/**/*.ts'],
    languageOptions: {
      parser: tsParser,
      parserOptions: { ecmaVersion: 'latest', sourceType: 'module' },
    },
    rules: {
      'no-constant-condition': 'error',
      'no-dupe-keys': 'error',
      'no-unreachable': 'error',
      'no-cond-assign': ['error', 'except-parens'],
      'no-fallthrough': 'error',
      'no-unsafe-optional-chaining': 'error',
      'no-unsafe-negation': 'error',
      'no-control-regex': 'error',
      'no-misleading-character-class': 'error',
      'use-isnan': 'error',
      'valid-typeof': 'error',
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }],
      'no-prototype-builtins': 'warn',
      'no-empty': ['warn', { allowEmptyCatch: true }],
    },
  },
];
