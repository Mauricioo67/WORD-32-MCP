// Configuracion ESLint (flat config).
// No se imponen reglas de estilo subjetivas (indentacion, comillas, fin de
// linea): el codigo ya tiene una convencion establecida y el objetivo aqui es
// capturar errores reales y codigo muerto, no reescribir la forma del codigo.
import js from '@eslint/js';

const GLOBALES_NODE = {
  process: 'readonly',
  console: 'readonly',
  Buffer: 'readonly',
  setTimeout: 'readonly',
  clearTimeout: 'readonly',
  setInterval: 'readonly',
  clearInterval: 'readonly',
  globalThis: 'readonly',
  URL: 'readonly',
  URLSearchParams: 'readonly',
  TextEncoder: 'readonly',
  TextDecoder: 'readonly',
  AbortController: 'readonly',
  structuredClone: 'readonly',
  fetch: 'readonly',
  queueMicrotask: 'readonly',
  setImmediate: 'readonly',
};

export default [
  {
    ignores: [
      'node_modules/**',
      'test-output/**',
      'archive/**',
      'tmp/**',
      'skills/**',
      'config/**',
    ],
  },
  js.configs.recommended,
  {
    files: ['src/**/*.js', 'test/**/*.js', 'test/**/*.mjs', 'scripts/**/*.mjs'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: GLOBALES_NODE,
    },
    rules: {
      eqeqeq: ['error', 'smart'],
      'no-var': 'error',
      'prefer-const': 'error',
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrors: 'none' }],
      'no-constant-condition': ['error', { checkLoops: false }],
      'no-implicit-coercion': 'off',
    },
  },
];