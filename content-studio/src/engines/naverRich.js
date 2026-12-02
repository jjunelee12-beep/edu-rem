// Rich insertion through the real browser clipboard, not direct editor DOM mutation.
// The new V2.4 format must pass DOM verification before any publish settings open.
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const normalized=s=>String(s??'').replace(/\s+/g,'').replace(/[\u200b-\u200d\ufeff]/g,'');
export function richHtml(item){
 const align=item.align==='center'?'center':'left';
 const heading=item.type==='heading_2';
 const content=(item.runs||[{text:item.text,bold:false}]).map(r=>{
  const text=escape(r.text).replace(/\r?\n/g,'<br>');
  const style=`font-weight:${r.bold?700:400};color:${heading||r.bold||r.url?'#164f75':'#26343e'};font-size:${heading?24:16}px`;
  const span=r.bold?`<strong style="${style}">${text}</strong>`:`<span style="${style}">${text}</span>`;
  return r.url?`<a href="${escape(r.url)}" style="color:#164f75;text-decoration:underline">${span}</a>`:span;
 }).join('');
 return `<p style="text-align:${align};line-height:1.8;margin:0;white-space:pre-wrap">${content}</p>`;
}
export async function enableRichClipboard(page,frame){
 if(new URL(frame.url()).origin!=='https://blog.naver.com')throw Error('Unexpected rich editor origin');
 await page.context().grantPermissions(['clipboard-read','clipboard-write'],{origin:'https://blog.naver.com'});
 await page.bringToFront();
}
export async function pasteRichBlock(page,frame,item){
 const focused=await frame.evaluate(()=>{
  const s=document.getSelection();const node=s?.anchorNode;
  const el=node?.nodeType===1?node:node?.parentElement;
  return !!(s?.isCollapsed&&el?.closest('.se-section-text p.se-text-paragraph'));
 });
 if(!focused)throw Error('Rich editor caret is not in a body paragraph');
 try{
  await frame.evaluate(async ({html,text})=>{
   if(!navigator.clipboard?.write||typeof ClipboardItem==='undefined')throw Error('Rich clipboard not available');
   await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([html],{type:'text/html'}),'text/plain':new Blob([text],{type:'text/plain'})})]);
  },{html:richHtml(item),text:item.text});
  await page.keyboard.press(process.platform==='darwin'?'Meta+V':'Control+V');
 }catch(e){throw Error('Rich paste failed; no automatic retry: '+String(e.message).slice(0,120));}
}
export async function finishRichParagraph(page, frame) {
    const selector = '.se-section-text p.se-text-paragraph';

    const readCaret = () => frame.evaluate((selector) => {
        const selection = document.getSelection();
        if (!selection?.isCollapsed || !selection.anchorNode) {
            return null;
        }

        const node = selection.anchorNode;
        const element = node.nodeType === 1 ? node : node.parentElement;
        const paragraph = element?.closest(selector);
        if (!paragraph) return null;

        const clone = paragraph.cloneNode(true);
        clone.querySelectorAll('.se-placeholder, [data-placeholder="true"]')
            .forEach((placeholder) => placeholder.remove());

        return {
            empty: !(clone.textContent ?? '')
                .replace(/\s|[\u200b-\u200d\ufeff]/g, ''),
        };
    }, selector);

    let caret = await readCaret();

    if (!caret) {
        const lastParagraph = frame.locator(`${selector}:visible`).last();
        if (await lastParagraph.count() !== 1) {
            throw Error('Rich paste caret recovery failed: no visible body paragraph');
        }

        await lastParagraph.click({ timeout: 5000 });

        const restored = await lastParagraph.evaluate((paragraph) => {
            const doc = paragraph.ownerDocument;
            const selection = doc.getSelection();
            const active = doc.activeElement;

            if (!selection || !active || !active.contains(paragraph) ||
                !paragraph.isContentEditable) {
                return false;
            }

            const range = doc.createRange();
            range.selectNodeContents(paragraph);
            range.collapse(false);
            selection.removeAllRanges();
            selection.addRange(range);

            return selection.isCollapsed &&
                paragraph.contains(selection.anchorNode);
        });

        caret = restored ? await readCaret() : null;
        if (!caret) {
            throw Error('Rich paste caret recovery failed: no automatic retry or publish');
        }
    }

    if (!caret.empty) {
        await page.keyboard.press('Enter');
        if (!(await readCaret())) {
            throw Error('Rich paragraph break moved caret outside body');
        }
    }
}
export async function readRichBody(locator){
 return locator.evaluateAll(paragraphs=>paragraphs.flatMap(p=>{
  const result=[];const walker=p.ownerDocument.createTreeWalker(p,NodeFilter.SHOW_TEXT);
  const align=getComputedStyle(p).textAlign;
  let node;
  while(node=walker.nextNode()){
   const el=node.parentElement;
   if(!el||el.closest('.se-placeholder,[data-placeholder="true"]'))continue;
   const text=node.nodeValue||'';if(!text.replace(/\s|[\u200b-\u200d\ufeff]/g,''))continue;
   const style=getComputedStyle(el);const weight=parseInt(style.fontWeight,10);
   const href=el.closest('a[href]')?.href||null;
   result.push({text,bold:weight>=600||style.fontWeight==='bold',align,href});
  }
  return result;
 }));
}
export function compareRichBody(actual,draft){
 const chars=[];
 for(const r of actual)for(const char of normalized(r.text))chars.push({char,bold:r.bold,align:r.align,href:r.href});
 let offset=0;
 const canonical=x=>{try{return new URL(x).href;}catch{return null;}};
 const errors=[];
 for(const item of draft.items){
  if(item.type==='image')continue;
  for(const run of item.runs||[{text:item.text,bold:false}]){
   const text=Array.from(normalized(run.text));
   const part=chars.slice(offset,offset+text.length);offset+=text.length;
   if(part.map(x=>x.char).join('')!==text.join('')){errors.push('text mismatch');return errors;}
   if(!text.length)continue;
   if(run.bold&&part.some(x=>!x.bold))errors.push('bold not retained');
   if(!run.bold&&!run.url&&part.some(x=>x.bold))errors.push('unexpected bold');
   if(item.align==='center'&&part.some(x=>x.align!=='center'))errors.push('center alignment not retained');
   if(item.align==='left'&&part.some(x=>!['left','start','justify','-webkit-left'].includes(x.align)))errors.push('left alignment not retained');
   if(run.url&&part.some(x=>canonical(x.href)!==canonical(run.url)))errors.push('clickable link not retained');
   if(!run.url&&part.some(x=>x.href))errors.push('unexpected clickable link');
  }
 }
 if(offset!==chars.length)errors.push('extra text');
 return [...new Set(errors)];
}
export async function verifyRichBody(locator,draft){
 const errors=compareRichBody(await readRichBody(locator),draft);
 if(errors.length)throw Error('V2.4 rich format verification failed: '+errors.join(', ')+'; no publish clicked');
}
