// Değerlendirme (eval) için ikinci karar modeli sağlayıcısı: yerel `claude` CLI (Claude Code).
// Yalnızca Node'da, diferansiyel eval için kullanılır; ürün yolunda (tarayıcı) yoktur.
// Gemini ile aynı istemi (prompt.mjs) kullanır; tek fark modeldir.
// Anahtar gerektirmez: CLI'ın kendi oturumunu kullanır. MCP sunucuları ve araçlar kapatılır.

import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SYSTEM_PROMPT, userPrompt, parseChoice } from './prompt.mjs';

const EMPTY_MCP = (() => {
  const dir = mkdtempSync(join(tmpdir(), 'mutfak-'));
  const p = join(dir, 'empty-mcp.json');
  writeFileSync(p, '{"mcpServers":{}}');
  return p;
})();

/** @param {{ model?: string, bin?: string }} cfg  model: 'haiku' | 'sonnet' | tam model kimliği */
export function createClaudeCliModel(cfg = {}) {
  const model = cfg.model ?? 'haiku';
  const bin = cfg.bin ?? 'claude';
  const usage = [];
  const fn = ({ query, catalog, signal }) => new Promise((resolve, reject) => {
    const args = ['-p', '--model', model, '--output-format', 'json',
      '--system-prompt', SYSTEM_PROMPT,
      '--strict-mcp-config', '--mcp-config', EMPTY_MCP, '--setting-sources', '',
      '--disallowedTools', 'Bash,Edit,Write,Read,Glob,Grep,WebFetch,WebSearch,Agent,Skill,NotebookEdit'];
    // shell kullanılmaz: Windows'ta shell argümanları kaçışsız birleştirir ve sistem istemi bozulur.
    const child = spawn(bin, args, { shell: false, windowsHide: true });
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    signal?.addEventListener('abort', () => child.kill());
    child.on('error', reject);
    child.on('close', (code) => {
      if (code !== 0) return reject(new Error(`claude CLI çıkış ${code}: ${err.slice(0, 120)}`));
      try {
        const env = JSON.parse(out);
        const u = env.usage ?? {};
        usage.push({ input: (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0), output: u.output_tokens ?? 0, usd: env.total_cost_usd ?? 0 });
        resolve(parseChoice(env.result));
      } catch (e) { reject(e); }
    });
    child.stdin.end(userPrompt({ query, catalog }));
  });
  fn.modelName = `claude-cli:${model}`;
  fn.usage = usage;
  return fn;
}
