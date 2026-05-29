import { defineConfig } from 'vitest/config'

// Tests run pure compute functions — no React, no Vite plugins needed.
// Keeping this separate from vite.config.ts dodges the rolldown-vite vs.
// vitest-bundled-vite plugin-type clash.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    // The default worker_threads pool hangs when the project lives on a
    // path that needs URL-encoding (iCloud paths contain spaces and
    // `com~apple~CloudDocs`) because Vite's worker RPC mis-decodes the
    // path. The forks pool talks over child_process IPC instead and works
    // fine here.
    pool: 'forks',
    poolOptions: {
      forks: { singleFork: true },
    },
  },
})
