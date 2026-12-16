import { ConfigService } from '@nestjs/config';
import { createApp } from './app.js';
import { EnvironmentVariables } from './config/env.validation.js';

const app = await createApp();
const config = app.get(ConfigService<EnvironmentVariables, true>);
// 0.0.0.0, not localhost: the server must be reachable from outside its
// container.
await app.listen(config.get('BACKEND_PORT', { infer: true }), '0.0.0.0');
