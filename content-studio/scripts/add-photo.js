import {readFile,writeFile,copyFile,mkdir,stat} from 'node:fs/promises';
import {basename,join,resolve} from 'node:path';
import {photoRoot,photoCategories} from '../src/engines/photoLibrary.js';
async function main(){
 const [category,input,source,license]=process.argv.slice(2);
 if(!photoCategories.includes(category)||!input||!source?.trim()||!license?.trim())throw Error('Usage: node scripts/add-photo.js <category> <photo path> <source URL or owner> <license>');
 const file=basename(input);if(!/^[-\w가-힣 .]+\.(?:jpg|jpeg|png|webp)$/i.test(file)||file.includes('..'))throw Error('Rename file to a simple image filename');
 const s=await stat(input);if(!s.isFile()||s.size<100||s.size>20*1024*1024)throw Error('Invalid image size');
 const manifest=join(photoRoot,'approved.json');const records=JSON.parse(await readFile(manifest,'utf8'));if(!Array.isArray(records))throw Error('Invalid approved.json');
 const dest=join(photoRoot,category,file);if(records.some(p=>p.category===category&&p.file===file))throw Error('Already registered; choose a unique filename');
 await mkdir(join(photoRoot,category),{recursive:true});if(resolve(input)!==resolve(dest))await copyFile(input,dest,1);
 records.push({category,file,source,license,approved:true});await writeFile(manifest,JSON.stringify(records,null,2)+'\n');console.log('Registered:',category+'/'+file);
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
