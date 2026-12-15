import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

const CACHE_DIR = path.resolve('cache');
const USER_AGENT = 'FlyRankInternship-A9/1.0 (+https://github.com/Ziyaxoxo/typing-speed-game-demo)';
const TIMEOUT_MS = 8000;
const MIN_DELAY_MS = 500;
let lastNetworkRequestAt = 0;

async function ensureDir(dir) {
  await fs.mkdir(dir, { recursive: true });
}

function cachePathFor(url) {
  const key = crypto.createHash('sha256').update(url).digest('hex');
  return path.join(CACHE_DIR, `${key}.html`);
}

async function waitForPoliteness() {
  const elapsed = Date.now() - lastNetworkRequestAt;
  if (lastNetworkRequestAt && elapsed < MIN_DELAY_MS) {
    await new Promise(resolve => setTimeout(resolve, MIN_DELAY_MS - elapsed));
  }
}

async function fetchOnce(url) {
  await waitForPoliteness();
  lastNetworkRequestAt = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': USER_AGENT, 'Accept': 'text/html,application/xhtml+xml' }
    });
    return response;
  } finally {
    clearTimeout(timer);
  }
}

export async function getHtml(url, stats, { cache = true } = {}) {
  await ensureDir(CACHE_DIR);
  const file = cachePathFor(url);

  if (cache) {
    try {
      const html = await fs.readFile(file, 'utf8');
      stats.cache_hits += 1;
      return { html, source: 'CACHE', status: 200 };
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }

  let response;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      response = await fetchOnce(url);
      if (response.status >= 500 && response.status <= 599 && attempt === 0) {
        await response.arrayBuffer();
        await new Promise(resolve => setTimeout(resolve, 1000));
        continue;
      }
      break;
    } catch (error) {
      if (attempt === 0 && (error.name === 'AbortError' || error instanceof TypeError)) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        continue;
      }
      throw error;
    }
  }

  if (!response) throw new Error('Request failed without an HTTP response');
  if (response.status !== 200) {
    throw new Error(`HTTP ${response.status} for ${url}`);
  }

  const html = await response.text();
  await fs.writeFile(file, html, 'utf8');
  stats.pages_fetched += 1;
  return { html, source: 'FETCH', status: response.status };
}

export async function getRobotsCheck() {
  await ensureDir(CACHE_DIR);
  const file = path.join(CACHE_DIR, 'robots-check.json');
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  const url = 'https://books.toscrape.com/robots.txt';
  let result;
  try {
    const response = await fetchOnce(url);
    const body = await response.text();
    result = {
      checked_at: new Date().toISOString(),
      url,
      status: response.status,
      found: response.status === 200,
      note: response.status === 200
        ? 'Robots file retrieved; review its directives before proceeding.'
        : `No successful robots file response (HTTP ${response.status}); a missing file is not permission.`,
      body
    };
  } catch (error) {
    result = {
      checked_at: new Date().toISOString(),
      url,
      status: null,
      found: false,
      note: `Robots check failed: ${error.message}. Review manually before proceeding.`,
      body: null
    };
  }
  await fs.writeFile(file, JSON.stringify(result, null, 2));
  return result;
}
