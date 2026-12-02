import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';

const directory=await mkdtemp(join(tmpdir(),'docucheck-acceptance-'));
const url='http://127.0.0.1:4317';
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port','4317'],{
  env:{...process.env,DOCUCHECK_DATA_DIR:directory,DOCUCHECK_TESSDATA:join(process.cwd(),'data','tess')},stdio:'inherit'
});
let browser;
try {
  for(let attempt=0;attempt<50;attempt++){
    if((await fetch(url+'/api/state').catch(()=>null))?.ok)break;
    if(attempt===49)throw new Error('Test server did not start');
    await delay(200);
  }
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1440,height:960}});
  page.on('pageerror',error=>console.error(error));
  await page.goto(url);
  await page.getByRole('heading',{name:'Overview'}).waitFor();
  await page.getByRole('button',{name:'View demo verification'}).click();
  await page.getByRole('heading',{name:'Verification VR-1042'}).waitFor();
  assert.equal(await page.locator('.issue-table tbody tr').count(),3);
  const sampleIds=['demo-po','demo-inv','demo-dn'];
  const names=['PO-1042.pdf','INV-2081.pdf','DN-3005.pdf'];
  const files=await Promise.all(sampleIds.map(async (id,i)=>({name:names[i],mimeType:'application/pdf',buffer:Buffer.from(await (await fetch(url+'/api/demo/'+id)).arrayBuffer())})));
  await page.getByRole('link',{name:'Documents',exact:true}).first().click();
  await page.getByRole('button',{name:'Upload documents'}).click();
  await page.getByLabel('Choose document files').setInputFiles(files);
  await page.getByRole('button',{name:'Upload 3 documents'}).click();
  await page.getByRole('status').filter({hasText:'3 documents uploaded and processed.'}).waitFor();
  const uploaded=(await (await fetch(url+'/api/state')).json()).docs.filter(doc=>!sampleIds.includes(doc.id));
  assert.equal(uploaded.length,3);
  for(const doc of uploaded){assert.equal(doc.error,undefined);assert.equal(doc.items[0].sku.value,'PAPER-A4');}
  await page.getByRole('link',{name:'Verification',exact:true}).click();
  for(const doc of uploaded)await page.getByLabel(doc.type,{exact:true}).selectOption(doc.id);
  await page.getByRole('button',{name:'Run verification',exact:true}).click();
  await page.waitForURL(/#verification\/VR-/);
  await page.getByText('Invoice total mismatch',{exact:true}).waitFor();
  const id=page.url().split('/').pop();
  const report=async()=>(await (await fetch(url+'/api/state')).json()).reports.find(report=>report.id===id);
  const first=await report();
  assert.deepEqual(first.issues.map(issue=>[issue.type,issue.difference]).sort(),[
    ['Invoice total mismatch','30000'],['Quantity discrepancy','-10'],['Unit price discrepancy','300']
  ].sort());
  const delivery=uploaded.find(doc=>doc.type==='Delivery Note');
  await page.locator('a[href="#documents/'+delivery.id+'"]').first().click();
  await page.getByRole('heading',{name:'Original document'}).waitFor();
  await page.getByRole('button',{name:/^Quantity 90/}).click();
  await page.getByLabel('Confirmed value').fill('100');
  await page.getByRole('button',{name:'Save and confirm'}).click();
  await page.getByRole('status').filter({hasText:'Field saved.'}).waitFor();
  await page.getByRole('button',{name:'Re-run verification'}).click();
  await page.getByRole('heading',{name:'Verification '+id}).waitFor();
  const updated=await report();
  assert.equal(updated.issues.length,2);
  assert.equal(updated.audit[0].before,'90');
  assert.equal(updated.audit[0].after,'100');
  const savedDelivery=(await (await fetch(url+'/api/state')).json()).docs.find(doc=>doc.id===delivery.id);
  assert.equal(savedDelivery.items[0].quantity.original,'90');
  for(const format of ['CSV','PDF']){
    const pending=page.waitForEvent('download');
    await page.getByRole('link',{name:format,exact:true}).click();
    const download=await pending;
    const output=await readFile(await download.path());
    assert.equal(download.suggestedFilename(),id+'.'+format.toLowerCase());
    assert.ok(output.toString().includes(format==='CSV'?'Unit price discrepancy':'%PDF-'));
  }
  await page.setViewportSize({width:390,height:844});
  await page.goto(url);
  await page.getByRole('heading',{name:'Overview'}).waitFor();
  await page.getByRole('button',{name:'Toggle navigation'}).click();
  await page.getByRole('link',{name:'Suppliers',exact:true}).click();
  await page.getByRole('heading',{name:'Suppliers'}).waitFor();
  console.log('PASS: three PDF uploads, PDF extraction, three discrepancies, manual correction, rerun, CSV/PDF downloads, mobile navigation.');
} finally {
  await browser?.close();
  server.kill();
  await new Promise(resolve=>{if(server.exitCode!==null)resolve();else server.once('exit',resolve);});
  await rm(directory,{recursive:true,force:true});
}
