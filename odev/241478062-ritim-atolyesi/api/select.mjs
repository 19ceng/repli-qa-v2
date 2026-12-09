import {readFile} from 'node:fs/promises';
import {openRouter} from '../src/selector.mjs';
import {decide} from '../src/router.mjs';
const catalog=JSON.parse(await readFile(new URL('../catalog.json',import.meta.url)));
export default async function handler(req,res) {
  if(req.method!=='POST') return res.status(405).end();
  const q=req.body?.question;
  if(typeof q!=='string') return res.status(400).end();
  return res.json(await decide(q,catalog,openRouter));
}
