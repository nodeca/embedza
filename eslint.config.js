'use strict'

const neostandard = require('neostandard')

module.exports = [
  { ignores: ['coverage/**', '.nyc_output/**', 'demo/embedza.js', 'demo/player.js'] },
  ...neostandard({ env: ['node'] }),
  {
    files: ['index.js', 'lib/**/*.js', 'support/install.js'],
    languageOptions: {
      sourceType: 'commonjs',
      ecmaVersion: 2019
    }
  },
  {
    files: ['assets/**/*.js'],
    languageOptions: {
      sourceType: 'script',
      globals: {
        document: 'readonly',
        $: 'readonly'
      }
    }
  },
  {
    files: ['test/**/*.js'],
    languageOptions: {
      globals: {
        after: 'readonly',
        before: 'readonly',
        describe: 'readonly',
        it: 'readonly'
      }
    }
  },
  // Remove after migrating the existing code to neostandard.
  {
    linterOptions: {
      reportUnusedDisableDirectives: 'off'
    },
    rules: {
      camelcase: 'off',
      'n/no-deprecated-api': 'off',
      'no-useless-escape': 'off',
      'no-useless-return': 'off',
      'no-var': 'off',
      'object-shorthand': 'off',
      'one-var': 'off',
      'prefer-const': 'off',
      'prefer-promise-reject-errors': 'off'
    }
  }
]
