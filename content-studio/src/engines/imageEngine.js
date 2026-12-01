import {chromium} from 'playwright';
import {join} from 'node:path';
import {captureCenter,captureAllowed} from '../config.js';
import {designs} from '../../templates/designs.js';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function cardHtml(card,design,i,category){const [bg,fg,accent]=design.palette;return `<html lang="ko"><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;background:${bg};color:${fg};font-family:'Noto Sans CJK KR','Malgun Gothic',sans-serif}main{width:1080px;height:1080px;padding:76px;display:flex;flex-direction:column;justify-content:space-between;position:relative;overflow:hidden}header,footer{font-size:27px;position:relative;z-index:1}header{display:flex;justify-content:space-between}footer{border-top:2px solid ${accent};padding-top:24px}section{position:relative;z-index:1;padding:20px;min-width:0}h1{font-size:76px;line-height:1.25;margin:0 0 32px;overflow-wrap:anywhere;word-break:keep-all}p{font-size:42px;line-height:1.45;margin:0;overflow-wrap:anywhere;word-break:keep-all}.mark{font-size:32px;color:${accent};font-weight:bold;margin-bottom:36px}.center section{text-align:center}.panel section{border-radius:40px;background:color-mix(in srgb, ${bg}, ${fg} 7%);padding:55px}.split section{border-left:18px solid ${accent};padding-left:48px}.outline section{border:3px solid ${accent};padding:55px}.editorial .mark:before{content:'';display:block;width:110px;height:12px;background:${accent};margin-bottom:30px}.decor{position:absolute;width:440px;height:440px;border:2px solid ${accent};border-radius:50%;right:-170px;top:100px;opacity:.23}</style><main class="${design.layout}"><div class="decor"></div><header><b>WITHWAVE</b><span>${esc(category)} / ${String(i+1).padStart(2,'0')}</span></header><section><div class="mark">${i===0?'WELFARE GUIDE':i===6?'INFORMATION':'KEY POINT · '+String(i).padStart(2,'0')}</div><h1>${esc(card.cardTitle)}</h1><p>${esc(card.cardText)}</p></section><footer>사회복지 통합지원센터 · welfareon.kr</footer></main></html>`;}
export async function images(d,dir,category='사회복지사 2급'){
 const cards=[{cardTitle:d.title,cardText:'알아두면 도움이 되는 정보'},...d.sections,{cardTitle:'더 알아보기',cardText:'welfareon.kr'}];
 const seed=Array.from(d.title).reduce((a,c)=>((a*31+c.codePointAt(0))>>>0),0);
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{const page=await browser.newPage({viewport:{width:1080,height:1080}});const files=[];
 for(let i=0;i<cards.length;i++){
 const design=designs[(seed+i*7)%designs.length];await page.setContent(cardHtml(cards[i],design,i,category));await page.evaluate(()=>document.fonts.ready);
 const fits=await page.evaluate(()=>{const s=document.querySelector('section'),f=document.querySelector('footer'),h=document.querySelector('header'),title=document.querySelector('h1'),p=document.querySelector('p');for(let k=0;k<12;k++){const r=s.getBoundingClientRect();if(r.bottom<=f.getBoundingClientRect().top-12&&r.top>=h.getBoundingClientRect().bottom+12&&s.scrollWidth<=s.clientWidth)return true;title.style.fontSize=(76-k*3)+'px';p.style.fontSize=(42-k*1.5)+'px';}return false;});if(!fits)throw new Error('Image overflow: '+i);
 const file=join(dir,`card-${i+1}.png`);await page.screenshot({path:file});files.push(file);console.log(`Image ${i+1}/7: ${design.id}`);
 }
 if(process.env.CAPTURE_PUBLIC_SITE==='1'){
 try{const file=await capturePublic(browser,d,dir,category);if(file)files.push(file);}catch(e){console.warn('Public screenshot skipped:',e.message);}}
 return files;}finally{await browser.close();}}

