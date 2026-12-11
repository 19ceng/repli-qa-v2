import { readFileSync } from 'node:fs';

export const catalog = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url), 'utf8'));

/** Fake LLM selector: records calls, returns whatever `reply` gives. No network. */
export function fakeSelector(reply) {
  const fn = async (input) => {
    fn.calls.push(input);
    return typeof reply === 'function' ? reply(input) : reply;
  };
  fn.calls = [];
  return fn;
}

// A question with no keyword hit, so the decision has to go to the LLM layer.
export const VAGUE = 'Bugün bana çok garip bir şey oldu, emin olamadım';
