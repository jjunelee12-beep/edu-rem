// One private child process inside edu-crm-api, not an HTTP server.
// The parent has already authenticated the superhost and checked SaaS unlock.
import { action, screen, snapshot, shutdown } from './publisher.js';
import { startScheduler, startManualGeneration } from './scheduler.js';
if (typeof process.send !== 'function' || !process.connected || process.env.STUDIO_CLOUD !== '1') throw Error('Content Studio must start from CRM IPC');
const reply = (data) => { if(process.connected) {try{process.send(data,()=>{});}catch{}} };
let stopping=false;
const stopScheduler=startScheduler();
process.on('message', async (request)=>{
  if(stopping||!request||typeof request!=='object')return;
  const {id,actor,operation,body}=request;
  if(typeof id!=='string'||!Number.isSafeInteger(actor)||actor<=0)return;
  try{
    let result;
    if(operation==='status')result=snapshot(actor);
    else if(operation==='action'&&body?.type==='generate'){startManualGeneration();result=snapshot(actor);}
    else if(operation==='action')result=await action(actor,body);
    else if(operation==='screen')result=await screen(actor,body);
    else throw Error('Unknown operation');
    reply({id,ok:true,result});
  }catch(e){
    const status=e?.status===409?409:400;
    reply({id,ok:false,status,message:status===409?String(e.message).slice(0,250):'요청 처리 실패'});
  }
});
async function stop(){if(stopping)return;stopping=true;stopScheduler();try{await shutdown();}finally{process.exit(0);}}
process.on('disconnect',()=>void stop());
process.on('SIGTERM',()=>void stop());
process.on('SIGINT',()=>void stop());
reply({type:'ready'});
console.log('[ContentStudio] IPC engine ready');
