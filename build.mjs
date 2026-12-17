import { build } from 'esbuild';
import { readFileSync, mkdirSync, writeFileSync, renameSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const read = file => readFileSync(file, 'utf8');
export async function compile(benchmark = false) {
  const result = await build({
    entryPoints: ['src/main.js'], bundle: true, write: false, target: 'es2020',
    format: 'iife', minify: true, legalComments: 'inline',
    define: { __BENCHMARK__: String(benchmark) }
  });
  const font = 'node_modules/@fontsource-variable/fredoka';
  const data = readFileSync(font + '/files/fredoka-latin-wght-normal.woff2').toString('base64');
  const styles = '@font-face{font-family:Fredoka;font-weight:300 700;src:url(data:font/woff2;base64,' + data + ') format("woff2")}\n' + read('src/game.css');
  const licenses = [read('node_modules/three/LICENSE'), read(font + '/LICENSE')].join('\n');
  const html = read('src/page.html')
    .replace('planet-preview.jpg', () => 'data:image/jpeg;base64,' + readFileSync('src/planet-preview.jpg').toString('base64'))
    .replace('<!-- licenses -->', () => '<!--\n' + licenses.replaceAll('-->', '-- >') + '\n-->')
    .replace('<!-- styles -->', () => styles)
    .replace('<!-- module -->', () => result.outputFiles[0].text);
  if (html.includes('<!-- module -->') || !html.includes('window.__mazeBooted') ||
      (!benchmark && html.includes('window.qa='))) throw Error('Invalid release bundle');
  return html;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const html = await compile();
  mkdirSync('dist', { recursive: true });
  writeFileSync('dist/index.html.tmp', html);
  renameSync('dist/index.html.tmp', 'dist/index.html');
  console.log('dist/index.html', Buffer.byteLength(html), 'bytes');
}
