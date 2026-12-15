import type { IncomingMessage, ServerResponse } from 'http';
import { createClient } from '@supabase/supabase-js';

type SupabaseUser = { id: string; email?: string; user_metadata?: Record<string, unknown> };

const supabaseUrl = () => process.env.SUPABASE_URL?.replace(/\/$/, '');
const supabaseKey = () => process.env.SUPABASE_ANON_KEY;
const supabase = () => {
  const url = supabaseUrl();
  const key = supabaseKey();
  if (!url || !key) throw new Error('Supabase is not configured. Set SUPABASE_URL and SUPABASE_ANON_KEY.');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
};

function json(res: ServerResponse, status: number, payload: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

async function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  if (!chunks.length) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new Error('Request body must be valid JSON'); }
}

/** Reusable bearer-token middleware: validates the access token with Supabase Auth. */
export async function authenticateRequest(req: IncomingMessage): Promise<SupabaseUser | null> {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;
  try {
    const { data, error } = await supabase().auth.getUser(token);
    return !error && data.user ? data.user as SupabaseUser : null;
  } catch {
    return null;
  }
}

/** Reusable bearer-token middleware: validates the access token with Supabase Auth. */
export async function authenticateRequest(req: IncomingMessage): Promise<SupabaseUser | null> {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;
  try {
    const { response, data } = await supabaseRequest('user', 'GET', undefined, token);
    return response.ok && data.id ? data as SupabaseUser : null;
  } catch {
    return null;
  }
}

export async function handleRestAuth(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const path = url.pathname;
  const method = req.method || 'GET';

  if (path === '/docs' && method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`<!doctype html><html><head><title>Typing Game Auth API</title></head><body><div id="swagger-ui"></div><script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script><script>SwaggerUIBundle({url:'/openapi.json',dom_id:'#swagger-ui'});</script></body></html>`);
    return true;
  }

  if (path === '/openapi.json' && method === 'GET') {
    json(res, 200, openApiSpec);
    return true;
  }

  if (path === '/public/info' && method === 'GET') {
    json(res, 200, { message: 'This endpoint is public.' });
    return true;
  }

  if (path === '/protected/profile' && method === 'GET') {
    const user = await authenticateRequest(req);
    if (!user) { json(res, 401, { error: 'Unauthorized. Provide a valid Bearer token.' }); return true; }
    json(res, 200, { message: 'You are authenticated.', user: { id: user.id, email: user.email } });
    return true;
  }

  if (path === '/auth/signup' && method === 'POST') {
    try {
      const body = await readBody(req);
      const email = typeof body.email === 'string' ? body.email.trim() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      const username = typeof body.username === 'string' ? body.username.trim() : '';
      if (!email || !email.includes('@') || password.length < 6) {
        json(res, 400, { error: 'A valid email and password of at least 6 characters are required.' }); return true;
      }
      const { response, data } = await supabaseRequest('signup', 'POST', {
        email, password, data: username ? { username } : {},
      });
      if (!response.ok) { json(res, response.status === 422 ? 400 : response.status, { error: data.msg || data.message || data.error_description || 'Signup failed.' }); return true; }
      json(res, 201, { message: data.session ? 'Account created.' : 'Account created. Check your email if confirmation is enabled.', user: data.user, session: data.session });
    } catch (error) {
      json(res, 400, { error: error instanceof Error ? error.message : 'Signup failed.' });
    }
    return true;
  }

  if (path === '/auth/login' && method === 'POST') {
    try {
      const body = await readBody(req);
      const email = typeof body.email === 'string' ? body.email.trim() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      if (!email || !password) { json(res, 400, { error: 'Email and password are required.' }); return true; }
      const { response, data } = await supabaseRequest('token?grant_type=password', 'POST', { email, password });
      if (!response.ok || !data.access_token) { json(res, 401, { error: data.msg || data.message || 'Invalid credentials.' }); return true; }
      json(res, 200, { access_token: data.access_token, refresh_token: data.refresh_token, token_type: data.token_type, expires_in: data.expires_in, user: data.user });
    } catch (error) {
      json(res, 400, { error: error instanceof Error ? error.message : 'Login failed.' });
    }
    return true;
  }


  if (path === '/protected/dashboard' && method === 'GET') {\n    const user = await authenticateRequest(req);\n    if (!user) { json(res, 401, { error: 'Invalid or expired token' }); return true; }\n    json(res, 200, { message: 'Welcome to your dashboard.', user: { id: user.id, email: user.email } });\n    return true;\n  }\n\n  if (path === '/auth/logout' && method === 'POST') {
    const user = await authenticateRequest(req);
    if (!user) { json(res, 401, { error: 'Unauthorized. Provide a valid Bearer token.' }); return true; }
    try {
      const token = req.headers.authorization!.slice(7).trim();
      const { response, data } = await supabaseRequest('logout', 'POST', undefined, token);
      if (!response.ok) { json(res, 401, { error: data.msg || data.message || 'Logout failed.' }); return true; }
      res.writeHead(204); res.end();
    } catch (error) {
      json(res, 400, { error: error instanceof Error ? error.message : 'Logout failed.' });
    }
    return true;
  }

  return false;
}

const openApiSpec = {
  openapi: '3.0.3',
  info: { title: 'Typing Speed Game — Authentication API', version: '1.0.0', description: 'Supabase Auth REST endpoints. Use the access token returned by login as a Bearer token.' },
  servers: [{ url: 'http://localhost:4000' }],
  components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
  paths: {
    '/public/info': { get: { summary: 'Public endpoint', responses: { '200': { description: 'Public response' } } } },
    '/auth/signup': { post: { summary: 'Create an account', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['email', 'password'], properties: { email: { type: 'string', format: 'email' }, password: { type: 'string', minLength: 6 }, username: { type: 'string' } } } } } }, responses: { '201': { description: 'Account created' }, '400': { description: 'Invalid input' } } } },
    '/auth/login': { post: { summary: 'Login', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['email', 'password'], properties: { email: { type: 'string' }, password: { type: 'string' } } } } } }, responses: { '200': { description: 'Authenticated; returns access token' }, '400': { description: 'Invalid input' }, '401': { description: 'Invalid credentials' } } } },
    '/protected/profile': { get: { summary: 'Get current user', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Authenticated user' }, '401': { description: 'Unauthorized' } } } },
    '/protected/dashboard': { get: { summary: 'Protected dashboard', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Protected response' }, '401': { description: 'Unauthorized' } } } },
    '/auth/logout': { post: { summary: 'Logout and revoke current session', security: [{ bearerAuth: [] }], responses: { '204': { description: 'Logged out' }, '401': { description: 'Unauthorized' } } } },
  },
};
