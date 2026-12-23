// Vercel function behind the /catalog.json rewrite (catalog.json lives outside the public folder).
import catalog from '../catalog.json' with { type: 'json' };
import { createCatalogHandler } from '../src/vercel.mjs';

const handler = createCatalogHandler({ catalog });

export const GET = handler;
export const HEAD = handler;
