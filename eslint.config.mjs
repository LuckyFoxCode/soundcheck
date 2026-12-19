// @ts-check
import eslintConfigPrettier from 'eslint-config-prettier';
import vueA11y from 'eslint-plugin-vuejs-accessibility';
import withNuxt from './.nuxt/eslint.config.mjs';

export default withNuxt(
  {
    ignores: ['coverage/**', 'data/**', 'playwright-report/**', 'test-results/**'],
  },
  ...vueA11y.configs['flat/recommended'],
  {
    rules: {
      'vuejs-accessibility/label-has-for': [
        'error',
        {
          required: {
            some: ['nesting', 'id'],
          },
        },
      ],
    },
  },
  eslintConfigPrettier,
);
