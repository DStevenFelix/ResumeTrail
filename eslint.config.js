import ts from 'typescript-eslint'
export default [
  ...ts.configs.recommended,
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      'no-restricted-imports': ['error', { patterns: ['**/tests/**', '**/e2e/**'] }],
      'no-eval': 'error',
      'no-new-func': 'error',
      'no-restricted-syntax': [
        'error',
        'MemberExpression[property.name="innerHTML"]',
        'JSXAttribute[name.name="dangerouslySetInnerHTML"]',
      ],
    },
  },
  {
    files: ['src/core/**'],
    rules: {
      'no-restricted-globals': ['error', 'chrome', 'browser'],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            'chrome',
            'browser',
            'wxt*',
            'wxt/**',
            '**/adapters/**',
            '**/ui/**',
            '**/tests/**',
            '**/e2e/**',
          ],
        },
      ],
    },
  },
]
