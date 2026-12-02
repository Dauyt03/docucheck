// Builds the server-free version of DocuCheck into dist/ (for GitHub Pages or any static host).
import {build} from 'esbuild';
import {cp,mkdir,rm,writeFile,readdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {dirname,join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const require=createRequire(import.meta.url);
const root=process.cwd(),dist=join(root,'dist'),tmp=join(root,'.static-tmp');
await rm(dist,{recursive:true,force:true});
await mkdir(join(dist,'ocr','core'),{recursive:true});
await mkdir(join(dist,'samples'),{recursive:true});
await mkdir(join(dist,'assets'),{recursive:true});

await build({
  entryPoints:{app:join(root,'browser','main.tsx')},
  outdir:dist,bundle:true,format:'esm',platform:'browser',target:'es2022',minify:true,jsx:'automatic',
  define:{'process.env.NODE_ENV':'"production"'},
  loader:{'.woff2':'file','.woff':'file','.ttf':'file'},assetNames:'fonts/[name]-[hash]',
  plugins:[{name:'static-client',setup(b){b.onResolve({filter:/^@\/lib\/client$/},()=>({path:join(root,'browser','client.ts')}));}}],
  logOverride:{'unsupported-directive':'silent'}
});

// OCR and PDF workers, language models, report font.
const tesseract=dirname(require.resolve('tesseract.js/package.json'));
const core=dirname(require.resolve('tesseract.js-core/package.json'));
await cp(join(tesseract,'dist','worker.min.js'),join(dist,'ocr','worker.min.js'));
for(const name of await readdir(core))if(/^tesseract-core.*\.(js|wasm)$/.test(name))await cp(join(core,name),join(dist,'ocr','core',name));
await cp(join(dirname(require.resolve('pdfjs-dist/package.json')),'build','pdf.worker.min.mjs'),join(dist,'ocr','pdf.worker.min.mjs'));
for(const lang of ['eng','rus'])await cp(join(root,'data','tess',lang+'.traineddata'),join(dist,'ocr',lang+'.traineddata'));
await cp(join(root,'assets','DejaVuSans.ttf'),join(dist,'assets','DejaVuSans.ttf'));

// Sample PDFs, rendered with the same generator the server version uses.
await build({entryPoints:[join(root,'lib','demo.ts')],outfile:join(tmp,'demo.mjs'),bundle:true,format:'esm',platform:'node',packages:'external'});
const {fixtures,demoPdf}=await import(pathToFileURL(resolve(tmp,'demo.mjs')).href);
for(const fixture of fixtures)await writeFile(join(dist,'samples',fixture.name),await demoPdf(fixture));
await rm(tmp,{recursive:true,force:true});

await writeFile(join(dist,'index.html'),`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>DocuCheck — Document verification</title>
<meta name="description" content="Cross-check business documents before approving payments.">
<link rel="stylesheet" href="./app.css">
</head>
<body>
<div id="root"></div>
<script type="module" src="./app.js"></script>
</body>
</html>
`);
await writeFile(join(dist,'.nojekyll'),'');
console.log('Static site written to dist/');
