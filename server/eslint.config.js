import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['node_modules/', 'uploads/'] },
  js.configs.recommended,
  {
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: globals.node },
    rules: {
      eqeqeq: 'error',
      'no-var': 'error',
      'prefer-const': 'error',
      // `({ createdAt, ...rest }) => rest` is how the tests leave one field out of an answer; the field is not "unused".
      'no-unused-vars': ['error', { ignoreRestSiblings: true }],
    },
  },
  {
    // The never list: no query built from strings (S1). Only $1, $2 parameters.
    // Only for src/: the tests must name every table (read from the database catalogue) to fingerprint it.
    files: ['src/**/*.js'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.property.name='query'] > TemplateLiteral[expressions.length>0]",
          message: 'Build no query from strings: use $1, $2 parameters (S1).',
        },
        {
          selector: "CallExpression[callee.property.name='query'] > BinaryExpression[operator='+']",
          message: 'Build no query from strings: use $1, $2 parameters (S1).',
        },
      ],
    },
  },
];
