import test from 'node:test';
import assert from 'node:assert/strict';
import {decide} from '../src/router.mjs';
const catalog=[{clip_id:'ucle',title:'Üçleme',tags:['üçleme']},{clip_id:'yardim',title:'Yardım',tags:[]}];
test.todo('oynatılacak içerik yalnız katalogdan okunur',async()=>{
  const r=await decide('bölünmüş vuruş',catalog,async()=>({clip_id:'ucle',text:'istenmeyen metin',url:'dış kaynak'}));
  assert.deepEqual(Object.keys(r).sort(),['clip_id','confidence','fallback','latency_ms','layer','reason']);
  assert.ok(catalog.some(c=>c.clip_id===r.clip_id));
});
test('boş soru seçiciyi çağırmaz',async()=>{
  let calls=0;
  const r=await decide('  ',catalog,async()=>{calls++;return {clip_id:'ucle'}});
  assert.equal(calls,0);
  assert.equal(r.clip_id,'yardim');
});

test('katalog dışı kimlik yardım klibine düşer',async()=>{
  const r=await decide('tıkları tarif eder misin',catalog,async()=>({clip_id:'olmayan'}));
  assert.equal(r.clip_id,'yardim');
  assert.equal(r.fallback,true);
});
