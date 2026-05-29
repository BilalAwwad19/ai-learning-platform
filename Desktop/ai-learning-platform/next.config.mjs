import path from 'node:path'
import { fileURLToPath } from 'node:url'
import nextEnv from '@next/env'

const { loadEnvConfig } = nextEnv
const projectDir = path.dirname(fileURLToPath(import.meta.url))
loadEnvConfig(projectDir)

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  turbopack: {
    root: projectDir,
  },
}

export default nextConfig
