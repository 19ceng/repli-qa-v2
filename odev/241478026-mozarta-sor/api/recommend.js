import { routeQuestion } from '../src/router.js';

export default async function handler(request, response) {
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST');
    return response.status(405).json({ error: 'Method not allowed' });
  }
  const body = typeof request.body === 'object' && request.body ? request.body : {};
  if (typeof body.question !== 'string' || body.question.length > 240) {
    return response.status(400).json({ error: 'Soru 240 karakteri aşmamalı.' });
  }
  const route = await routeQuestion(body.question, {
    apiKey: process.env.OPENROUTER_API_KEY || '',
    model: process.env.OPENROUTER_MODEL || 'qwen/qwen3-8b',
    mood: typeof body.mood === 'string' ? body.mood : '',
    recentIds: Array.isArray(body.recent_ids) ? body.recent_ids.filter(id => typeof id === 'string').slice(0, 20) : []
  });
  response.setHeader('Cache-Control', 'no-store');
  return response.status(200).json(route);
}
