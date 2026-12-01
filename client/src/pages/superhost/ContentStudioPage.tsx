import { useEffect, useMemo, useRef, useState } from "react";
import { Sparkles, RefreshCw, ExternalLink, CalendarClock, CheckCircle2, AlertCircle, FileText, Clock, Monitor, CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import SaasAdminGuard from "@/components/saas/SaasAdminGuard";

const PENDING="원고 완료 · 검토 필요";
const kst=(time=Date.now())=>new Date(time+9*3600000).toISOString().slice(0,16);
const fmt=(value?:string|null)=>{
  if(!value)return "-";
  if(/^\d{4}-\d{2}-\d{2}$/.test(value))return value.replace(/-/g,".");
  const date=new Date(value);
  return Number.isFinite(date.getTime())?date.toLocaleString("ko-KR",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit"}):"-";
};
const dayOf=(value?:string|null)=>value?(value.length===10?value:Number.isFinite(Date.parse(value))?kst(Date.parse(value)).slice(0,10):""):"";
const labels:Record<string,string>={unknown:"로그인 미확인",connected:"로그인 확인 완료",login_required:"재로그인 필요",error:"연결 오류"};
const generationLabels:Record<string,string>={idle:"대기",running:"원고 생성 중",done:"오늘 작업 종료",error:"생성 실패",interrupted:"중단 확인 필요"};
const statusLabel=(status:string)=>status===PENDING?"미발행":status||"상태 없음";
const badgeClass=(status:string)=>status==="발행 완료"?"border-emerald-200 bg-emerald-50 text-emerald-700":status==="예약 완료"?"border-blue-200 bg-blue-50 text-blue-700":["실패","발행 결과 확인 필요"].includes(status)?"border-red-200 bg-red-50 text-red-700":["발행 처리 중","생성 중"].includes(status)?"border-amber-200 bg-amber-50 text-amber-700":"";
const field="h-10 w-full rounded-lg border bg-background px-3 text-sm";
const filters=["전체","미발행","예약 완료","발행 완료","처리 중","오류 및 확인 필요","발행 제외"];
function matches(status:string,filter:string){return filter==="전체"||statusLabel(status)===filter||(filter==="처리 중"&&["생성 중","발행 처리 중"].includes(status))||(filter==="오류 및 확인 필요"&&["실패","발행 결과 확인 필요"].includes(status));}

type CalendarItem={id:string;title:string;status:string;reservedAt:string|null;publishedAt:string|null};
function Calendar({items}:{items:CalendarItem[]}){
  const [month,setMonth]=useState(kst().slice(0,7));
  const [year,m]=month.split("-").map(Number);
  const offset=new Date(Date.UTC(year,m-1,1)).getUTCDay();
  const count=new Date(Date.UTC(year,m,0)).getUTCDate();
  const entries=useMemo(()=>items.flatMap(i=>i.status==="발행 완료"&&i.publishedAt?[{...i,date:dayOf(i.publishedAt)}]:i.status==="예약 완료"&&i.reservedAt?[{...i,date:dayOf(i.reservedAt)}]:[]),[items]);
  function move(n:number){setMonth(new Date(Date.UTC(year,m-1+n,1)).toISOString().slice(0,7));}
  return <Card className="rounded-2xl"><CardContent className="space-y-4 p-4 md:p-6">
    <div className="flex items-center justify-between"><Button size="icon" variant="outline" onClick={()=>move(-1)} aria-label="이전 달"><ChevronLeft className="h-4 w-4"/></Button><h2 className="font-semibold">{year}년 {m}월 발행 일정</h2><Button size="icon" variant="outline" onClick={()=>move(1)} aria-label="다음 달"><ChevronRight className="h-4 w-4"/></Button></div>
    <div className="grid grid-cols-7 gap-1">{["일","월","화","수","목","금","토"].map(d=><div key={d} className="p-1 text-center text-xs text-muted-foreground">{d}</div>)}
      {Array.from({length:Math.ceil((offset+count)/7)*7},(_,i)=>{const d=i-offset+1;if(d<1||d>count)return <div key={i}/>;const date=`${month}-${String(d).padStart(2,"0")}`;const rows=entries.filter(x=>x.date===date);return <div key={i} className="min-h-16 min-w-0 rounded-md border p-1 md:min-h-24 md:p-2"><div className={`mb-1 text-xs ${date===dayOf(kst().slice(0,10))?"font-bold text-primary":""}`}>{d}</div>{rows.slice(0,3).map(row=><div key={row.id} title={row.title} className={`mb-1 truncate rounded px-1 text-[10px] md:text-xs ${row.status==="발행 완료"?"bg-emerald-100 text-emerald-800":"bg-blue-100 text-blue-800"}`}>{row.status==="예약 완료"?"예약":"발행"} · {row.title}</div>)}{rows.length>3&&<div className="text-[10px] text-muted-foreground">+{rows.length-3}건</div>}</div>})}
    </div><p className="text-xs text-muted-foreground">예약 시간이 지난 게시글도 실제 발행을 확인하기 전까지 예약 완료로 표시합니다.</p>
  </CardContent></Card>;
}
function ContentStudioContent(){
  const utils=trpc.useUtils();
  const [filter,setFilter]=useState("전체"),[search,setSearch]=useState("");
  const [calendar,setCalendar]=useState(false),[error,setError]=useState("");
  const [sending,setSending]=useState(false);
  const sendLock=useRef(false);
  const [target,setTarget]=useState<{id:string;title:string;mode:"now"|"reserved"}|null>(null);
  const [date,setDate]=useState(kst().slice(0,10)),[hour,setHour]=useState("09"),[minute,setMinute]=useState("00");
  const [reconcile,setReconcile]=useState<{id:string;title:string}|null>(null);
  const [result,setResult]=useState<"published"|"reserved"|"not_published">("published");
  const [confirmed,setConfirmed]=useState(false),[postLink,setPostLink]=useState(""),[publishedAt,setPublishedAt]=useState("");
  const inputRef=useRef<HTMLInputElement>(null);
  const [screen,setScreen]=useState<{key:string;image:string;width:number;height:number}|null>(null);
  const [screenError,setScreenError]=useState("");
  const list=trpc.contentStudio.list.useQuery(undefined,{retry:false,staleTime:30000,refetchOnWindowFocus:true,refetchInterval:60000});
  const status=trpc.contentStudio.cloudStatus.useQuery(undefined,{retry:false,refetchInterval:3000,refetchOnWindowFocus:true});
  const data=list.data, worker=status.data, job=worker?.job;
  const ready=!!worker&&!status.isError&&!worker.busy&&!sending;
  const items=data?.items??[];
  const visible=items.filter(i=>matches(i.status,filter)&&`${i.title} ${i.category}`.toLowerCase().includes(search.trim().toLowerCase()));
  const promptId=job?.active&&job.canControl?job.promptId:null;
  const jobId=job?.id;
  const promptKey=promptId&&jobId?`${jobId}:${promptId}`:null;
  const clientRef=useRef(utils.client);
  const client=clientRef.current;
  type Action=Parameters<typeof client.contentStudio.cloudAction.mutate>[0];
  async function send(action:Action){
    if(sendLock.current)return false;
    sendLock.current=true;setSending(true);setError("");
    try{
      const next=await client.contentStudio.cloudAction.mutate(action);
      utils.contentStudio.cloudStatus.setData(undefined,next);
      if(["exclude","restore","reconcile"].includes(action.type))void list.refetch();
      return true;
    }catch(e){setError(e instanceof Error?e.message:"발행 서비스 요청에 실패했습니다.");return false;}
    finally{sendLock.current=false;setSending(false);}
  }
  async function sendLoginText(value:string){
    if(!jobId||!promptId||!job?.loginPublicKey||!value||sendLock.current)return;
    try {
      const bytes=new TextEncoder().encode(value);
      if(bytes.length>180){setError("한 번에 180바이트 이하의 내용을 입력하세요.");return;}
      const spki=Uint8Array.from(atob(job.loginPublicKey),c=>c.charCodeAt(0));
      const key=await crypto.subtle.importKey("spki",spki,{name:"RSA-OAEP",hash:"SHA-256"},false,["encrypt"]);
      const encrypted=await crypto.subtle.encrypt({name:"RSA-OAEP"},key,bytes);
      bytes.fill(0);
      const ciphertext=btoa(String.fromCharCode(...new Uint8Array(encrypted)));
      await send({type:"input",jobId,promptId,inputType:"text",ciphertext});
    } catch {setError("로그인 입력 암호화에 실패했습니다. HTTPS 접속 및 작업 상태를 확인하세요.");}
  }
  useEffect(()=>{setConfirmed(false);setPostLink("");setPublishedAt("");setScreen(null);setScreenError("");if(inputRef.current)inputRef.current.value="";},[promptKey]);
  // A remote frame is held only in component memory, not browser storage or CRM DB.
  useEffect(()=>{
    if(!promptKey||!jobId||!promptId||!job?.stage||!["login","approval","verify_result"].includes(job.stage))return;
    let cancelled=false;let timer:ReturnType<typeof setTimeout>|undefined;
    const refresh=async()=>{
      try{const image=await client.contentStudio.cloudScreen.mutate({jobId,promptId});if(!cancelled){setScreen({key:promptKey,...image});setScreenError("");}}
      catch{if(!cancelled)setScreenError("원격 화면을 불러오지 못했습니다. 작업 상태를 확인하세요.");}
      if(!cancelled)timer=setTimeout(()=>void refresh(),1500);
    };
    void refresh();return()=>{cancelled=true;if(timer)clearTimeout(timer);};
  },[client,jobId,promptId,promptKey,job?.stage]);
  useEffect(()=>{if(job?.endedAt)void list.refetch();},[job?.endedAt]);
  function openPublish(id:string,title:string,mode:"now"|"reserved"){
    setTarget({id,title,mode});setError("");setHour("09");setMinute("00");
    setDate(kst().slice(11,16)>="09:00"?kst(Date.now()+86400000).slice(0,10):kst().slice(0,10));
  }
  function openReconcile(id:string,title:string){setReconcile({id,title});setResult("published");setConfirmed(false);setPostLink("");setPublishedAt("");setError("");}
  async function startPublish(){if(!target||!ready)return;const reservedAt=target.mode==="reserved"?`${date}T${hour}:${minute}`:null;if(await send({type:"start",contentId:target.id,mode:target.mode,reservedAt}))setTarget(null);}
  const activeScreen=screen?.key===promptKey?screen:null;
  const ownerPrompt=jobId&&promptId?{jobId,promptId}:null;
  const account=worker?.account;
  const today=kst().slice(0,10), missing=data&&!items.some(i=>dayOf(i.workDate)===today)&&kst().slice(11,16)>="09:00";
  const [curYear,curMonth]=today.split("-").map(Number);
  const maxDate=new Date(Date.UTC(curYear,curMonth+1,0)).toISOString().slice(0,10);
  const stats=[{name:"미발행",n:data?.summary.pending,icon:FileText},{name:"예약 완료",n:data?.summary.reserved,icon:CalendarClock},{name:"발행 완료",n:data?.summary.published,icon:CheckCircle2},{name:"오류 및 확인 필요",n:data?.summary.failed,icon:AlertCircle}];
  return <div className="space-y-5 p-4 md:p-6">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight"><Sparkles className="h-6 w-6 text-primary"/> WITHWAVE AI Content Studio</h1><p className="mt-1 text-sm text-muted-foreground">Notion 콘텐츠 조회 및 클라우드 네이버 발행</p></div><div className="flex gap-2"><Button variant="outline" onClick={()=>setCalendar(v=>!v)}><CalendarDays className="mr-2 h-4 w-4"/>{calendar?"캘린더 닫기":"발행 캘린더"}</Button><Button variant="outline" onClick={()=>{void list.refetch();void status.refetch();}}><RefreshCw className={`mr-2 h-4 w-4 ${list.isFetching?"animate-spin":""}`}/>새로고침</Button></div></header>
    <div className="grid gap-3 md:grid-cols-3">
      <Card className="rounded-2xl"><CardContent className="space-y-3 p-4"><div className="flex items-center gap-2"><Monitor className="h-5 w-5 text-primary"/><h2 className="font-semibold">네이버 계정 연결</h2></div><div className="text-sm"><Badge variant="outline" className={account?.state==="connected"?"border-emerald-200 text-emerald-700":""}>{status.isError?"발행 엔진 연결 오류":labels[account?.state??"unknown"]??"미확인"}</Badge><span className="ml-2">{account?.blogId??"-"}</span></div><p className="text-xs text-muted-foreground">마지막 확인: {fmt(account?.lastChecked)} · 확인 시점의 상태이며 로그인 만료 가능</p><div className="flex flex-wrap gap-2"><Button size="sm" disabled={!ready} onClick={()=>void send({type:"connect"})}>계정 연결 / 재로그인</Button><Button variant="outline" size="sm" disabled={!ready} onClick={()=>void send({type:"check"})}>상태 확인</Button><Button variant="outline" size="sm" disabled={!ready} onClick={()=>{if(window.confirm("서버에 저장된 네이버 브라우저 프로필을 삭제합니다. 계속할까요?"))void send({type:"disconnect"});}}>연결 해제</Button></div></CardContent></Card>
      <Card className="rounded-2xl"><CardContent className="space-y-3 p-4"><h2 className="font-semibold">Notion 연결</h2><Badge variant="outline" className={!list.isError&&data?"border-emerald-200 text-emerald-700":""}>{list.isError?"조회 오류":data?"연결 정상":"조회 중"}</Badge><div className="text-sm">콘텐츠 {data?.summary.total??"-"}건 · AI 토큰 {data?.summary.totalTokens?.toLocaleString()??"-"}</div><p className="text-xs text-muted-foreground">최근 동기화: {fmt(data?.syncedAt)}</p></CardContent></Card>
      <Card className="rounded-2xl"><CardContent className="space-y-3 p-4"><h2 className="font-semibold">원고 자동 생성</h2><Badge variant="outline">{worker?worker.generation.enabled?"매일 오전 9시 (KST)":"자동 생성 꺼짐":"상태 미확인"}</Badge><div className="text-sm">{worker?generationLabels[worker.generation.state]??worker.generation.state:"-"}</div><p className="text-xs text-muted-foreground">최근 실행: {fmt(worker?.generation.lastAttempt)} · 관리자 확인 후 발행</p>{missing&&<p className="text-xs text-amber-600">오늘 생성된 원고가 없습니다. 자동 생성 상태를 확인하세요.</p>}</CardContent></Card>
    </div>
    {status.isError&&<div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{status.error?.message} · Notion 목록은 독립적으로 조회됩니다.</div>}
    {error&&<div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
    {worker?.maintenance&&<div className="rounded-xl border p-3 text-sm">서버 작업 중: {worker.maintenance==="generation"?"AI 원고 생성":worker.maintenance==="rss_sync"?"예약 발행 상태 확인":"상태 관리"}</div>}
    {job&&<Card className="rounded-2xl"><CardContent className="space-y-4 p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">{job.kind==="connection"?"네이버 연결 작업":"발행 작업"}</h2><Badge variant="outline">{job.active?"진행 중":job.stage==="done"?"완료":job.stage==="cancelled"?"취소":"확인 필요"}</Badge></div>
      {job.title&&<p className="font-medium">{job.title}</p>}
      {job.reservedAt&&<p className="text-sm text-muted-foreground">예약: {job.reservedAt.replace("T"," ")} (KST)</p>}
      <p className="text-sm" aria-live="polite">{job.message}</p>
      {job.imageCount>0&&<div><div className="mb-1 text-xs text-muted-foreground">이미지 {job.uploaded}/{job.imageCount}</div><div className="h-2 rounded-full bg-muted"><div className="h-2 rounded-full bg-primary transition-all" style={{width:`${Math.min(100,job.uploaded/job.imageCount*100)}%`}}/></div></div>}
      {job.active&&!job.canControl&&<p className="text-xs text-muted-foreground">다른 관리자가 실행한 작업입니다. 해당 관리자만 승인할 수 있습니다.</p>}
      {ownerPrompt&&<div className="space-y-3 border-t pt-4">
        <p className="text-xs text-muted-foreground">승인 대기 만료: {fmt(job.deadline)} · 로그인 화면은 서버에서 실행되며 로그인 입력은 암호화하여 전달하며 아이디·비밀번호를 별도로 저장하지 않습니다.</p>
        {activeScreen?<div className="overflow-hidden rounded-lg border bg-muted"><img src={`data:image/jpeg;base64,${activeScreen.image}`} alt="네이버 원격 브라우저 화면" draggable={false} className={`block w-full select-none ${job.stage==="login"?"cursor-crosshair":""}`} onClick={e=>{if(job.stage!=="login"||sending)return;const rect=e.currentTarget.getBoundingClientRect();const x=Math.min(1599,Math.max(0,(e.clientX-rect.left)/rect.width*activeScreen.width));const y=Math.min(999,Math.max(0,(e.clientY-rect.top)/rect.height*activeScreen.height));void send({type:"input",...ownerPrompt,inputType:"click",x,y});}}/></div>:<div className="rounded-lg border p-5 text-center text-sm text-muted-foreground">{screenError||"서버 브라우저 화면을 불러오는 중입니다."}</div>}
        <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={sending} onClick={()=>void send({type:"input",...ownerPrompt,inputType:"scroll",dy:-550})}>화면 위로</Button><Button size="sm" variant="outline" disabled={sending} onClick={()=>void send({type:"input",...ownerPrompt,inputType:"scroll",dy:550})}>화면 아래로</Button>{account?.blogId&&<a className="inline-flex items-center px-2 text-sm underline" href={`https://blog.naver.com/${encodeURIComponent(account.blogId)}`} target="_blank" rel="noopener noreferrer">내 네이버 블로그 열기 <ExternalLink className="ml-1 h-3 w-3"/></a>}</div>
        {job.stage==="login"&&<div className="space-y-3 rounded-xl border p-3"><p className="text-sm">원격 화면에서 아이디 또는 비밀번호 입력 칸을 클릭하고, 아래 입력란에 내용을 입력한 뒤 전송하세요. CAPTCHA·추가 인증은 화면을 보며 직접 처리합니다.</p><form className="flex gap-2" onSubmit={e=>{e.preventDefault();const value=inputRef.current?.value??"";if(inputRef.current)inputRef.current.value="";if(value)void sendLoginText(value);}}><input ref={inputRef} type="password" aria-label="네이버 원격 입력" autoComplete="off" placeholder="선택된 입력 칸에 전송" maxLength={180} className={field}/><Button type="submit" disabled={sending}>전송</Button></form><div className="flex flex-wrap gap-2">{(["Tab","Shift+Tab","Enter","Backspace","ControlOrMeta+A"] as const).map(key=><Button key={key} size="sm" variant="outline" disabled={sending} onClick={()=>void send({type:"input",...ownerPrompt,inputType:"key",key})}>{key==="ControlOrMeta+A"?"전체 선택":key}</Button>)}</div><Button disabled={sending} onClick={()=>void send({type:"check_login",...ownerPrompt})}>로그인 완료 · 연결 확인</Button></div>}
        {job.stage==="approval"&&<div className="space-y-3 rounded-xl border p-3"><label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>원고와 이미지, 공개 범위, 카테고리 및 발행 시간 설정을 확인했습니다.</label><Button disabled={!confirmed||sending} onClick={()=>void send({type:"approve",...ownerPrompt})}>최종 {job.mode==="reserved"?"예약":"발행"} 승인</Button></div>}
        {job.stage==="verify_result"&&<div className="space-y-3 rounded-xl border p-3"><p className="text-sm">{job.mode==="reserved"?"실제 네이버 예약 목록에서 제목과 예약 시간 일치를 확인하세요.":"실제 게시글을 확인한 후 주소와 실제 발행 시간을 입력하세요."}</p>{job.mode==="now"&&<><input className={field} value={postLink} onChange={e=>setPostLink(e.target.value)} placeholder="https://blog.naver.com/..." aria-label="실제 게시글 주소"/><label className="block text-xs">실제 발행 시간 (KST)<input className={`${field} mt-1`} type="datetime-local" value={publishedAt} onChange={e=>setPublishedAt(e.target.value)}/></label></>}<label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>실제 네이버 결과를 직접 확인했습니다.</label><Button disabled={sending||!confirmed||(job.mode==="now"&&(!postLink||!publishedAt))} onClick={()=>void send({type:"confirm_result",...ownerPrompt,confirmed:true,url:postLink||undefined,publishedAt:publishedAt||undefined})}>{job.mode==="reserved"?"예약 완료 기록":"발행 완료 기록"}</Button></div>}
        <Button variant="outline" disabled={sending} onClick={()=>{if(window.confirm(job.stage==="verify_result"?"발행 결과를 확정하지 않고 확인 필요 상태로 종료합니다.":"현재 작업을 취소할까요?"))void send({type:"cancel",...ownerPrompt});}}>{job.stage==="verify_result"?"확인 필요로 종료":"작업 취소"}</Button>
      </div>}
    </CardContent></Card>}
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{stats.map(s=><button key={s.name} onClick={()=>setFilter(s.name)} className={`rounded-2xl border bg-card p-4 text-left ${filter===s.name?"ring-2 ring-primary/30":""}`}><div className="flex items-center gap-2 text-sm text-muted-foreground"><s.icon className="h-4 w-4"/>{s.name}</div><div className="mt-2 text-2xl font-bold">{s.n??"-"}</div></button>)}</div>
    {calendar&&<Calendar items={items}/>}
    <Card className="rounded-2xl"><CardContent className="space-y-4 p-4 md:p-6"><div className="flex items-center justify-between"><h2 className="text-lg font-semibold">콘텐츠 목록</h2><span className="text-sm text-muted-foreground">{visible.length}건</span></div><div className="flex flex-wrap gap-2">{filters.map(f=><Button key={f} size="sm" variant={filter===f?"default":"outline"} onClick={()=>setFilter(f)}>{f}</Button>)}</div><input className={field} value={search} onChange={e=>setSearch(e.target.value)} placeholder="제목 또는 카테고리 검색"/>{data?.truncated&&<p className="text-xs text-amber-600">최근 최대 500건 표시</p>}
      {list.isLoading?<p className="py-8 text-center text-sm text-muted-foreground">Notion 원고 조회 중...</p>:list.isError?<p className="rounded-xl border p-4 text-sm text-red-600">{list.error.message}</p>:visible.length===0?<p className="py-8 text-center text-sm text-muted-foreground">해당 콘텐츠가 없습니다.</p>:visible.map(item=><div key={item.id} className="flex flex-col gap-3 rounded-xl border p-4 lg:flex-row lg:items-center lg:justify-between"><div className="min-w-0 flex-1 space-y-2"><div className="flex flex-wrap items-center gap-2"><Badge variant="outline" className={badgeClass(item.status)}>{statusLabel(item.status)}</Badge><span className="text-xs text-muted-foreground">{item.category||"미분류"}</span></div><h3 className="font-semibold">{item.title}</h3><p className="text-xs text-muted-foreground">생성일 {fmt(item.workDate)} · AI 토큰 {item.aiTokens.toLocaleString()}</p>{item.reservedAt&&<p className="text-sm text-blue-600">예약일 {fmt(item.reservedAt)}</p>}{item.publishedAt&&<p className="text-sm text-emerald-600">발행일 {fmt(item.publishedAt)}</p>}{item.status==="예약 완료"&&item.reservedAt&&Date.parse(item.reservedAt)<=Date.now()&&<p className="text-xs text-amber-600">예약 시간이 지났습니다. 실제 게시 여부 확인 중 / 수동 확인 필요</p>}{item.error&&<p className="rounded-lg bg-red-50 p-2 text-xs text-red-700">{item.error}</p>}</div><div className="flex flex-wrap gap-2">{item.notionUrl&&<a href={item.notionUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center rounded-md border px-3 text-sm"><ExternalLink className="mr-1 h-4 w-4"/>원고 확인</a>}{item.naverUrl&&<a href={item.naverUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center rounded-md border px-3 text-sm">블로그 확인</a>}{item.status===PENDING&&<><Button size="sm" variant="outline" disabled={!ready} onClick={()=>openPublish(item.id,item.title,"reserved")}><Clock className="mr-1 h-4 w-4"/>예약 발행</Button><Button size="sm" disabled={!ready} onClick={()=>openPublish(item.id,item.title,"now")}>지금 발행</Button><Button size="sm" variant="ghost" disabled={!ready} onClick={()=>{if(window.confirm("이 원고를 발행 대상에서 제외할까요?"))void send({type:"exclude",contentId:item.id});}}>제외</Button></>}{item.status==="발행 제외"&&<Button size="sm" variant="outline" disabled={!ready} onClick={()=>void send({type:"restore",contentId:item.id})}>미발행으로 복원</Button>}{["예약 완료","발행 처리 중","발행 결과 확인 필요"].includes(item.status)&&<Button size="sm" variant="outline" disabled={!ready} onClick={()=>openReconcile(item.id,item.title)}>결과 확인 / 복구</Button>}</div></div>)}
    </CardContent></Card>
    <p className="text-center text-xs text-muted-foreground">Notion은 원고 및 발행 상태의 저장소입니다. CRM에 신규 콘텐츠 테이블을 추가하지 않습니다.</p>
    {target&&<div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"><div role="dialog" aria-modal="true" aria-label="발행 설정" className="w-full max-w-md space-y-4 rounded-2xl border bg-background p-5 shadow-xl"><h2 className="text-xl font-bold">{target.mode==="reserved"?"예약 발행":"지금 발행"}</h2><div className="rounded-lg border p-3 font-medium">{target.title}</div>{target.mode==="reserved"&&<><label className="block text-sm">발행 날짜 (KST)<input type="date" className={`${field} mt-1`} min={today} max={maxDate} value={date} onChange={e=>setDate(e.target.value)}/></label><div className="grid grid-cols-2 gap-2"><select className={field} value={hour} aria-label="예약 시" onChange={e=>setHour(e.target.value)}>{Array.from({length:24},(_,i)=>String(i).padStart(2,"0")).map(v=><option key={v} value={v}>{v}시</option>)}</select><select className={field} value={minute} aria-label="예약 분" onChange={e=>setMinute(e.target.value)}>{["00","10","20","30","40","50"].map(v=><option key={v} value={v}>{v}분</option>)}</select></div><p className="text-xs text-muted-foreground">이번 달 또는 다음 달, 10분 단위 예약</p></>}<p className="text-sm text-muted-foreground">Railway에서 자동 작성하고, 최종 승인 전에는 발행하지 않습니다.</p>{error&&<p className="text-sm text-red-600">{error}</p>}<div className="flex gap-2"><Button variant="outline" className="flex-1" disabled={sending} onClick={()=>setTarget(null)}>닫기</Button><Button className="flex-1" disabled={!ready||(target.mode==="reserved"&&(!date||`${date}T${hour}:${minute}`<=kst()))} onClick={()=>void startPublish()}>자동 작성 시작</Button></div></div></div>}
    {reconcile&&<div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"><div role="dialog" aria-modal="true" aria-label="발행 결과 확인" className="w-full max-w-md space-y-4 rounded-2xl border bg-background p-5 shadow-xl"><h2 className="text-xl font-bold">발행 결과 확인</h2><p className="font-medium">{reconcile.title}</p><select className={field} value={result} onChange={e=>{setResult(e.target.value as typeof result);setConfirmed(false);}}><option value="published">실제 발행 완료</option><option value="reserved">예약 등록 확인</option><option value="not_published">게시 및 예약 모두 없음 (재발행 허용)</option></select>{result==="published"&&<><input className={field} value={postLink} onChange={e=>setPostLink(e.target.value)} placeholder="실제 네이버 게시글 주소"/><label className="block text-xs">실제 발행 시간 (KST)<input className={`${field} mt-1`} type="datetime-local" value={publishedAt} onChange={e=>setPublishedAt(e.target.value)}/></label></>}<label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>{result==="not_published"?"네이버 게시글과 예약 목록에 해당 원고가 모두 없음을 확인했습니다.":"네이버에서 실제 결과를 확인했습니다."}</label>{error&&<p className="text-sm text-red-600">{error}</p>}<div className="flex gap-2"><Button variant="outline" className="flex-1" disabled={sending} onClick={()=>setReconcile(null)}>취소</Button><Button className="flex-1" disabled={!ready||!confirmed||(result==="published"&&(!postLink||!publishedAt))} onClick={async()=>{if(await send({type:"reconcile",contentId:reconcile.id,result,confirmed:true,url:postLink||undefined,publishedAt:publishedAt||undefined}))setReconcile(null);}}>확인 결과 저장</Button></div></div></div>}
  </div>;
}
export default function ContentStudioPage(){return <SaasAdminGuard><ContentStudioContent/></SaasAdminGuard>;}