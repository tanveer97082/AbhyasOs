import { defineConfig } from 'vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB_ROOT = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(WEB_ROOT, '..', '..');

export default defineConfig({
  root: WEB_ROOT,
  base: './',
  publicDir: 'public',
  resolve: {
    alias: {
      '@shared': path.join(REPO_ROOT, 'packages', 'shared'),
      '@content-client': path.join(REPO_ROOT, 'packages', 'content-client'),
      '@web': path.join(REPO_ROOT, 'apps', 'web', 'src'),
    },
  },
  server: {
    port: 3000,
    host: '0.0.0.0',
    allowedHosts: true,
  },
  build: {
    target: 'es2020',
    outDir: 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Keep the Firebase SDK split by feature so the auth-only path never
          // downloads Firestore: auth boot loads vendor-firebase-auth (app,
          // auth and shared internals), while Firestore is a separate chunk
          // fetched only by ensureFirebaseDb(). App Check stays its own chunk
          // because it is imported by the auth loader only when configured.
          if (
            id.includes('node_modules/firebase/firestore') ||
            id.includes('node_modules/@firebase/firestore') ||
            id.includes('node_modules/@firebase/webchannel-wrapper')
          ) {
            return 'vendor-firebase-firestore';
          }
          if (
            id.includes('node_modules/firebase/app-check') ||
            id.includes('node_modules/@firebase/app-check')
          ) {
            return 'vendor-firebase-appcheck';
          }
          if (id.includes('node_modules/firebase') || id.includes('node_modules/@firebase')) {
            return 'vendor-firebase-auth';
          }
          if (id.includes('node_modules/d3')) {
            return 'vendor-d3';
          }
          // NOTE: exam-pack UI (packages/shared/utils/examPackUiShared) is NOT
          // forced into a manual chunk. It is lazy-imported by main.ts, and a
          // manualChunks rule made Rollup pull its shared deps (bsebBlueprint,
          // examTrackPacks, mathSanitizer, …) into that chunk too, turning it
          // into a static dependency of the entry (fetched at boot no matter
          // what). Rollup keeps it as a plain dynamic chunk instead.
        },
      },
    },
  },
});
