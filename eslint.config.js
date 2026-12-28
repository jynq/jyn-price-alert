import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';
import { defineConfig, globalIgnores } from 'eslint/config';

export default defineConfig([
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    files: ['src/**/*.tsx'],
    rules: { 'react/jsx-no-literals': 'error', 'id-length': ['error', { min: 2 }] },
  },
  globalIgnores(['.next/**', 'next-env.d.ts']),
]);
