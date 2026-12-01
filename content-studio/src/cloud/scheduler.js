import { readFile, writeFile, rename } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { kst } from './rules.js';
import { claimMaintenance, releaseMaintenance, setGeneration } from './publisher.js';
import { syncReserved } from './feed.js';

const stateFile='/data/studio-state/generation.json';
const manualFile='/data/studio-state/manual-generation.json';
let ticking=false, child=null, stopped=false, lastSync=0, attempted=null;
let activeGeneration=false, restored=false;
async function readState(file=stateFile){
  try{return JSON.parse(await readFile(file,'utf8'));}
  catch(e){if(e.code==='ENOENT')return null;throw e;}
}
async function persist(value,file=stateFile){
  await writeFile(file+'.tmp',JSON.stringify(value),{mode:0o600});
  await rename(file+'.tmp',file);
}
function generate(mode){
  return new Promise((resolve,reject)=>{
    const proc=spawn(process.execPath,['src/index.js',mode],{stdio:['ignore','inherit','inherit'],shell:false});
    child=proc;
    proc.once('error',e=>{if(child===proc)child=null;reject(e);});
    proc.once('exit',code=>{if(child===proc)child=null;code===0?resolve():reject(Error('Generation process failed'));});
  });
}
async function runGeneration(day,manual){
  const at=new Date().toISOString();
  const file=manual?manualFile:stateFile;
  activeGeneration=true;
  setGeneration({state:'running',lastAttempt:at});
  try{
    await persist({day,at,state:'running'},file);
    if(stopped)throw Error('Scheduler stopped');
    await generate(manual?'--manual':'--scheduled');
    await persist({day,at,state:'done'},file);
    setGeneration({state:'done',lastAttempt:at});
  }catch(e){
    await persist({day,at,state:'error'},file).catch(()=>{});
    setGeneration({state:'error',lastAttempt:at});
    console.error(manual?'Manual generation stopped:':'Daily generation stopped:',String(e.message).slice(0,200));
  }finally{activeGeneration=false;releaseMaintenance('generation');}
}
// Claim synchronously before returning the IPC response. No long-running IPC request.
export function startManualGeneration(){
  if(stopped||!claimMaintenance('generation'))throw Object.assign(Error('다른 작업이 진행 중입니다.'),{status:409});
  restored=true;
  void runGeneration(kst().slice(0,10),true);
}
async function tick(){
  if(ticking||stopped)return;ticking=true;
  try{
    const local=kst(),day=local.slice(0,10);
    const state=await readState();
    if(!restored&&!activeGeneration){
      const manual=await readState(manualFile);
      if(!restored&&!activeGeneration){
        const latest=[state,manual].filter(Boolean).sort((a,b)=>String(b.at).localeCompare(String(a.at)))[0];
        if(latest)setGeneration({state:latest.state==='running'?'interrupted':latest.state,lastAttempt:latest.at});
        restored=true;
      }
    }
    if(!stopped&&process.env.STUDIO_AUTO_GENERATE==='1'&&local.slice(11,16)>='09:00'){
      if(state?.day!==day&&attempted!==day&&claimMaintenance('generation')){
        attempted=day;
        await runGeneration(day,false);
      }
    }
    if(!stopped&&Date.now()-lastSync>=10*60000&&claimMaintenance('rss_sync')){
      lastSync=Date.now();try{const count=await syncReserved(process.env.NAVER_BLOG_ID);if(count)console.log('Published reservations verified:',count);}catch{console.warn('RSS sync unavailable; Notion status unchanged.');}finally{releaseMaintenance('rss_sync');}
    }
  }catch(e){console.error('Studio scheduler:',String(e.message).slice(0,200));}finally{ticking=false;}
}
export function startScheduler(){const timer=setInterval(()=>void tick(),60000);void tick();return ()=>{stopped=true;clearInterval(timer);if(child)child.kill('SIGTERM');};}
