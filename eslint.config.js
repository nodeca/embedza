'use strict'

const neostandard = require('neostandard')

module.exports = [
  { ignores: ['coverage/**'] },
  ...neostandard({ env: ['node'] }),
  {
    files: ['index.js', 'lib/**/*.js', 'support/install.js'],
    languageOptions: {
      sourceType: 'commonjs',
      ecmaVersion: 2019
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
