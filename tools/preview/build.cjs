// Use a separate tool directory with esbuild, react, react-dom and react-native-web.
const path = require('node:path');
const output = process.argv[2];
if (!output) throw Error('Pass a preview output directory');
const aliases = Object.fromEntries(
  ['react', 'react-dom', 'react-native-web'].map((name) => [
    name,
    path.dirname(require.resolve(name + '/package.json')),
  ]),
);
require('esbuild').buildSync({
  entryPoints: [path.join(__dirname, 'index.jsx')],
  bundle: true,
  minify: true,
  alias: { ...aliases, 'react-native': aliases['react-native-web'] },
  resolveExtensions: ['.web.ts', '.web.tsx', '.tsx', '.ts', '.jsx', '.js'],
  define: { 'process.env.NODE_ENV': '"production"' },
  outfile: path.join(output, 'test8.js'),
});
require('node:fs').copyFileSync(path.join(__dirname, 'index.html'), path.join(output, 'index.html'));
const fs = require('node:fs');
for (const [src, dest] of Object.entries({
  'pdfjs-dist/legacy/build/pdf.min.mjs': 'pdf.js',
  'pdfjs-dist/legacy/build/pdf.worker.min.mjs': 'pdf.worker.js',
  'pdfjs-dist/standard_fonts': 'standard_fonts',
  'tesseract.js/dist/tesseract.esm.min.js': 'ocr.js',
  'tesseract.js/dist/worker.min.js': 'worker.min.js',
  'tesseract.js-core/tesseract-core-simd-lstm.wasm.js': 'tesseract-core-simd-lstm.wasm.js',
  'tesseract.js-core/tesseract-core-lstm.wasm.js': 'tesseract-core-lstm.wasm.js',
  '@tesseract.js-data/tur/4.0.0_best_int/tur.traineddata.gz': 'tur.traineddata.gz',
})) {
  fs.cpSync(path.join(__dirname, 'node_modules', src), path.join(output, dest), { recursive: true });
}
fs.copyFileSync(
  path.resolve(
    __dirname,
    '../../node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Ionicons.ttf',
  ),
  path.join(output, 'icons.ttf'),
);
