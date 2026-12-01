import {basename} from 'node:path';
import {required} from '../config.js';
export async function api(path,method='GET',body){const r=await fetch('https://api.notion.com/v1/'+path,{method,headers:{Authorization:'Bearer '+required('NOTION_API_KEY'),'Notion-Version':'2025-09-03','Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(30000)});if(!r.ok)throw new Error(`Notion ${method} ${r.status}`);return r.json();}
export async function source(){const d=await api('databases/'+required('NOTION_DATABASE_ID'));if(d.data_sources?.length!==1)throw new Error('Expected exactly one Notion data source');return d.data_sources[0].id;}
export async function setup(id){const d=await api('data_sources/'+id);const title=Object.entries(d.properties).find(([,v])=>v.type==='title')[0];const properties={};if(title!=='제목')properties[title]={name:'제목'};for(const [name,type] of Object.entries(
{
    '카테고리': 'rich_text',
    '작업일': 'date',
    '발행 상태': 'rich_text',
    '오류': 'rich_text',
    '네이버 URL': 'url',
    'AI 토큰': 'number',
    '예약 발행일': 'date',
    '실제 발행일': 'date',
    '발행 요청일': 'date'
}
)){if(!d.properties[name])properties[name]={[type]:{}};else if(d.properties[name].type!==type)throw new Error('Property type mismatch: '+name);}if(Object.keys(properties).length)await api('data_sources/'+id,'PATCH',{properties});}
export const rt=s=>[{type:'text',text:{content:String(s).slice(0,1900)}}];
export const prop=s=>({rich_text:rt(s)});
export async function history(id){const rows=[];let cursor;do{const r=await api(`data_sources/${id}/query`,'POST',{page_size:100,sorts:[{property:'작업일',direction:'descending'}],...(cursor?{start_cursor:cursor}:{})});rows.push(...r.results);cursor=r.has_more?r.next_cursor:null;}while(cursor&&rows.length<500);return rows;}
export async function create(id,title,category,date){return api('pages','POST',{parent:{type:'data_source_id',data_source_id:id},properties:{'제목':{title:rt(title)},'카테고리':prop(category),'작업일':{date:{start:date}},'발행 상태':prop('생성 중')}});}
export const update=(id,properties)=>api('pages/'+id,'PATCH',{properties});
export const block=(type,s)=>({object:'block',type,[type]:{rich_text:rt(s)}});
export async function upload(file){const {readFile}=await import('node:fs/promises');const u=await api('file_uploads','POST',{mode:'single_part',filename:basename(file),content_type:'image/png'});const form=new FormData();form.append('file',new Blob([await readFile(file)],{type:'image/png'}),basename(file));const r=await fetch(`https://api.notion.com/v1/file_uploads/${u.id}/send`,{method:'POST',headers:{Authorization:'Bearer '+required('NOTION_API_KEY'),'Notion-Version':'2025-09-03'},body:form,signal:AbortSignal.timeout(60000)});if(!r.ok)throw new Error('Notion upload '+r.status);return {object:'block',type:'image',image:{type:'file_upload',file_upload:{id:u.id}}};}

export async function getPublishStatus(id) {
    const page = await api('pages/' + id);

    return (page.properties['발행 상태']?.rich_text || [])
        .map(item => item.plain_text ?? item.text?.content ?? '')
        .join('');
}

export async function markPublishing(id, plan) {
    const status = await getPublishStatus(id);

    if (status !== '원고 완료 · 검토 필요') {
        throw new Error(
            'Publication blocked. Current status: ' + status
        );
    }

    const properties = {
        '발행 상태': prop('발행 처리 중'),
        '발행 요청일': {
            date: { start: new Date().toISOString() }
        },
        '오류': { rich_text: [] }
    };

    if (plan.mode === 'reserved') {
        properties['예약 발행일'] = {
            date: {
                start: plan.value + ':00+09:00'
            }
        };
    }

    await update(id, properties);
}

export async function markPublishUnverified(id, message) {
    await update(id, {
        '발행 상태': prop('발행 결과 확인 필요'),
        '오류': prop(message)
    });
}

export async function markPublishSuccess(id, plan, url) {
    const properties = {
        '발행 상태': prop(
            plan.mode === 'reserved'
                ? '예약 완료'
                : '발행 완료'
        ),
        '오류': { rich_text: [] }
    };

    if (plan.mode === 'now') {
        properties['실제 발행일'] = {
            date: {
                start: new Date().toISOString()
            }
        };
    }

    if (url) {
        properties['네이버 URL'] = { url };
    }

    await update(id, properties);
}