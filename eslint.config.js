import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/**', 'dist-domain/**', 'test-results/**', 'playwright-report/**', 'coverage/**', 'node_modules/**', '.aispa-work/**', '.aidesign-work/**'] },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.ts', 'tests/**/*.ts', '*.ts'],
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error'
    }
  }
);
