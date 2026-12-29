import 'dotenv/config'
import { app } from './app'
import { purgeDeletedFiles } from './shared/storage/deleted-files'

const PORT = Number(process.env.PORT) || 3000
// 0.0.0.0 so the process is reachable from outside a container (Render, Docker Compose).
const HOST = '0.0.0.0'

const server = app.listen(PORT, HOST, () => {
  console.log(`Server running on http://${HOST}:${PORT}`)
})

// Retry files of deleted accounts that storage could not remove at the time.
// ponytail: retried on server start and on the next account deletion; add a schedule if files ever wait for days.
void purgeDeletedFiles().catch((err) => console.error('[storage] deleted-file cleanup could not run:', err?.message))

// Render's free tier sleeps after 15 idle minutes. Request our own public URL (Render sets
// RENDER_EXTERNAL_URL) so it counts as inbound traffic; the GitHub cron in keep-alive.yml is
// the fallback that wakes a sleeping instance, since a sleeping process cannot ping itself.
// ponytail: free tier is ~744 of 750 monthly instance hours; drop this on a paid plan.
if (process.env.RENDER_EXTERNAL_URL) {
  setInterval(() => {
    fetch(`${process.env.RENDER_EXTERNAL_URL}/healthz`, { signal: AbortSignal.timeout(30_000) }).catch(() => {})
  }, 10 * 60 * 1000).unref()
}

// Graceful shutdown: Render and Docker send SIGTERM on redeploy/stop. Stop accepting
// connections, let in-flight requests finish, then exit.
function shutdown(signal: string) {
  console.log(`${signal} received, shutting down`)
  server.close(() => process.exit(0))
  server.closeIdleConnections()
  // Force exit if a request hangs past the platform's grace period.
  setTimeout(() => process.exit(1), 10_000).unref()
}
process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))
