import { build } from 'esbuild';
import { copyFile, cp, mkdir, readFile, writeFile } from 'node:fs/promises';
// Пути считаем от корня проекта, как при запуске через npm.
for (const dir of ['fonts', 'licenses', 'icons', 'js'])
  await mkdir('assets/' + dir, { recursive: true });
const copy = (src, name) => copyFile('node_modules/' + src, 'assets/' + name);
const font = '@fontsource-variable/onest/';
for (const lang of ['latin', 'cyrillic'])
  await copy(font + 'files/onest-' + lang + '-wght-normal.woff2', 'fonts/' + lang + '.woff2');
await copy(font + 'LICENSE', 'licenses/onest-license.txt');
await copy('three/LICENSE', 'licenses/three-license.txt');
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
  await copy('simple-icons/icons/' + name + '.svg', 'icons/' + name + '.svg');
for (const [name, color] of [
  ['typescript', '#3178c6'],
  ['javascript', '#f7df1e'],
]) {
  const path = 'assets/icons/' + name + '.svg';
  await writeFile(
    path,
    (await readFile(path, 'utf8')).replace('<path ', '<path fill=' + JSON.stringify(color) + ' '),
  );
}
// Два обычных скрипта работают и через file://. В начальную загрузку
// попадает только интерфейс. Three.js загружаем при первом действии в сцене.
const options = { bundle: true, minify: true, target: 'es2020', charset: 'utf8' };
await build({
  ...options,
  entryPoints: ['src/main.js'],
  globalName: 'DevHub',
  outfile: 'assets/js/app.js',
});
await build({
  ...options,
  entryPoints: ['src/scene/viewer.js'],
  outfile: 'assets/js/viewer.js',
});

// GitHub Pages публикует только dist. Структура путей совпадает с корнем,
// поэтому относительные ссылки работают и в подкаталоге /DevHub/.
await mkdir('dist', { recursive: true });
await copyFile('index.html', 'dist/index.html');
for (const dir of ['assets', 'styles'])
  await cp(dir, 'dist/' + dir, { recursive: true });
