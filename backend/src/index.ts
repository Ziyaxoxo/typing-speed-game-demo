import 'dotenv/config';
import { createYoga } from 'graphql-yoga';
import { createServer } from 'http';
import { schema } from './schema.js';
import { createContext } from './context.js';
import { handleRestAuth } from './rest-auth.js';

const PORT = process.env.PORT || 4000;

const yoga = createYoga({
  schema,
  context: createContext,
  graphqlEndpoint: '/graphql',
  landingPage: true,
  cors: {
    origin: '*',
    credentials: true,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  },
});

const server = createServer(async (req, res) => {
  try {
    const handled = await handleRestAuth(req, res);
    if (!handled) yoga(req, res);
  } catch (error) {
    console.error('Request failed:', error);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Internal server error' }));
    }
  }
});

server.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
  console.log(`GraphQL: http://localhost:${PORT}/graphql`);
  console.log(`Swagger: http://localhost:${PORT}/docs`);
});
