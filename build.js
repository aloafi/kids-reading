// Copies the app into dist/ (no install step needed: everything is plain files).
const fs = require('fs'), path = require('path');
const copy = (s, d) => { if (fs.statSync(s).isDirectory()) { fs.mkdirSync(d, { recursive: true }); for (const f of fs.readdirSync(s)) copy(path.join(s, f), path.join(d, f)); } else fs.copyFileSync(s, d); };
fs.rmSync('dist', { recursive: true, force: true }); fs.mkdirSync('dist');
for (const f of ['index.html', 'app.js', 'sara.js', 'course.js', 'admin.html', 'admin-progress.js', 'manifest.webmanifest', 'sw.js', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'fonts', 'img']) copy(f, 'dist/' + f);
console.log('built', fs.readdirSync('dist'));
