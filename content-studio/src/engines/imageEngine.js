import {chromium} from 'playwright';
import {join} from 'node:path';
import {readFile} from 'node:fs/promises';
import {selectPhotos,loadPhotos} from './photoLibrary.js';
import {remotePhotos,rememberPhoto,coverPhoto} from '../integrations/pixabay.js';
import {captureCenter,captureAllowed} from '../config.js';
import {designs} from '../../templates/designs.js';
import {premiumHtml} from './premiumDesign.js';
import {imagePlan} from './editorialPlan.js';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const cardHeight=i=>i===0?1080:840;
export function cardHtml(card,design,i,options={}){return premiumHtml(card,design,i,options);}
async function photoData(photo){if(!photo)return null;try{const bytes=await readFile(photo.path);const ext=photo.file.split('.').pop().toLowerCase();const mime=ext==='jpg'||ext==='jpeg'?'jpeg':ext==='webp'?'webp':'png';return {data:`data:image/${mime};base64,${bytes.toString('base64')}`,credit:photo.provider==='Pixabay'?`참고 이미지 · Pixabay / ${photo.user||''} · #${photo.id}`:''};}catch{return null;}}
export async function images(d,dir,category='사회복지사 2급'){
 const base=imagePlan(d);
 let remote=[];try{remote=await remotePhotos(base,d,dir);}catch{console.warn('Pixabay unavailable; using local photo or information card');}
 const plan=selectPhotos(base,d,remote.length?remote:loadPhotos());
 const cards=plan.map(x=>x.card);
 // The blog title remains in the editor; the cover is a short topic label.
 cards[0]={...cards[0],cardTitle:d.title};
 const cover=await coverPhoto(d,dir,remote).catch(()=>null);
 const mixedIndex=plan.findIndex((x,i)=>i>0&&x.photo&&x.card.cardItems?.length<=3&&x.card.cardItems?.length>0);
 console.log(`Approved photo slots: ${plan.filter(x=>x.photo).length}`);
 const seed=Array.from(d.title).reduce((a,c)=>((a*31+c.codePointAt(0))>>>0),0);
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{const page=await browser.newPage({viewport:{width:1080,height:1080}});const files=[];
 for(let i=0;i<cards.length;i++){
 const file=join(dir,`card-${i+1}.png`);
 if(plan[i].photo&&i!==mixedIndex){try{await renderPhoto(page,plan[i].photo,file);files.push(file);await rememberPhoto(plan[i].photo).catch(()=>console.warn("Photo history unavailable"));console.log(`Photo ${i+1}/${cards.length}: ${plan[i].photo.key}`);continue;}catch(e){console.warn('Photo unavailable; using information card:',plan[i].photo.key);}}
 const design=designs[seed%6];const chosen=i===0?cover:i===mixedIndex?plan[i].photo:null;let data=await photoData(chosen);
 await page.setViewportSize({width:1080,height:cardHeight(i)});
 const render=async()=>{await page.setContent(cardHtml(cards[i],design,i,{photo:data,category,seed}));await page.evaluate(()=>document.fonts.ready);return page.evaluate(async()=>{const img=document.querySelector('img');if(!img)return true;try{await img.decode();return img.naturalWidth>=300&&img.naturalHeight>=300;}catch{return false;}});};
 if(!await render()){data=null;await render();}
 const fit=async()=>page.evaluate(()=>{const s=document.querySelector('section'),title=document.querySelector('h1'),p=document.querySelector('p'),items=[...document.querySelectorAll('li')];const all=[title,...(p?[p]:[]),...items];for(let k=0;k<18;k++){if(all.every(x=>{const r=x.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight-25&&x.scrollWidth<=x.clientWidth+1;})&&s.scrollHeight<=s.clientHeight+1)return true;for(const x of all)x.style.fontSize=Math.max(23,parseFloat(getComputedStyle(x).fontSize)*.94)+'px';}return false;});
 let fits=await fit();if(!fits&&data){data=null;await render();fits=await fit();}if(!fits)throw new Error('Image overflow: '+i);
 await page.screenshot({path:file});files.push(file);if(data&&chosen){await rememberPhoto(chosen).catch(()=>{});console.log(`Photo design ${i+1}/${cards.length}: ${chosen.key}`);}else console.log(`Image ${i+1}/${cards.length}`);
 }
 if(process.env.CAPTURE_PUBLIC_SITE==='1'&&category==='사회복지 통합지원센터'){
 try{const file=await capturePublic(browser,d,dir,category);if(file)files.push(file);}catch(e){console.warn('Public screenshot skipped:',e.message);}}
 return files;}finally{await browser.close();}}

// Convert local photos to the existing PNG pipeline. No network or external requests.
async function renderPhoto(page,photo,file){
 const bytes=await readFile(photo.path);const ext=photo.file.split('.').pop().toLowerCase();const mime=ext==='jpg'||ext==='jpeg'?'image/jpeg':ext==='webp'?'image/webp':'image/png';
 await page.setViewportSize({width:1080,height:840});
 await page.setContent(`<html><meta charset="utf-8"><style>body{margin:0;background:#fff}img{display:block;width:1080px;height:${photo.provider==='Pixabay'?800:840}px;object-fit:cover;object-position:center}footer{font:19px sans-serif;color:#53616c;text-align:right;padding:8px 20px}</style><img alt="" src="data:${mime};base64,${bytes.toString('base64')}">${photo.provider==='Pixabay'?`<footer>참고 이미지 · Pixabay${photo.user?' / '+esc(photo.user):''} · #${photo.id}</footer>`:''}</html>`);
 const ok=await page.locator('img').evaluate(async img=>{try{await img.decode();return img.naturalWidth>=300&&img.naturalHeight>=300;}catch{return false;}});if(!ok)throw Error('Invalid or low-resolution photo');
 await page.screenshot({path:file});
}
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
