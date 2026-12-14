import { build } from 'esbuild';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { resolve, extname, join, sep } from 'node:path';
const root = resolve('dist');
const mime = {
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.glb': 'model/gltf-binary',
  '.woff2': 'font/woff2',
};
const text = (file) => readFileSync(join(root, file), 'utf8');
const url = (file) =>
  'data:' + mime[extname(file)] + ';base64,' + readFileSync(join(root, file)).toString('base64');
const bin = {},
  licenses = [];
for (const name of readdirSync(join(root, 'assets'), { recursive: true })) {
  const path = 'assets/' + name.split(sep).join('/');
  if (mime[extname(name)] && extname(name) !== '.woff2') bin['./' + path] = url(path);
  if (name.endsWith('.txt')) licenses.push(text(path));
}
licenses.push(text('vendor/LICENSE'));
let html = text('index.html').replace(/<script type="importmap">.*?<\/script>/s, '');
html = html.replace(
  /<link rel="stylesheet" href="([^"]+)"\s*\/?>/g,
  (_, file) =>
    '<style>' +
    text(file).replace(/url\(["']?(assets\/fonts\/[^"')]+)["']?\)/g, (_, name) => 'url(' + url(name) + ')') +
    '</style>',
);
const bundled = await build({
  absWorkingDir: root,
  entryPoints: ['game.js'],
  bundle: true,
  format: 'iife',
  minify: true,
  write: false,
  platform: 'browser',
  target: 'es2022',
  legalComments: 'inline',
  alias: { 'three/addons': join(root, 'vendor/addons'), three: join(root, 'vendor/three.module.js') },
});
html = html.replace(
  /<script type="module" src="game.js"><\/script>/,
  () =>
    '<script>window.starAssets=' +
    JSON.stringify(bin) +
    ';</script>\n<script>' +
    bundled.outputFiles[0].text.replaceAll('</script', '<\\/script') +
    '</script>',
);
html += '\n<!--\n' + licenses.join('\n\n').replaceAll('-->', '- - >') + '\n-->';
if (
  html.includes('rel="stylesheet"') ||
  html.includes('type="module"') ||
  !html.includes('starAssets[') ||
  !html.includes('data:font/woff2')
)
  throw new Error('No asset resolver');
writeFileSync('Starfoundry_v10_Play.html', html);
console.log(html.length);
