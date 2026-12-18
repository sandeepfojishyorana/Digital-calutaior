import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'icon.svg'],
        manifest: {
          id: '/',
          name: 'Digital Calculator Pro',
          short_name: 'Calculator Pro',
          description: 'Precision 3D Neumorphic Digital Calculator Pro with Scientific Engine, Financial Suite, Unit & Live Currency Converters, and Date & Age tools.',
          theme_color: '#0f172a',
          background_color: '#0f172a',
          display: 'standalone',
          orientation: 'portrait-primary',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,webp,svg,woff,woff2}'],
          globIgnores: ['**/assets/aistudio/**', '**/*.apk'],
          maximumFileSizeToCacheInBytes: 4000000,
          navigateFallbackDenylist: [/\.apk$/i],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      {
        name: 'apk-download-headers',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            const reqPath = req.url?.split('?')[0] || '';
            if (reqPath.toLowerCase().endsWith('.apk')) {
              const fileName = path.basename(reqPath);
              const candidatePublic = path.resolve(import.meta.dirname, 'public', fileName);
              const candidateDist = path.resolve(import.meta.dirname, 'dist', fileName);
              const target = fs.existsSync(candidatePublic)
                ? candidatePublic
                : fs.existsSync(candidateDist)
                ? candidateDist
                : null;
              if (target) {
                const stat = fs.statSync(target);
                res.setHeader('Content-Type', 'application/vnd.android.package-archive');
                res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
                res.setHeader('Content-Length', String(stat.size));
                res.setHeader('Cache-Control', 'no-cache');
                fs.createReadStream(target).pipe(res);
                return;
              }
            }
            next();
          });
        },
        configurePreviewServer(server) {
          server.middlewares.use((req, res, next) => {
            const reqPath = req.url?.split('?')[0] || '';
            if (reqPath.toLowerCase().endsWith('.apk')) {
              const fileName = path.basename(reqPath);
              const candidateDist = path.resolve(import.meta.dirname, 'dist', fileName);
              const candidatePublic = path.resolve(import.meta.dirname, 'public', fileName);
              const target = fs.existsSync(candidateDist)
                ? candidateDist
                : fs.existsSync(candidatePublic)
                ? candidatePublic
                : null;
              if (target) {
                const stat = fs.statSync(target);
                res.setHeader('Content-Type', 'application/vnd.android.package-archive');
                res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
                res.setHeader('Content-Length', String(stat.size));
                res.setHeader('Cache-Control', 'no-cache');
                fs.createReadStream(target).pipe(res);
                return;
              }
            }
            next();
          });
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'react-vendor',
                test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
                priority: 20,
              },
              {
                name: 'icons-vendor',
                test: /node_modules[\\/]lucide-react[\\/]/,
                priority: 15,
              },
            ],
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
