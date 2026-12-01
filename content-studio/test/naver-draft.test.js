import test from 'node:test';import assert from 'node:assert/strict';import {textOf} from '../src/integrations/notionDraft.js';
test('Notion text extraction',()=>assert.equal(textOf([{plain_text:'한글'},{text:{content:' 테스트'}}]),'한글 테스트'));
