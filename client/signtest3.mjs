import { createClient } from '@supabase/supabase-js'
const url = 'https://uglqkrgqtjmkrmqvzfez.supabase.co'
const key = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVnbHFrcmdxdGpta3JtcXZ6ZmV6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM4NDU1MjQsImV4cCI6MjA5OTQyMTUyNH0.l6DvYYYZDRog05GABgCb2zAR5qcwYFYIL157jLhkipA'
const sb = createClient(url, key)
// Check if email confirmation is required - try to get session right after signup
const { data: d, error: e } = await sb.auth.signUp({ email: 'testuser1@tmj.com', password: 'TempPass123!' })
console.log('signup:', d?.user?.id, 'email_confirmed:', d?.user?.email_confirmed_at, 'err:', e?.message)
const { data: s } = await sb.auth.getSession()
console.log('session after signup:', s?.session ? 'HAS SESSION' : 'NO SESSION')
