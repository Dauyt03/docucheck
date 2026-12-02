import {DatabaseSync} from 'node:sqlite';
import {mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {Doc,Report,Supplier,demoSupplier} from './model';
import {fixtures,demoLines} from './demo';
import {structure} from './extract';
import {check} from './verify';
export const root=process.env.DOCUCHECK_DATA_DIR||join(process.cwd(),'data');
let connection:DatabaseSync|undefined;
type Collection='docs'|'reports'|'suppliers';
function database(){
  if(connection)return connection;
  mkdirSync(root,{recursive:true,mode:0o700});
  const db=new DatabaseSync(join(root,'docucheck.sqlite'));
  db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS records(collection TEXT NOT NULL,id TEXT NOT NULL,data TEXT NOT NULL,PRIMARY KEY(collection,id)); CREATE TABLE IF NOT EXISTS seed(id INTEGER PRIMARY KEY);');
  connection=db;
  db.exec('BEGIN IMMEDIATE');
  try{
    if(!db.prepare('SELECT id FROM seed WHERE id=1').get()){
      save('suppliers',demoSupplier);
      const docs=fixtures.map((entry):Doc=>({id:entry.id,name:entry.name,type:entry.type,description:'Fictional demo document',supplierId:'alatau',uploaded:entry.date+'T09:00:00Z',mime:'application/pdf',status:'Needs Review',demo:true,...structure(entry.id,demoLines(entry).map(text=>({text,confidence:.97}))),audit:[]}));
      const report={...check(docs,docs),id:'VR-1042',demo:true,date:'2026-11-26T10:00:00Z'};
      docs.forEach(doc=>save('docs',{...doc,status:report.issues.some(i=>i.doc===doc.id&&i.severity!=='Information')?'Discrepancy Found':'Needs Review'}));
      save('reports',report);db.exec('INSERT INTO seed VALUES(1)');
    }
    db.exec('COMMIT');
  }catch(error){db.exec('ROLLBACK');connection=undefined;db.close();throw error;}
  return db;
}
export function save<T extends {id:string}>(collection:Collection,data:T){
  database().prepare('INSERT INTO records VALUES(?,?,?) ON CONFLICT(collection,id) DO UPDATE SET data=excluded.data').run(collection,data.id,JSON.stringify(data));
}
export function get<T>(collection:Collection,id:string):T|undefined{
  const row=database().prepare('SELECT data FROM records WHERE collection=? AND id=?').get(collection,id);
  return row?JSON.parse(String(row.data)):undefined;
}
export function list<T>(collection:Collection):T[]{
  return database().prepare('SELECT data FROM records WHERE collection=? ORDER BY rowid DESC').all(collection).map(row=>JSON.parse(String(row.data)));
}
export const state=()=>({docs:list<Doc>('docs'),reports:list<Report>('reports'),suppliers:list<Supplier>('suppliers')});

export function transaction<T>(write:()=>T){
  const db=database();
  db.exec('BEGIN IMMEDIATE');
  try{
    const output=write();
    db.exec('COMMIT');
    return output;
  }catch(error){
    db.exec('ROLLBACK');
    throw error;
  }
}
