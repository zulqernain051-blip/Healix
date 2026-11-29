const http = require('node:http');
const { createReadStream, existsSync } = require('node:fs');
const { stat } = require('node:fs/promises');
const path = require('node:path');

const root = path.resolve(process.argv[2] || path.join(__dirname, '..', 'dist'));
const index = path.join(root, 'index.html');
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf',
};

if (!existsSync(index)) {
  console.error('Build the browser demo first with npm run mobile:evaluation:export.');
  process.exit(1);
}

http.createServer(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') return response.writeHead(405).end();
  try {
    const url = new URL(request.url, 'http://localhost');
    const target = path.resolve(root, '.' + decodeURIComponent(url.pathname));
    const relative = path.relative(root, target);
    if (relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) return response.writeHead(404).end();
    const candidates = !relative ? [index] : path.extname(target) ? [target] : [target + '.html', path.join(target, 'index.html'), index];
    for (const file of candidates) {
      const info = await stat(file).catch(() => undefined);
      if (!info?.isFile()) continue;
      response.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Content-Length': info.size });
      if (request.method === 'HEAD') return response.end();
      const stream = createReadStream(file);
      stream.on('error', () => response.destroy());
      return stream.pipe(response);
    }
    response.writeHead(404).end();
  } catch {
    response.writeHead(400).end();
  }
}).listen(8082, '127.0.0.1', () => console.log('Healix browser demo: http://127.0.0.1:8082'));
