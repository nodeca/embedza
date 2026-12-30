'use strict'

const neostandard = require('neostandard')

module.exports = [
  { ignores: ['coverage/**', 'demo/embedza.js', 'demo/player.js'] },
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
    rules: {
      camelcase: 'off',
      'n/no-deprecated-api': 'off',
      'no-useless-escape': 'off',
      'prefer-promise-reject-errors': 'off'
    }
  }
]
