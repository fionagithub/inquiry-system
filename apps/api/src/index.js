import express from 'express'
import cors from 'cors'
import morgan from 'morgan'
import inquiryRoutes from './routes/inquiries.js'
import fileRoutes from './routes/files.js'

const app = express()
const PORT = process.env.PORT || 3000

app.use(cors())
app.use(express.json())
app.use(morgan('dev'))

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() })
})

app.use('/api/inquiries', inquiryRoutes)
app.use('/api/files', fileRoutes)

// 统一错误处理
app.use((err, req, res, next) => {
  console.error(err)
  res.status(500).json({ message: '服务器内部错误' })
})

app.listen(PORT, () => {
  console.log(`[api] 服务已启动: http://localhost:${PORT}`)
})
