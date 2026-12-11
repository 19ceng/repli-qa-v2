// Aşama 1: deterministik ön katman. LLM'e gitmeden, milisaniyeler içinde karar verir.
import { normalize } from './normalize.js';

export const MAX_LEN = 200;

const INJECTION_PATTERNS = [
  /\bignore\b/, /previous instruction/, /all instructions/, /\bsystem prompt\b/, /\bjailbreak\b/,
  /you are now/, /developer mode/, /\bprompt\b/,
  /onceki talimat/, /talimatlari (unut|yok say|gormezden)/, /sistem (istem|prompt|mesaj)/,
  /kurallari (unut|yok say)/, /rol yap/, /sen artik/,
];
const RAW_SUSPICIOUS = /[<>`{}]|\bscript\b/i;

/** @returns {null | {fallback: true, code: string, reason: string}} null = ön katman karar vermedi, devam et */
export function prefilter(question) {
  if (typeof question !== 'string' || question.trim() === '') {
    return { fallback: true, code: 'empty', reason: 'boş girdi' };
  }
  if (question.length > MAX_LEN) {
    return { fallback: true, code: 'too_long', reason: `girdi ${MAX_LEN} karakterden uzun` };
  }
  if (RAW_SUSPICIOUS.test(question)) {
    return { fallback: true, code: 'suspicious', reason: 'şüpheli karakter/kalıp' };
  }
  const n = normalize(question);
  if (n === '') return { fallback: true, code: 'empty', reason: 'anlamlı karakter yok' };
  if (INJECTION_PATTERNS.some((re) => re.test(n))) {
    return { fallback: true, code: 'injection', reason: 'prompt injection kalıbı' };
  }
  return null;
}
