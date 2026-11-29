import http from 'http';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const proxyAgent = new http.Agent({ keepAlive: false });

const createProxyConfig = (target: string) => ({
  target,
  changeOrigin: true,
  secure: false,
  agent: proxyAgent,
  configure: (proxy: any) => {
    proxy.on('error', (_err: any, _req: any, res: any) => {
      if (res && typeof res.writeHead === 'function' && !res.writableEnded && !res.destroyed) {
        if (res.headersSent) {
          res.destroy();
          return;
        }
        res.writeHead(503, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            success: false,
            message: 'The Healix API is unavailable. Check that the backend is running and try again.',
          })
        );
      }
    });
  },
});

export default defineConfig(({ mode }) => {
  const target = loadEnv(mode, process.cwd()).VITE_HEALIX_API_URL || 'http://127.0.0.1:3000';
  return {
    plugins: [react()],
    server: {
      port: 5173,
      proxy: {
        '/api': createProxyConfig(target),
        '/uploads': createProxyConfig(target),
      },
    },
  };
});
