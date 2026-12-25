import { build } from 'esbuild';
import { copyFile, cp, mkdir, readFile, writeFile } from 'node:fs/promises';
await mkdir('assets', { recursive: true });
const copy = (src, name) => copyFile('node_modules/' + src, 'assets/' + name);
const font = '@fontsource-variable/onest/';
for (const lang of ['latin', 'cyrillic'])
  await copy(font + 'files/onest-' + lang + '-wght-normal.woff2', lang + '.woff2');
await copy(font + 'LICENSE', 'onest-license.txt');
await copy('three/LICENSE', 'three-license.txt');
for (const name of [
  'webgl',
  'webgpu',
  'threedotjs',
  'typescript',
  'javascript',
  'angular',
  'openjdk',
  'github',
  'telegram',
])
  await copy('simple-icons/icons/' + name + '.svg', name + '.svg');
for (const [name, color] of [
  ['typescript', '#3178c6'],
  ['javascript', '#f7df1e'],
]) {
  const path = 'assets/' + name + '.svg';
  await writeFile(
    path,
    (await readFile(path, 'utf8')).replace('<path ', '<path fill=' + JSON.stringify(color) + ' '),
  );
}
await build({
  entryPoints: ['src/viewer.js'],
  bundle: true,
  minify: true,
  outfile: 'assets/viewer.js',
  target: 'es2020',
});

await mkdir('dist', { recursive: true });
for (const file of ['index.html', 'style.css', 'print.css', 'app.js']) {
  await copyFile(file, 'dist/' + file);
}
await cp('assets', 'dist/assets', { recursive: true });
