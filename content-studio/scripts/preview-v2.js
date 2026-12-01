// Local preview only. Never writes to Notion or Naver.
import {mkdtemp,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {categories,day} from '../src/config.js';
import {category} from '../src/engines/topicEngine.js';
import {generateArticle} from '../src/engines/generateArticle.js';
import {images} from '../src/engines/imageEngine.js';
import {renderPreview} from '../src/engines/previewHtml.js';
async function main(){
 const cat=process.argv[2]||category(day());if(!categories.includes(cat))throw Error('Unknown category: '+cat);
 const result=await generateArticle(cat,[]),d=result.data;
 const dir=await mkdtemp(join(tmpdir(),'withwave-v2-preview-'));console.log('Preview directory:',dir);
 await writeFile(join(dir,'article.json'),JSON.stringify({category:cat,article:d,knowledge:result.context},null,2),'utf8');
 const files=await images(d,dir,cat);
 await writeFile(join(dir,'preview.html'),renderPreview(d,files,cat,result.context),'utf8');console.log('Open:',join(dir,'preview.html'));
}
main().catch(e=>{console.error(String(e.message).slice(0,250));process.exitCode=1;});
