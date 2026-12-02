import cors from 'cors'
import express from 'express'
import multer from 'multer'

const app = express()
const port = 3000
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
})

app.use(cors())
app.use(express.json({ limit: '25mb' }))

app.post('/api/ai/change-hair', upload.single('image'), async (req, res) => {
  if (!req.file || !req.file.mimetype.startsWith('image/')) {
    return res.status(400).json({ message: '请上传有效的图片文件。' })
  }

  await new Promise((resolve) => setTimeout(resolve, 3_000))

  const generatedImageUrl = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`
  return res.json({
    status: 'success',
    data: { generatedImageUrl },
  })
})

app.post('/api/consultations', (req, res) => {
  console.log('Consultation received:', req.body)
  res.json({ status: 'success', consultationId: 'AI001' })
})

app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ message: '图片大小不能超过 25 MB。' })
  }

  console.error('Request failed:', error)
  return res.status(500).json({ message: '服务器处理请求时出错。' })
})

app.listen(port, '127.0.0.1', () => {
  console.log(`Mock API server listening at http://127.0.0.1:${port}`)
})
