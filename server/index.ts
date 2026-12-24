// Chạy: npm start (sau npm run build để có giao diện), hoặc npm run dev:server khi đang code.
import { mkdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { dirname, join } from 'node:path'
import { createApp, openDb } from './app.ts'

const dbPath = process.env.DB_PATH ?? join(import.meta.dirname, 'data', 'app.db')
const port = Number(process.env.PORT ?? 8787)

mkdirSync(dirname(dbPath), { recursive: true })
const app = createApp(openDb(dbPath), { distDir: join(import.meta.dirname, '..', 'dist') })

createServer(app).listen(port, () => {
  console.log(`Graph Input Lab chạy tại http://localhost:${port} (CSDL: ${dbPath})`)
})
