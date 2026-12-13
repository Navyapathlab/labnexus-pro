import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import { createStagingFirebaseConfig } from './src/firebase/firebaseConfig';
import { createStagingCloudSyncConfiguration } from './src/utils/cloudSyncPolicy';

export default defineConfig(({ mode }) => {
  const projectRoot = import.meta.dirname || process.cwd();
  const projectAlias = {
    find: '@',
    replacement: path.resolve(projectRoot, '.'),
  };
  let aliases: Array<{ find: string | RegExp; replacement: string }> = [projectAlias];

  if (mode === 'staging') {
    const environment = loadEnv(mode, projectRoot, 'VITE_');
    createStagingFirebaseConfig(environment);
    createStagingCloudSyncConfiguration(environment);
    aliases = [{
      find: /^.*[\\/]runtimeConfig$/,
      replacement: path.resolve(projectRoot, 'src/config/runtimeConfig.staging.ts'),
    }, projectAlias];
  }

  return {
    base: '/',
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: aliases,
    },
    build: {
      sourcemap: false,
      chunkSizeWarningLimit: 1000,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return;
            if (id.includes('jspdf')) return 'vendor-pdf';
            if (id.includes('html2canvas-pro') || id.includes('html2canvas')) return 'vendor-canvas';
            if (id.includes('lucide-react')) return 'vendor-icons';
            if (id.includes('qrcode')) return 'vendor-qr';
            if (id.includes('react-dom') || id.includes('/react/')) return 'vendor-react';
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
