import { createApp } from './app.js'
import { loadEnv } from './config/env.js'
import { createLogger } from './lib/logger.js'
import { createSupabaseAdmin } from './lib/supabase.js'
import { createExecutionClient } from './services/execution/executionClient.js'

const env = loadEnv()
const logger = createLogger(env.LOG_LEVEL, env.NODE_ENV === 'development')

if (!env.EXECUTION_SERVICE_TOKEN) {
  logger.warn('EXECUTION_SERVICE_TOKEN is not set; internal calls are unauthenticated (development only)')
}

const supabase = createSupabaseAdmin(env)
if (supabase) {
  logger.info({ supabaseUrl: env.SUPABASE_URL }, 'supabase.initialized')
} else {
  logger.warn('Supabase is not configured: nobody can sign in, so every execution request will be rejected')
}

const app = createApp({
  env,
  logger,
  supabase,
  executionClient: createExecutionClient({
    baseUrl: env.EXECUTION_SERVICE_URL,
    token: env.EXECUTION_SERVICE_TOKEN,
    timeoutMs: env.EXECUTION_SERVICE_TIMEOUT_MS,
    logger,
  }),
})

const server = app.listen(env.PORT, env.HOST, () => {
  logger.info({ host: env.HOST, port: env.PORT }, 'server.listening')
})

// Slow or stalled clients get 408 from Node's HTTP server.
server.requestTimeout = 60_000
server.headersTimeout = 20_000

function shutdown(signal: string) {
  logger.info({ signal }, 'server.shutting_down')
  server.close(() => process.exit(0))
  setTimeout(() => process.exit(1), 10_000).unref()
}
process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
