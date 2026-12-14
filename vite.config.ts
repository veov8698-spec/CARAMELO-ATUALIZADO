import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { defineConfig } from 'vite';

function detectLocalLanUrl(port = 3000): string {
  try {
    const nets = os.networkInterfaces();
    const candidates: string[] = [];
    for (const [name, addrs] of Object.entries(nets)) {
      if (!addrs) continue;
      for (const addr of addrs) {
        if (addr.family !== 'IPv4' || addr.internal) continue;
        if (addr.address.startsWith('169.254.')) continue;
        const isWifi = /wi-?fi|wlan|wireless/i.test(name);
        if (isWifi) return `http://${addr.address}:${port}`;
        if (addr.address.startsWith('192.168.') || addr.address.startsWith('10.')) {
          candidates.push(`http://${addr.address}:${port}`);
        }
      }
    }
    if (candidates.length > 0) return candidates[0];
  } catch {}
  return `http://localhost:${port}`;
}

export default defineConfig(() => {
  const publicDir = path.resolve(import.meta.dirname, 'public');
  const lanUrl = detectLocalLanUrl(3000);

  return {
    define: {
      __CARAMELO_LAN_URL__: JSON.stringify(lanUrl),
    },
    plugins: [
      {
        name: 'serve-ignored-public-assets',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            const rawUrl = req.url ? req.url.split('?')[0] : '';
            if (
              !rawUrl.startsWith('/assets/') &&
              !rawUrl.startsWith('/models/') &&
              !rawUrl.startsWith('/sounds/') &&
              !rawUrl.startsWith('/images/') &&
              !rawUrl.startsWith('/profile_photos/') &&
              !rawUrl.startsWith('/gallery/')
            ) {
              return next();
            }
            const safeRel = path.normalize(decodeURIComponent(rawUrl)).replace(/^(\.\.(\/|\\|$))+/, '');
            const fullPath = path.join(publicDir, safeRel);
            if (!fullPath.startsWith(publicDir) || !fs.existsSync(fullPath)) return next();
            const stat = fs.statSync(fullPath);
            if (!stat.isFile()) return next();

            const ext = path.extname(fullPath).toLowerCase();
            const mime =
              ext === '.glb'
                ? 'model/gltf-binary'
                : ext === '.gltf'
                ? 'model/gltf+json'
                : ext === '.png'
                ? 'image/png'
                : ext === '.jpg' || ext === '.jpeg'
                ? 'image/jpeg'
                : ext === '.webp'
                ? 'image/webp'
                : ext === '.svg'
                ? 'image/svg+xml'
                : ext === '.mp3'
                ? 'audio/mpeg'
                : ext === '.wav'
                ? 'audio/wav'
                : 'application/octet-stream';

            res.setHeader('Content-Type', mime);
            res.setHeader('Content-Length', stat.size);
            res.setHeader('Cache-Control', 'public, max-age=3600');
            if (req.method === 'HEAD') {
              res.statusCode = 200;
              res.end();
              return;
            }
            fs.createReadStream(fullPath).pipe(res);
          });
        },
        configurePreviewServer(server) {
          const distDir = path.resolve(import.meta.dirname, 'dist');
          server.middlewares.use((req, res, next) => {
            const rawUrl = req.url ? req.url.split('?')[0] : '';
            if (!rawUrl.startsWith('/download/') || !rawUrl.toLowerCase().endsWith('.apk')) {
              return next();
            }
            const safeRel = path.normalize(decodeURIComponent(rawUrl)).replace(/^(\.\.(\/|\\|$))+/, '');
            const fullPath = path.join(distDir, safeRel);
            if (!fullPath.startsWith(distDir) || !fs.existsSync(fullPath)) return next();
            const stat = fs.statSync(fullPath);
            if (!stat.isFile()) return next();

            const fileName = path.basename(fullPath);
            res.setHeader('Content-Type', 'application/vnd.android.package-archive');
            res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
            res.setHeader('Content-Length', stat.size);
            res.setHeader('Cache-Control', 'no-cache');
            if (req.method === 'HEAD') {
              res.statusCode = 200;
              res.end();
              return;
            }
            fs.createReadStream(fullPath).pipe(res);
          });
        },
      },
      react(),
      tailwindcss(),
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    build: {
      target: ['es2020', 'safari14', 'chrome90', 'firefox90'],
      chunkSizeWarningLimit: 1200,
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            if (id.includes('node_modules/three') || id.includes('node_modules\\three')) {
              return 'three-vendor';
            }
            if (
              id.includes('node_modules/react') ||
              id.includes('node_modules\\react') ||
              id.includes('node_modules/lucide-react') ||
              id.includes('node_modules\\lucide-react')
            ) {
              return 'react-ui';
            }
            return undefined;
          },
        },
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      proxy: {
        '/api': {
          target: 'http://localhost:3001',
          changeOrigin: true,
        },
      },
      watch: {
        ignored: ['**/public/**', '**/dist/**', '**/.aistudio/**', '**/*.glb', '**/*.fbx', '**/*.mp4'],
      },
    },
  };
});
