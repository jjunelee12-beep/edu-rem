import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { action, screen, snapshot, shutdown } from './publisher.js';
import { startScheduler } from './scheduler.js';
const secret=process.env.CONTENT_STUDIO_WORKER_SECRET?.trim();
if(!secret||!/^[a-f0-9]{64}$/.test(secret))throw Error('CONTENT_STUDIO_WORKER_SECRET must be 64 hexadecimal characters');
const port=Number(process.env.PORT||8080);
if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid PORT');
function authorized(req){const actual=Buffer.from(req.headers.authorization||'');const expected=Buffer.from('Bearer '+secret);return actual.length===expected.length&&timingSafeEqual(actual,expected);}
function send(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));}
async function readBody(req){const chunks=[];let total=0;for await(const chunk of req){total+=chunk.length;if(total>16384)throw Object.assign(Error('Request too large'),{status:413});chunks.push(chunk);}try{return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw Object.assign(Error('Invalid JSON'),{status:400});}}
const server=createServer(async(req,res)=>{
  try{
    if(req.method==='GET'&&req.url==='/health'){send(res,200,{ok:true});return;}
    if(!authorized(req)){send(res,401,{message:'Unauthorized'});return;}
    const actor=Number(req.headers['x-studio-actor']);
    if(!Number.isSafeInteger(actor)||actor<=0){send(res,400,{message:'Invalid actor'});return;}
    if(req.method==='GET'&&req.url==='/v1/status'){send(res,200,snapshot(actor));return;}
    if(req.method==='POST'&&req.url==='/v1/action'){const data=await readBody(req);send(res,200,await action(actor,data));return;}
    if(req.method==='POST'&&req.url==='/v1/screen'){const data=await readBody(req);send(res,200,await screen(actor,data));return;}
    send(res,404,{message:'Not found'});
  }catch(e){
    // Do not log request bodies or login keystrokes. Do not expose arbitrary Playwright traces.
    const safe=Number.isInteger(e.status)?e.status:400;
    send(res,safe,{message:safe===409?e.message:'요청 처리에 실패했습니다. 작업 상태를 다시 확인하세요.'});
  }
});
server.requestTimeout=30000;server.headersTimeout=10000;
server.listen(port,'::',()=>console.log('Content Studio worker listening on private network:',port));
const stop=startScheduler();
let stopping=false;
async function stopAll(){if(stopping)return;stopping=true;stop();server.close();await shutdown();process.exit(0);}
process.on('SIGTERM',()=>void stopAll());process.on('SIGINT',()=>void stopAll());
