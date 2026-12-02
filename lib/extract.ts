import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdir,readFile,readdir,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {existsSync} from 'node:fs';
import type {SourceLine} from './structure';
export {structure} from './structure';
const run=promisify(execFile);
const options={timeout:50000,maxBuffer:4*1024*1024};
export async function readDocument(path:string,mime:string,work:string):Promise<{lines:SourceLine[];preview?:Buffer}>{
  if (mime==='application/pdf'){
    const {stdout}=await run('pdftotext',['-layout','-enc','UTF-8',path,'-'],options);
    if (stdout.replace(/\s/g,'').length>=40) return {lines:stdout.split(/\r?\n/).map(text=>({text,confidence:.97}))};
  }
  await mkdir(work,{recursive:true});
  try {
    if(mime==='application/pdf') await run('pdftoppm',['-scale-to','2200','-png','-l','10',path,join(work,'page')],options);
    const pages=mime==='application/pdf' ? (await readdir(work)).sort().map(name=>join(work,name)) : [path];
    const lines:SourceLine[]=[];
    for(const [index,page] of pages.entries()){
      const tessdata=process.env.DOCUCHECK_TESSDATA||join(process.env.DOCUCHECK_DATA_DIR||join(process.cwd(),'data'),'tess');
      const bundled=existsSync(join(tessdata,'rus.traineddata'))&&existsSync(join(tessdata,'eng.traineddata'));
      const args=[page,'stdout',...(bundled?['--tessdata-dir',tessdata]:[]),'-l',process.env.DOCUCHECK_OCR_LANGS||(bundled?'eng+rus':'eng'),'--psm','6','-c','tessedit_create_tsv=1'];
      const {stdout}=await run('tesseract',args,options);
      const groups=new Map<string,{words:string[];scores:number[];l:number;t:number;r:number;b:number}>();
      let width=1,height=1;
      for(const row of stdout.split('\n').slice(1)){
        const [level,p,block,para,line,,x,y,w,h,score,...words]=row.split('\t');
        if(level==='1'){width=+w;height=+h;}
        if(level!=='5'||!words.join('').trim()) continue;
        const key=[p,block,para,line].join('.');
        const g=groups.get(key)||{words:[],scores:[],l:+x,t:+y,r:0,b:0};
        g.words.push(words.join(' '));g.scores.push(+score/100);
        g.l=Math.min(g.l,+x);g.t=Math.min(g.t,+y);g.r=Math.max(g.r,+x+ +w);g.b=Math.max(g.b,+y+ +h);groups.set(key,g);
      }
      for(const g of groups.values()) lines.push({text:g.words.join(' '),confidence:Math.min(...g.scores),box:index===0?{left:g.l/width,top:g.t/height,width:(g.r-g.l)/width,height:(g.b-g.t)/height}:undefined});
    }
    return {lines,preview:mime==='application/pdf'&&pages[0]?await readFile(pages[0]):undefined};
  } finally {await rm(work,{recursive:true,force:true});}
}
