import 'dotenv/config'
import { app } from './app'

const PORT = Number(process.env.PORT) || 3000
// 0.0.0.0 so the process is reachable from outside a container (Render, Docker Compose).
const HOST = '0.0.0.0'

const server = app.listen(PORT, HOST, () => {
  console.log(`Server running on http://${HOST}:${PORT}`)
})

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
