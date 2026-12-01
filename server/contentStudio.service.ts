import { fork, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
  mkdir,
  chmod,
  chown,
  lstat,
  realpath,
  readFile
} from "node:fs/promises";
import { resolve } from "node:path";
import { TRPCError } from "@trpc/server";

export type StudioJob = {
  id: string;
  kind: "connection" | "publish";
  contentId: string | null;
  title: string | null;
  mode: "now" | "reserved" | null;
  reservedAt: string | null;
  active: boolean;
  stage: string;
  message: string;
  promptId: string | null;
  deadline: string | null;
  startedAt: string;
  endedAt: string | null;
  uploaded: number;
  imageCount: number;
  canControl: boolean;
  loginPublicKey?: string;
};

export type StudioSnapshot = {
  account: {
    blogId: string;
    state: string;
    lastChecked: string | null;
  };
  job: StudioJob | null;
  busy: boolean;
  maintenance: string | null;
  generation: {
    enabled: boolean;
    state: string;
    lastAttempt: string | null;
  };
};
export type StudioScreen = { image: string; width: number; height: number; capturedAt: string };

type Operation = "status" | "action" | "screen";
type Reply = { id?: string; type?: string; ok?: boolean; status?: number; message?: string; result?: unknown };
type Waiter = { resolve: (result: unknown) => void; reject: (err: Error) => void; timer: ReturnType<typeof setTimeout> };
const pending = new Map<string, Waiter>();
let child: ChildProcess | null = null;
let ready = false;
let booting: Promise<void> | null = null;
let lastFailure = 0;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
const directory = resolve(process.cwd(), "content-studio");
const unavailable = () => new TRPCError({code:"PRECONDITION_FAILED",message:"클라우드 발행 엔진이 준비되지 않았습니다. Railway 로그 및 Volume 설정을 확인하세요."});

