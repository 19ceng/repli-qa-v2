import { route } from '../src/router.js'
import { createPicker } from '../src/gemini.js'

export async function POST(request) {
  const body = await request.json().catch(() => null)
  const answer = await route(body?.question, { pick: createPicker({ apiKey: process.env.GEMINI_API_KEY }) })
  return Response.json(answer, { headers: { 'cache-control': 'no-store' } })
}
