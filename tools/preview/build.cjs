// Use a separate tool directory with esbuild, react, react-dom and react-native-web.
const path=require('node:path');
const output=process.argv[2];
if(!output)throw Error('Pass a preview output directory');
const aliases=Object.fromEntries(['react','react-dom','react-native-web'].map(name=>[name,path.dirname(require.resolve(name+'/package.json'))]));
require('esbuild').buildSync({
 entryPoints:[path.join(__dirname,'index.jsx')],bundle:true,minify:true,
 alias:{...aliases,'react-native':aliases['react-native-web']},
 resolveExtensions:['.web.ts','.web.tsx','.tsx','.ts','.jsx','.js'],
 define:{'process.env.NODE_ENV':'"production"'},outfile:path.join(output,'test7.js')
});
require('node:fs').copyFileSync(path.join(__dirname,'index.html'),path.join(output,'index.html'));
