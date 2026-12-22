import { readFileSync } from 'node:fs';
export const catalog = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url), 'utf8'));
export function spyLlm(answer) {
  const calls = [];
  const fn = async (query, cat) => { calls.push(query); return typeof answer === 'function' ? answer(query, cat) : answer; };
  fn.calls = calls;
  return fn;
}
