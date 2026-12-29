import { defineConfig } from 'vite';

// Same WASM settings the Seeed reBot web sim needs: MuJoCo is not pre-bundled
// and .wasm files are kept as assets so `new URL('mujoco.wasm', import.meta.url)`
// resolves in both dev and build.
export default defineConfig({
  base: './',
  optimizeDeps: { exclude: ['@mujoco/mujoco'] },
  assetsInclude: ['**/*.wasm'],
  server: { host: '127.0.0.1', port: 5173 },
  preview: { host: '127.0.0.1', port: 5173 },
  build: { target: 'esnext', assetsInlineLimit: 0, chunkSizeWarningLimit: 4000 }
});
