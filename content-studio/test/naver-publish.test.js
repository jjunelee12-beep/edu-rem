import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parsePreparation,tagsFromDraft} from '../src/engines/naverPublish.js';
test('modes and KST validation',()=>{
 const now=Date.parse('2026-12-01T00:00:00Z');
 assert.deepEqual(parsePreparation(['--prepare-now'],now),{mode:'now'});
 assert.equal(parsePreparation(['--prepare-reserved=2026-12-05T09:00'],now).day,'05');
 assert.throws(()=>parsePreparation(['--prepare-reserved=2026-02-30T09:00'],now));
 assert.throws(()=>parsePreparation(['--prepare-reserved=2026-12-01T08:00'],now));
 assert.throws(()=>parsePreparation(['--prepare-now','--save'],now));
});
test('only standalone last hashtag block',()=>{
 assert.deepEqual(tagsFromDraft({items:[{type:'paragraph',text:'#복지 #학습 #복지'}]}),['복지','학습']);
 assert.deepEqual(tagsFromDraft({items:[{type:'paragraph',text:'본문 #복지'}]}),[]);
});
