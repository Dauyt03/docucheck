import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url);
const args=process.argv.slice(2).filter(arg=>arg!=='--strictPort').map(arg=>arg==='--host'?'--hostname':arg);
if(!args.includes('--hostname')) args.push('--hostname','127.0.0.1');
const app=spawn(process.execPath,[require.resolve('next/dist/bin/next'),'dev',...args],{stdio:'inherit'});
for(const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>app.kill(signal));
app.on('exit',code=>process.exit(code??1));
