import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import jsdoc from 'eslint-plugin-jsdoc'

/** Exported declarations that carry the public surface, and so must be documented. */
const EXPORTED_DECLARATIONS = [
  'ExportNamedDeclaration > FunctionDeclaration',
  'ExportNamedDeclaration > ClassDeclaration',
  'ExportNamedDeclaration > TSInterfaceDeclaration',
  'ExportNamedDeclaration > TSTypeAliasDeclaration',
  'ExportNamedDeclaration > VariableDeclaration',
]

export default tseslint.config(
  { ignores: ['node_modules/**', 'website/.vitepress/dist/**', 'website/.vitepress/cache/**', 'dist/**', 'coverage/**', 'docs/**', '.claude-plugin/types/**', 'mod/kit/**', 'scripts/check-ui-kit.mjs', 'scripts/check-doc-kit.mjs', 'website/kit/**'] },

  js.configs.recommended,
  ...tseslint.configs.recommended,

  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: { parser: tseslint.parser },
    plugins: { jsdoc },
    rules: {
      // The repo documents intent, not signatures: types already state the shape,
      // so a docblock that repeats them earns nothing. Require the comment and a
      // real description, and check any tags that are written, but never demand
      // @param/@returns boilerplate.
      'jsdoc/require-jsdoc': ['error', {
        publicOnly: true,
        // Contexts alone decide what needs a docblock: leaving the default
        // `require` on would report an exported function twice.
        require: {
          FunctionDeclaration: false,
          ClassDeclaration: false,
          MethodDefinition: false,
          ArrowFunctionExpression: false,
          FunctionExpression: false,
        },
        contexts: EXPORTED_DECLARATIONS,
      }],
      'jsdoc/require-description': ['error', { contexts: EXPORTED_DECLARATIONS }],
      'jsdoc/check-alignment': 'error',
      'jsdoc/check-param-names': 'error',
      'jsdoc/check-tag-names': 'error',
      // TypeScript already carries the types, so a `{string}` in a docblock is a
      // second copy that can go stale without anything noticing.
      'jsdoc/no-types': 'error',
      'jsdoc/no-undefined-types': 'off',
      'jsdoc/empty-tags': 'error',
      'jsdoc/no-multi-asterisks': 'error',

      '@typescript-eslint/no-unused-vars': ['error', {
        argsIgnorePattern: '^_',
        varsIgnorePattern: '^_',
        caughtErrors: 'none',
      }],
      '@typescript-eslint/no-explicit-any': 'error',
      // Sanitising untrusted transcript text is this codebase's job: the control
      // and bidi ranges in these patterns are the point, not an accident.
      'no-control-regex': 'off',
      // Cleanup paths close and unlink on a best-effort basis. A failure there
      // must not mask the error being handled, so the empty catch is deliberate.
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-console': ['error', { allow: ['error'] }],
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'prefer-const': 'error',
      'no-var': 'error',
    },
  },

  {
    // Tests and one-off scripts are not a public surface, and they print by design.
    files: ['test/**/*.ts', 'test/**/*.tsx', 'scripts/**/*.ts'],
    rules: {
      'jsdoc/require-jsdoc': 'off',
      'jsdoc/require-description': 'off',
      'no-console': 'off',
      '@typescript-eslint/no-explicit-any': 'off',
    },
  },

  {
    // The CLI writes to stdout: that is its output, not a stray debug print.
    files: ['src/cli.ts', 'src/hook.ts'],
    rules: { 'no-console': 'off' },
  },
  {
    // The core and the mod run inside Claude Code's mod runtime, which has no Node and
    // no Bun. Anything that reaches the outside world goes through `Io`.
    files: ['src/core/**/*.ts', 'src/commands/**/*.ts', 'src/io/mod.ts', 'mod/**/*.ts', 'mod/**/*.tsx'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [{ group: ['node:*', 'bun', 'bun:*'], message: 'core and mod code reach the world through Io only' }] }],
      'no-restricted-globals': ['error', 'process', 'Bun', 'Buffer', 'require'],
      'no-console': 'error',
    },
  },
)