// The browser process receives only the content engine configuration, never the
// CRM database URL, session secret, R2 credentials, or payment API keys.
const allowedEnv = ["PATH","LANG","LC_ALL","TZ","PLAYWRIGHT_BROWSERS_PATH","NOTION_API_KEY","NOTION_DATABASE_ID","GEMINI_API_KEY","GEMINI_MODEL","GEMINI_FALLBACK_MODELS","CAPTURE_PUBLIC_SITE","PIXABAY_API_KEY","NAVER_BLOG_ID","NAVER_PROFILE_DIR","NAVER_CHROMIUM_SANDBOX","STUDIO_AUTO_GENERATE","STUDIO_CLOUD"];
function workerEnv(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const key of allowedEnv) if (process.env[key] !== undefined) env[key] = process.env[key];
  return {...env, NODE_ENV:"production", HOME:"/home/node", USER:"node", LOGNAME:"node", TZ:"Asia/Seoul", STUDIO_CLOUD:"1"};
}
async function verifyVolume() {
  if (process.platform !== "linux" || process.env.RAILWAY_VOLUME_MOUNT_PATH !== "/data" || process.env.NAVER_PROFILE_DIR !== "/data/naver-profile") throw Error("Expected Railway /data volume and NAVER_PROFILE_DIR=/data/naver-profile");
  const mountInfo = await readFile("/proc/self/mountinfo", "utf8");
  if (!mountInfo.split("\n").some(line => line.split(" ")[4] === "/data")) throw Error("/data is not a mounted filesystem");
  if (await realpath("/data") !== "/data") throw Error("Unsafe /data path");
  for (const path of ["/data/naver-profile", "/data/studio-state"]) {
    await mkdir(path, {recursive:true,mode:0o700});
    const info = await lstat(path);
    if (!info.isDirectory() || info.isSymbolicLink() || await realpath(path) !== path) throw Error("Unsafe studio storage path");
    if (process.getuid?.() === 0) await chown(path,1000,1000);
    await chmod(path,0o700);
  }
}
function rejectPending() {
  for (const [id, waiter] of pending) {
    clearTimeout(waiter.timer); pending.delete(id);
    waiter.reject(new TRPCError({code:"BAD_GATEWAY",message:"발행 엔진 연결이 종료되었습니다. 발행을 반복하지 말고 Notion 상태를 확인하세요."}));
  }
}
function scheduleRetry() {
  if (retryTimer || process.env.STUDIO_CLOUD !== "1") return;
  retryTimer = setTimeout(() => {retryTimer=null;startContentStudio();},60000);
  retryTimer.unref();
}
async function boot() {
  if (process.env.STUDIO_CLOUD !== "1") throw unavailable();
  if (child && ready) return;
  if (booting) return booting;
  if (child || Date.now()-lastFailure<15000) throw unavailable();
  booting=(async()=>{
    await verifyVolume();
    const proc=fork(resolve(directory,"src/cloud/ipc.js"),[],{
      cwd:directory,env:workerEnv(),execArgv:[],
      stdio:["ignore","inherit","inherit","ipc"],
      ...(process.getuid?.()===0?{uid:1000,gid:1000}:{}),
    });
    child=proc;
    await new Promise<void>((resolveReady,rejectReady)=>{
      let settled=false;
      const startup=setTimeout(()=>{if(!settled){settled=true;proc.kill("SIGTERM");rejectReady(Error("Studio startup timed out"));}},20000);
      proc.on("message",(message:unknown)=>{
        if (child!==proc || !message || typeof message!=="object") return;
        const raw=message as Reply;
        if (raw.type==="ready" && !settled) {
          settled=true;ready=true;clearTimeout(startup);resolveReady();return;
        }
        if (typeof raw.id!=="string") return;
        const waiter=pending.get(raw.id);if(!waiter)return;
        pending.delete(raw.id);clearTimeout(waiter.timer);
        if(raw.ok)waiter.resolve(raw.result);
        else waiter.reject(new TRPCError({code:raw.status===409?"CONFLICT":"BAD_GATEWAY",message:raw.status===409?String(raw.message||"작업 충돌").slice(0,250):"발행 엔진 요청 실패. 상태를 다시 확인하세요."}));
      });
      const fail=(reason:string)=>{
        if(child===proc){ready=false;child=null;lastFailure=Date.now();rejectPending();scheduleRetry();}
        if(!settled){settled=true;clearTimeout(startup);rejectReady(Error(reason));}
      };
      proc.once("exit",(code,signal)=>fail(`Studio process exited (${code??signal})`));
      proc.on("error",()=>{
        if(proc.pid===undefined){fail("Studio process could not start");return;}
        // Do not release the singleton until a spawned child actually exits.
        if(child===proc){ready=false;rejectPending();}
        if(!settled){settled=true;clearTimeout(startup);rejectReady(Error("Studio IPC failed"));}
        if(proc.exitCode===null&&proc.signalCode===null){try{proc.kill("SIGTERM");}catch{}}
      });
    });
  })().catch(err=>{lastFailure=Date.now();console.error("[ContentStudio] startup failed:",String(err?.message||"unknown").slice(0,200));scheduleRetry();throw unavailable();}).finally(()=>{booting=null;});
  return booting;
}
export function startContentStudio() {
  if(process.env.STUDIO_CLOUD!=="1")return;
  void boot().catch(()=>{});
}
async function workerRequest<T>(actor:number,operation:Operation,body?:unknown):Promise<T> {
  if(!Number.isSafeInteger(actor)||actor<=0)throw new TRPCError({code:"FORBIDDEN"});
  await boot();
  const proc=child;
  if(!proc?.connected||!ready)throw unavailable();
  if(pending.size>=32)throw new TRPCError({code:"TOO_MANY_REQUESTS",message:"발행 엔진 요청이 많습니다. 작업 상태를 확인하세요."});
  const id=randomUUID();
  return new Promise<T>((resolveRequest,rejectRequest)=>{
    const timer=setTimeout(()=>{pending.delete(id);rejectRequest(new TRPCError({code:"TIMEOUT",message:"발행 엔진 응답 지연. 요청을 반복하지 말고 작업 상태를 확인하세요."}));},25000);
    pending.set(id,{resolve:result=>resolveRequest(result as T),reject:rejectRequest,timer});
    const fail=()=>{if(pending.delete(id)){clearTimeout(timer);rejectRequest(unavailable());}};
    try{proc.send({id,actor,operation,body},err=>{if(err)fail();});}catch{fail();}
  });
}
export const studioStatus=(actor:number)=>workerRequest<StudioSnapshot>(actor,"status");
export const studioAction=(actor:number,body:unknown)=>workerRequest<StudioSnapshot>(actor,"action",body);
export const studioScreen=(actor:number,body:{jobId:string;promptId:string})=>workerRequest<StudioScreen>(actor,"screen",body);
