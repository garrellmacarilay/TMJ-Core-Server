require('dotenv').config()
const express = require('express')
const cors = require('cors')
const { supabase } = require('./lib/supabase')

const app = express()
const PORT = process.env.PORT || 3000

app.use(cors())
app.use(express.json())

app.get('/api/hello', (req, res) => {
  res.json({ message: 'Hello from Express!' })
})

app.get('/api/supabase-status', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('test_connection')
      .select('*')
      .limit(1)

    if (error) {
      return res.status(500).json({ connected: false, error: error.message })
    }

    res.json({ connected: true, data })
  } catch (err) {
    res.status(500).json({ connected: false, error: err.message })
  }
})

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`)
})
