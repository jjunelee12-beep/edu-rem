import {presentation} from './articleLayout.js';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function renderPreview(d,files,category,context){
 const blocks=presentation(d,files.length,category,context);
 const runs=rs=>rs.map(r=>r.bold?`<strong>${esc(r.text)}</strong>`:esc(r.text)).join('');
 let html='',list=false;
 for(const b of blocks){
  if(b.type!=='bullet'&&list){html+='</ul>';list=false;}
  if(b.type==='bullet'){if(!list){html+='<ul class="checklist">';list=true;}html+=`<li>${runs(b.runs)}</li>`;}
  else if(b.type==='image')html+=`<figure><img alt="${esc(b.alt)}" src="${esc(files[b.index].split(/[\\/]/).pop())}"></figure>`;
  else if(b.type==='heading')html+=`<h2>${runs(b.runs)}</h2>`;
  else if(b.type==='link')html+=`<a class="cta" href="${esc(b.runs[0].url)}"><span>관련 서비스</span><strong>${esc(b.runs[0].text)} →</strong><small>${esc(new URL(b.runs[0].url).hostname)}</small></a>`;
  else if(b.type==='tags')html+=`<p class="tags">${runs(b.runs)}</p>`;
  else html+=`<p class="${b.align==='center'?'intro':'prose'}">${runs(b.runs)}</p>`;
 }
 if(list)html+='</ul>';
 return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(d.title)}</title><style>*{box-sizing:border-box}body{margin:0;background:#fff;font:17px/1.85 'Malgun Gothic','Noto Sans CJK KR',sans-serif;color:#26343e}article{max-width:670px;margin:auto;padding:30px 24px 60px;word-break:keep-all;overflow-wrap:break-word}header{text-align:center;margin:0 0 28px}h1{font-size:28px;line-height:1.4;letter-spacing:-.8px;margin:15px 0}header small{font-size:12px;color:#62717d}h2{font-size:22px;line-height:1.5;margin:44px 0 24px;padding:20px 0 0;text-align:center;border-top:1px solid #dce5ec;color:#164f75;letter-spacing:-.4px}figure{margin:25px 0 28px}img{display:block;width:100%;height:auto;border-radius:9px}p{margin:0 0 22px}.intro{text-align:center;line-height:1.9}.prose{text-align:left}.prose strong,.intro strong{font-weight:750;color:#164f75}.checklist{list-style:none;margin:18px 0 25px;padding:18px 18px 18px 34px;background:#f3f7fa;border-left:3px solid #367aa1;border-radius:0 8px 8px 0}.checklist li{position:relative;margin:0 0 11px;padding-left:3px;line-height:1.7}.checklist li:last-child{margin-bottom:0}.checklist li:before{content:'✓';position:absolute;left:-20px;font-weight:700;color:#26749c}.cta{display:flex;flex-direction:column;gap:5px;padding:20px 24px;margin:35px 0 22px;border:1px solid #d4e1e8;border-radius:12px;text-decoration:none;background:#f7fafc;color:#164f75}.cta span,.cta small{font-size:12px;color:#637581}.cta strong{font-size:19px}.tags{font-size:13px;color:#637581;word-break:normal}.cta:focus-visible{outline:2px solid #164f75}@media(max-width:480px){article{padding:22px 18px 45px}body{font-size:17px;line-height:1.9}h1{font-size:24px}h2{font-size:20px}}</style></head><body><article><header><small>${esc(category)} · 로컬 미리보기 (발행 안 함)</small><h1>${esc(d.title)}</h1></header>${html}</article></body></html>`;
}
