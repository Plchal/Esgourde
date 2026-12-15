import { createApp } from './app.js';

const app = await createApp();
// 0.0.0.0, not localhost: the server must be reachable from outside its
// container.
await app.listen(Number(process.env.BACKEND_PORT ?? 3000), '0.0.0.0');
