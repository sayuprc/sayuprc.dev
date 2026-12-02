import eslint from '@eslint/js'
import eslintConfigPrettier from 'eslint-config-prettier/flat'
import eslintPluginAstro from 'eslint-plugin-astro'
import { importX } from 'eslint-plugin-import-x'
import tsEslint from 'typescript-eslint'

export default [
  {
    plugins: {
      'import-x': importX,
    },
  },
  eslint.configs.recommended,
  ...tsEslint.configs.recommended,
  ...eslintPluginAstro.configs.recommended,
  {
    ignores: ['.astro/**', 'dist/**'],
  },
  {
    files: ['**/*.{js,mjs,ts,astro}'],
    rules: {
      'import-x/order': ['error', { alphabetize: { order: 'asc', caseInsensitive: true } }],
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'separate-type-imports' }],
    },
  },
  eslintConfigPrettier,
]