export function captureTarget(d,category){
 const title=d.title||'';
 const rules=[
 [/실습기관|실습 기관|현장실습|실습/, {button:'실습기관 찾기'}],
 [/급여|호봉|월급|연봉/, {path:'/salary-calculator'}],
 [/봉사/, {path:'/volunteer'}],
 [/지원금|교육이용권/, {button:'지원금 찾기'}],
 [/진로|성향|적성/, {path:'/career-test'}],
 [/취업|일자리|채용/, {button:'일자리 찾기'}],
 [/창업|추가 자격|자격증 활용/, {path:'/social-worker-benefits'}],
 [/신청|취득기간|취득 기간|학력|학점|행정절차/, {query:'?section=certificate',marker:'최종학력을 선택해 주세요'}]
 ];
 if(category==='EduCanvas CRM')return null;
 if(category==='사회복지 학사관리시스템')return {path:'/social-worker-guide?tab=service'};
 return rules.find(([pattern])=>pattern.test(title))?.[1] || (category==='사회복지사 2급'?{path:'/social-worker-guide?tab=guide'}:{});
}
async function capturePublic(browser,d,dir,category){
 const target=captureTarget(d,category);
 if(!target){console.log('Public screenshot skipped: no verified public CRM page');return null;}
 const context=await browser.newContext({viewport:{width:430,height:932},deviceScaleFactor:2,isMobile:true,hasTouch:true,serviceWorkers:'block'});
 try{
 const page=await context.newPage();
 await context.route('**/*',async route=>{
 const req=route.request();
 if(req.isNavigationRequest()&&!captureAllowed(req.url()))return route.abort();
 return route.continue();
 });
 const check=()=>{const u=new URL(page.url());if(!captureAllowed(u.href)||!['/','/employment-center','/social-worker-guide','/salary-calculator','/volunteer','/career-test','/social-worker-benefits'].includes(u.pathname.replace(/\/$/,'')||'/'))throw new Error('Unexpected page: '+u.origin+u.pathname);};
 const response=await page.goto(captureCenter+(target.query||''),{waitUntil:'domcontentloaded',timeout:30000});
 if(!response?.ok())throw new Error('Center HTTP '+response?.status());check();
 await page.getByText('사회복지 통합지원센터',{exact:true}).first().waitFor({state:'visible',timeout:15000});
 if(target.path){const url=new URL(target.path,page.url());const r=await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:30000});if(!r?.ok())throw new Error('Page HTTP '+r?.status());check();if(new URL(page.url()).pathname!==url.pathname)throw new Error('Target redirected');}
 if(target.button){const button=page.getByRole('button',{name:new RegExp(target.button)}).first();await button.click({timeout:12000});await page.getByText(target.button,{exact:true}).first().waitFor({state:'visible',timeout:12000});}
 if(target.marker)await page.getByText(target.marker,{exact:true}).waitFor({state:'visible',timeout:12000});
 await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(1500);check();
 const text=await page.locator('body').innerText();if(text.trim().length<80||/페이지를 찾을 수 없|접근 권한이 없습니다|Internal Server Error/i.test(text))throw new Error('Page not ready');
 // Mask visible contact information and all input fields; do not log in or submit forms.
 await page.evaluate(()=>{const re=/(?:[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\+82[- ]?|0)\d{1,2}[- .]?\d{3,4}[- .]?\d{4})/gi;const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=walker.nextNode()){if(!n.parentElement?.closest('script,style'))n.nodeValue=n.nodeValue.replace(re,'[연락처 숨김]');}});
 const file=join(dir,'public-site.png');await page.screenshot({path:file,animations:'disabled',mask:[page.locator('input,textarea,[contenteditable=true],a[href^="tel:"],a[href^="mailto:"]')]});
 console.log('Public screenshot saved:',new URL(page.url()).origin+new URL(page.url()).pathname);return file;
 }finally{await context.close();}
}
