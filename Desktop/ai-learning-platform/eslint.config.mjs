import { createRequire } from 'module'

const require = createRequire(import.meta.url)

/** @type {import('eslint').Linter.Config[]} */
const nextConfig = require('eslint-config-next/core-web-vitals')

const eslintConfig = [
  {
    ignores: [
      '.next/**',
      'node_modules/**',
      'out/**',
      'components/ui/**',
      'hooks/use-mobile.ts',
    ],
  },
  ...nextConfig,
]

export default eslintConfig
