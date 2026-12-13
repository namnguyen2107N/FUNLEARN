const { createServer } = require('node:http');
const { readFile } = require('node:fs/promises');
const path = require('node:path');

const files = new Set([
  'index.html', 'prototype_math_and_learn.html',
  'assets/css/clay-motion.css', 'assets/css/tailwind.css',
  'js/main.js', 'js/renderer.js', 'js/store.js', 'js/quizEngine.js',
  'data/grade3.json', 'data/grade4.json', 'data/grade5.json'
]);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css' };

function preview() {
  return createServer(async (req, res) => {
    const file = req.url.split('?')[0].replace(/^\/(Learnchill\/)?/, '') || 'index.html';
    if (file === 'favicon.ico') return res.writeHead(204).end();
    if (!files.has(file)) return res.writeHead(404).end();
    try {
      const data = await readFile(path.join(__dirname, file));
      res.writeHead(200, { 'Content-Type': types[path.extname(file)] + '; charset=utf-8', 'Cache-Control': 'no-cache' });
      res.end(data);
    } catch {
      res.writeHead(404).end();
    }
  });
}

module.exports = preview;
if (require.main === module) {
  preview().listen(4173, '127.0.0.1', () => console.log('FUNLEARN http://127.0.0.1:4173/'));
}
