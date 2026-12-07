import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'assets-src', 'public'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.{ts,tsx}', 'api/**/*.ts'],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      '@typescript-eslint/no-unused-expressions': 'off', // kısa devreli çağrılar (a && b()) bilinçli kullanılıyor
    },
  },
  { files: ['scripts/**/*.mjs', 'tests/**/*.mjs', 'tests/**/*.ts', '*.js'], languageOptions: { globals: { ...globals.node, window: 'readonly', document: 'readonly', localStorage: 'readonly', performance: 'readonly', fetch: 'readonly' } } },
);
