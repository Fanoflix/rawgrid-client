import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

const COPY_PROPS =
  '/^(aria-label|ariaLabel|alt|title|placeholder|label|copyLabel|clearLabel|actionLabel)$/'
const COPY_MESSAGE = 'Put UI text in src/copy and reference it from here.'
const ICON_MESSAGE = 'Icons take their size from --icon-size in src/index.css. Remove the size or line width set here.'

export default defineConfig([
  globalIgnores(['dist', 'packages/*/dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
  },
  {
    files: ['src/**/*.tsx'],
    ignores: ['src/components/component-example.tsx', 'src/components/example.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: 'JSXText[value=/[A-Za-z]/]', message: COPY_MESSAGE },
        {
          selector: `JSXAttribute[name.name=${COPY_PROPS}] Literal[value=/[A-Za-z]/]`,
          message: COPY_MESSAGE,
        },
        {
          selector: `JSXAttribute[name.name=${COPY_PROPS}] TemplateElement[value.raw=/[A-Za-z]/]`,
          message: COPY_MESSAGE,
        },
        {
          selector: 'JSXAttribute[name.name="detailed"] > Literal',
          message: COPY_MESSAGE,
        },
        {
          selector:
            ':matches(JSXElement, JSXFragment) > JSXExpressionContainer > :matches(Literal, ConditionalExpression > Literal)[value=/[A-Za-z]/]',
          message: COPY_MESSAGE,
        },
        {
          selector:
            'JSXOpeningElement[selfClosing=true][name.name=/^[A-Z]/] > JSXAttribute[name.name="className"] Literal[value=/(^|\\s)size-/]',
          message: ICON_MESSAGE,
        },
        {
          selector: 'JSXOpeningElement[name.name=/^[A-Z]/] > JSXAttribute[name.name=/^(size|strokeWidth)$/] > JSXExpressionContainer > Literal[raw=/^[0-9]/]',
          message: ICON_MESSAGE,
        },
        { selector: 'Literal[value=/svg[^\\s]*:size-/]', message: ICON_MESSAGE },
      ],
    },
  },
])
