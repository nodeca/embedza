'use strict'

const neostandard = require('neostandard')

module.exports = [
  { ignores: ['coverage/**', 'support/demo/dist/**'] },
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
      camelcase: 'off'
    }
  }
]
