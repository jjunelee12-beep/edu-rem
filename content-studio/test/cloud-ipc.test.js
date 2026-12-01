import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, copyFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fork } from 'node:child_process';
import { once } from 'node:events';

// Exercise the actual IPC entrypoint using fake publisher/scheduler modules.
// No Notion account, browser, credentials, or network calls are used here.
test('same-container IPC: handshake, actor forwarding, action, error, shutdown', {timeout:10000}, async () => {
  const dir=await mkdtemp(join(tmpdir(),'studio-ipc-test-'));
  let child;
  try {
    await writeFile(join(dir,'package.json'),'{"type":"module"}');
    await copyFile(new URL('../src/cloud/ipc.js',import.meta.url),join(dir,'ipc.js'));
    await writeFile(join(dir,'publisher.js'),`export const snapshot=actor=>({actor});export const action=async(actor,data)=>{if(data.type==='bad')throw Object.assign(Error('conflict'),{status:409});return {actor,type:data.type};};export const screen=async(actor,data)=>({actor,jobId:data.jobId});export const shutdown=async()=>{};`);
    await writeFile(join(dir,'scheduler.js'),'export const startScheduler=()=>()=>{};');
    child=fork(join(dir,'ipc.js'),[],{cwd:dir,env:{PATH:process.env.PATH,STUDIO_CLOUD:'1'},stdio:['ignore','ignore','ignore','ipc']});
    const [ready]=await once(child,'message');assert.deepEqual(ready,{type:'ready'});
    async function req(id,operation,body){const response=once(child,'message');child.send({id,operation,actor:42,body});return (await response)[0];}
    assert.deepEqual(await req('a','status'),{id:'a',ok:true,result:{actor:42}});
    assert.deepEqual(await req('b','action',{type:'connect'}),{id:'b',ok:true,result:{actor:42,type:'connect'}});
    assert.deepEqual(await req('c','screen',{jobId:'job-1'}),{id:'c',ok:true,result:{actor:42,jobId:'job-1'}});
    assert.deepEqual(await req('d','action',{type:'bad'}),{id:'d',ok:false,status:409,message:'conflict'});
    const exited=once(child,'exit');child.disconnect();assert.deepEqual(await exited,[0,null]);
  } finally {
    if(child && child.exitCode===null && child.signalCode===null)child.kill('SIGKILL');
    await rm(dir,{recursive:true,force:true});
  }
});
