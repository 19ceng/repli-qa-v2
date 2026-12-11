import { readFileSync } from 'node:fs';
import { decide } from '../src/router.mjs';
import { choose } from '../src/jev.mjs';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
  const catalog = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url), 'utf8'));
  const key = process.env.TYPESAFE_API_KEY;
  const selector = key ? (question, clips) => choose(question, clips, key) : undefined;
  return res.status(200).json(await decide(req.body?.question, catalog, selector));
}
