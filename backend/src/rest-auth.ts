import type { IncomingMessage, ServerResponse } from 'http';
import { createClient } from '@supabase/supabase-js';

type AuthUser = { id: string; email?: string; created_at?: string; user_metadata?: Record<string, unknown> };

function getSupabase() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error('Set SUPABASE_URL and SUPABASE_ANON_KEY in backend/.env.');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

async function bodyOf(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  try { return chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}; }
  catch { throw new Error('Request body must be valid JSON.'); }
}

/** Reusable bearer middleware: asks Supabase Auth to validate the supplied JWT. */
export async function authenticateRequest(req: IncomingMessage): Promise<AuthUser | null> {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;
  try {
    const { data, error } = await getSupabase().auth.getUser(token);
    return error || !data.user ? null : data.user as AuthUser;
  } catch { return null; }
}

export async function handleRestAuth(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
  const path = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`).pathname;
  const method = req.method || 'GET';

  if (path === '/docs' && method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`<!doctype html><html><head><title>Auth API Docs</title><link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css"></head><body><div id="swagger-ui"></div><script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script><script>SwaggerUIBundle({url:'/openapi.json',dom_id:'#swagger-ui'});</script></body></html>`);
    return true;
  }
  if (path === '/openapi.json' && method === 'GET') { sendJson(res, 200, openApiSpec); return true; }
  if (path === '/public/info' && method === 'GET') {
    sendJson(res, 200, { message: 'Welcome stranger! This info is public.' }); return true;
  }

  if (path === '/auth/signup' && method === 'POST') {
    try {
      const input = await bodyOf(req);
      const email = typeof input.email === 'string' ? input.email.trim() : '';
      const password = typeof input.password === 'string' ? input.password : '';
      if (!email || !email.includes('@') || !password) {
        sendJson(res, 400, { error: 'Email and password are required.' }); return true;
      }
      const { data, error } = await getSupabase().auth.signUp({ email, password });
      if (error) { sendJson(res, 400, { error: error.message }); return true; }
      sendJson(res, 201, { message: 'Account created.', user: data.user, session: data.session });
    } catch (error) {
      sendJson(res, 400, { error: error instanceof Error ? error.message : 'Signup failed.' });
    }
    return true;
  }

  if (path === '/auth/login' && method === 'POST') {
    try {
      const input = await bodyOf(req);
      const email = typeof input.email === 'string' ? input.email.trim() : '';
      const password = typeof input.password === 'string' ? input.password : '';
      if (!email || !password) { sendJson(res, 400, { error: 'Email and password are required.' }); return true; }
      const { data, error } = await getSupabase().auth.signInWithPassword({ email, password });
      if (error || !data.session) { sendJson(res, 401, { error: 'Invalid login credentials' }); return true; }
      sendJson(res, 200, { access_token: data.session.access_token, refresh_token: data.session.refresh_token, user: data.user });
    } catch (error) {
      sendJson(res, 400, { error: error instanceof Error ? error.message : 'Login failed.' });
    }
    return true;
  }

  if ((path === '/protected/profile' || path === '/protected/dashboard') && method === 'GET') {
    const user = await authenticateRequest(req);
    if (!user) { sendJson(res, 401, { error: 'Invalid or expired token' }); return true; }
    sendJson(res, 200, { user: { id: user.id, email: user.email, created_at: user.created_at } });
    return true;
  }

  if (path === '/auth/logout' && method === 'POST') {
    const header = req.headers.authorization;
    const user = await authenticateRequest(req);
    if (!user || !header?.startsWith('Bearer ')) {
      sendJson(res, 401, { error: 'Invalid or expired token' }); return true;
    }
    try {
      const url = process.env.SUPABASE_URL!;
      const key = process.env.SUPABASE_ANON_KEY!;
      const response = await fetch(`${url.replace(/\/$/, '')}/auth/v1/logout`, {
        method: 'POST',
        headers: { apikey: key, Authorization: header },
      });
      if (!response.ok) { sendJson(res, 401, { error: 'Unable to revoke session.' }); return true; }
      res.writeHead(204); res.end();
    } catch {
      sendJson(res, 500, { error: 'Logout failed.' });
    }
    return true;
  }
  return false;
}

const openApiSpec = {
  openapi: '3.0.3',
  info: { title: 'Typing Speed Game Auth API', version: '1.0.0' },
  servers: [{ url: 'http://localhost:4000' }],
  components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
  paths: {
    '/public/info': { get: { summary: 'Public information', responses: { '200': { description: 'Public response' } } } },
    '/auth/signup': { post: { summary: 'Sign up', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['email', 'password'], properties: { email: { type: 'string' }, password: { type: 'string' } } } } } }, responses: { '201': { description: 'Created' }, '400': { description: 'Invalid input' } } } },
    '/auth/login': { post: { summary: 'Login', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['email', 'password'], properties: { email: { type: 'string' }, password: { type: 'string' } } } } } }, responses: { '200': { description: 'Tokens returned' }, '400': { description: 'Invalid input' }, '401': { description: 'Invalid credentials' } } } },
    '/protected/profile': { get: { summary: 'Protected profile', security: [{ bearerAuth: [] }], responses: { '200': { description: 'User profile' }, '401': { description: 'Unauthorized' } } } },
    '/protected/dashboard': { get: { summary: 'Protected dashboard', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Dashboard' }, '401': { description: 'Unauthorized' } } } },
    '/auth/logout': { post: { summary: 'Logout', security: [{ bearerAuth: [] }], responses: { '204': { description: 'Logged out' }, '401': { description: 'Unauthorized' } } } },
  },
};
