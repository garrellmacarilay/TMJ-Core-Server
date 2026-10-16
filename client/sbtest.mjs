import { createClient } from '@supabase/supabase-js'
const url = 'https://uglqkrgqtjmkrmqvzfez.supabase.co'
const key = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVnbHFrcmdxdGpta3JtcXZ6ZmV6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM4NDU1MjQsImV4cCI6MjA5OTQyMTUyNH0.l6DvYYYZDRog05GABgCb2zAR5qcwYFYIL157jLhkipA'
const sb = createClient(url, key)
const { data, error } = await sb.storage.listBuckets()
console.log('buckets:', JSON.stringify(data), 'err:', error?.message)
const { data: u, error: ue } = await sb.auth.signUp({ email: 'agenttest+uaa@example.com', password: 'TempPass123!' })
console.log('signup:', JSON.stringify(u?.user?.id), 'err:', ue?.message)
