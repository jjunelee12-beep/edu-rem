import { readFile, writeFile, rename } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { kst } from './rules.js';
import { claimMaintenance, releaseMaintenance, setGeneration } from './publisher.js';
import { syncReserved } from './feed.js';
const stateFile='/data/studio-state/generation.json';
let ticking=false, child=null, stopped=false, lastSync=0, attempted=null;
async function readState(){try{return JSON.parse(await readFile(stateFile,'utf8'));}catch(e){if(e.code==='ENOENT')return null;throw e;}}
async function persist(value){await writeFile(stateFile+'.tmp',JSON.stringify(value),{mode:0o600});await rename(stateFile+'.tmp',stateFile);}
async function generate(){
  return new Promise((resolve,reject)=>{
    child=spawn(process.execPath,['src/index.js'],{stdio:['ignore','inherit','inherit'],shell:false});
    child.once('error',reject);child.once('exit',(code)=>{child=null;code===0?resolve():reject(Error('Generation process failed'));});
  });
}
async function tick(){
  if(ticking||stopped)return;ticking=true;
  try{
    const local=kst(),day=local.slice(0,10);
    if(process.env.STUDIO_AUTO_GENERATE==='1'&&local.slice(11,16)>='09:00'){
      const state=await readState();
      if(state?.day===day){setGeneration({state:state.state==='running'?'interrupted':state.state,lastAttempt:state.at});}
      if(state?.day!==day&&attempted!==day&&claimMaintenance('generation')){
        const at=new Date().toISOString();attempted=day;
        try{
          await persist({day,at,state:'running'});
          setGeneration({state:'running',lastAttempt:at});
          await generate();
          await persist({day,at,state:'done'});setGeneration({state:'done',lastAttempt:at});
        }catch(e){await persist({day,at,state:'error'}).catch(()=>{});setGeneration({state:'error',lastAttempt:at});console.error('Daily generation stopped:',e.message);}
        finally{releaseMaintenance('generation');}
      }
    }
    if(Date.now()-lastSync>=10*60000&&claimMaintenance('rss_sync')){
      lastSync=Date.now();try{const count=await syncReserved(process.env.NAVER_BLOG_ID);if(count)console.log('Published reservations verified:',count);}catch{console.warn('RSS sync unavailable; Notion status unchanged.');}finally{releaseMaintenance('rss_sync');}
    }
  }catch(e){console.error('Studio scheduler:',String(e.message).slice(0,200));}finally{ticking=false;}
}
export function startScheduler(){const timer=setInterval(()=>void tick(),60000);void tick();return ()=>{stopped=true;clearInterval(timer);if(child)child.kill('SIGTERM');};}
