import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { BookOpen, ExternalLink, MapPin, Search } from "lucide-react";

type Mode = "all" | "online" | "offline";

export default function FreeEducationPage() {
  const [draft, setDraft] = useState("");
  const [region, setRegion] = useState("");
  const [mode,setMode] = useState<Mode>("all");
  const [page,setPage] = useState(1);
  const query=trpc.employmentCenter.publicFreeEducation.useQuery(
    {region,mode,page,size:10},
    {
      retry:false,
      refetchOnWindowFocus:false,
      staleTime:60_000,
      refetchInterval:(query)=>query.state.data?.refreshing?5000:60_000,
    }
  );
  const now=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  const total=query.data?.total ?? 0;
  const pages=Math.max(1,Math.ceil(total/10));
  return <section className="space-y-4 px-4 pb-24 pt-5">
    <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4">
      <div className="flex items-center gap-2 text-blue-700"><BookOpen size={20}/><h1 className="text-base font-black">무료 직무교육 찾기</h1></div>
      <p className="mt-2 text-xs leading-5 text-slate-600">사회복지 관련 공개 강좌 중 수강료가 무료로 표시된 신청 가능·예정 교육을 찾아보세요. 재료비, 수강대상 등은 운영기관에서 확인해 주세요.</p>
    </div>
    <form className="flex gap-2" onSubmit={e=>{e.preventDefault();setRegion(draft.trim());setPage(1);}}>
      <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border bg-white px-3">
        <MapPin size={17} className="shrink-0 text-blue-600"/><input aria-label="교육장 주소 검색" value={draft} onChange={e=>setDraft(e.target.value)} placeholder="지역 검색 (예: 서울특별시 도봉구)" maxLength={80} className="min-w-0 flex-1 py-3 text-sm outline-none"/>
      </label>
      <button type="submit" className="flex items-center gap-1 rounded-xl bg-blue-600 px-3 text-xs font-bold text-white"><Search size={15}/>검색</button>
    </form>
    <div className="flex flex-wrap gap-2">
      {([["all","전체"],["online","온라인"],["offline","오프라인"]] as const).map(([v,label])=><button type="button" key={v} aria-pressed={mode===v} onClick={()=>{setMode(v);setPage(1);}} className={`rounded-full border px-4 py-2 text-xs font-bold ${mode===v?"border-blue-600 bg-blue-50 text-blue-700":"border-slate-200 bg-white text-slate-600"}`}>{label}</button>)}
    </div>
    {mode==="online" && <p className="text-xs text-slate-500">온라인 전용 교육은 지역에 관계없이 표시될 수 있습니다.</p>}
    {query.isLoading&&<p className="rounded-xl bg-white p-6 text-center text-sm text-slate-500">교육정보를 확인하고 있습니다.</p>}
    {query.isError&&<div className="rounded-xl bg-white p-5 text-center"><p className="text-sm text-slate-600">교육정보를 불러오지 못했습니다.</p><button type="button" onClick={()=>query.refetch()} className="mt-3 rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white">다시 시도</button></div>}
    {query.data&&!query.data.enabled&&<p className="rounded-xl bg-white p-6 text-sm text-slate-500">서비스 준비 중입니다.</p>}
    {query.data?.enabled&&<>
      {query.data.refreshing ? (
        <div className="rounded-xl bg-blue-50 p-4 text-sm text-blue-700" role="status">
          무료 직무교육을 수집하고 있습니다.
          {query.data.sourceTotal>0&&<p className="mt-1 text-xs">{query.data.scanned.toLocaleString()} / {query.data.sourceTotal.toLocaleString()}건 확인 중</p>}
          {total>0&&<p className="mt-1 text-xs">기존 수집 강좌 {total.toLocaleString()}건 표시 중</p>}
        </div>
      ) : (
        <p className="text-xs text-slate-600">조회된 강좌 {total.toLocaleString()}건</p>
      )}
      {!query.data.refreshing&&!query.data.complete&&(
        <div className="rounded-xl bg-amber-50 p-4 text-xs text-amber-800" role="status">
          일부 교육정보 수집이 완료되지 않았습니다. 확인된 정보만 표시하며 잠시 후 자동으로 다시 확인합니다.
        </div>
      )}
      {total===0&&!query.data.refreshing&&query.data.complete&&<p className="rounded-xl bg-white p-6 text-center text-sm text-slate-500">현재 검색 조건으로 확인된 모집 강좌가 없습니다. 다른 지역이나 교육 방법을 선택해 보세요.</p>}
      {query.data.courses.map(course=><article key={course.id} className="rounded-2xl border border-slate-100 bg-white p-4">
        <div className="flex items-center gap-2"><span className="rounded-full bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700">수강료 무료</span><span className="text-xs text-slate-500">{course.applyFrom>now?"접수 예정":"접수기간 내"}</span></div>
        <h2 className="mt-2 text-sm font-black leading-6">{course.title}</h2>
        <p className="mt-1 text-xs text-blue-700">{course.provider}</p>
        <dl className="mt-3 grid grid-cols-[72px_1fr] gap-y-1.5 text-xs leading-5">
          <dt className="text-slate-500">교육방법</dt><dd>{course.method||"기관 확인"}</dd>
          <dt className="text-slate-500">교육장소</dt><dd>{[course.place,course.address].filter(Boolean).join(" · ")||"기관 확인"}</dd>
          <dt className="text-slate-500">교육대상</dt><dd>{course.audience||"기관 확인"}</dd>
          <dt className="text-slate-500">접수기간</dt><dd>{course.applyFrom} ~ {course.applyUntil}</dd>
          <dt className="text-slate-500">교육기간</dt><dd>{course.startsAt} ~ {course.endsAt}</dd>
          {course.phone&&<><dt className="text-slate-500">문의</dt><dd>{course.phone}</dd></>}
        </dl>
        {course.description&&<p className="mt-3 whitespace-pre-wrap text-xs leading-5 text-slate-600">{course.description}</p>}
        {course.site&&<a href={course.site} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-blue-700">운영기관 홈페이지 <ExternalLink size={13}/></a>}
        {course.referenceDate&&<p className="mt-2 text-[10px] text-slate-400">데이터 기준일 {course.referenceDate}</p>}
      </article>)}
      {pages>1&&<div className="flex items-center justify-center gap-3"><button type="button" disabled={page<=1} onClick={()=>setPage(p=>p-1)} className="rounded-lg border bg-white px-3 py-2 text-xs disabled:opacity-40">이전</button><span className="text-xs">{page} / {pages}</span><button type="button" disabled={page>=pages} onClick={()=>setPage(p=>p+1)} className="rounded-lg border bg-white px-3 py-2 text-xs disabled:opacity-40">다음</button></div>}
    </>}
    <p className="text-[11px] leading-5 text-slate-500">출처: 공공데이터포털 전국평생학습강좌표준데이터. 데이터 갱신 시차가 있을 수 있으며 실제 모집 여부·비용·대상·교육장소는 운영기관에 확인하세요.</p>
    <a href="https://www.data.go.kr/data/15013110/standard.do" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-blue-700">공공데이터 출처 <ExternalLink size={13}/></a>
  </section>;
}
