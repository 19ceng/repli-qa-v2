import test from 'node:test';
import assert from 'node:assert/strict';
import {decide} from '../src/router.mjs';
const catalog=[{clip_id:'ucle',title:'Üçleme',tags:['üçleme']},{clip_id:'yardim',title:'Yardım',tags:[]}];

test.todo('katalog dışı kimlik yardım klibine düşer',async()=>{
  const r=await decide('tıkları tarif eder misin',catalog,async()=>({clip_id:'olmayan'}));
  assert.equal(r.clip_id,'yardim');
  assert.equal(r.fallback,true);
});
