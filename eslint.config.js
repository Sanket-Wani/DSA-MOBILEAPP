const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettier = require('eslint-config-prettier/flat');

module.exports = defineConfig([
  expoConfig,
  prettier,
  {
    // axios exposes its API as properties of the default export; this rule only adds noise here.
    rules: { 'import/no-named-as-default-member': 'off' },
  },
  {
    // Node scripts and config files.
    files: ['scripts/**/*.js', '*.config.js'],
    languageOptions: {
      globals: {
        __dirname: 'readonly',
        process: 'readonly',
        console: 'readonly',
        require: 'readonly',
      },
    },
  },
  { ignores: ['dist/*', '.expo/*', 'coverage/*', 'node_modules/*'] },
]);
