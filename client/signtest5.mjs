import { createClient } from '@supabase/supabase-js'
const url = 'https://uglqkrgqtjmkrmqvzfez.supabase.co'
const key = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVnbHFrcmdxdGpta3JtcXZ6ZmV6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM4NDU1MjQsImV4cCI6MjA5OTQyMTUyNH0.l6DvYYYZDRog05GABgCb2zAR5qcwYFYIL157jLhkipA'
const sb = createClient(url, key)
const email = 'applicant' + Date.now() + '@tmj.com'
const { data, error } = await sb.auth.signUp({ email, password: 'TempPass123!' })
console.log('signup:', data?.user?.id, 'err:', error?.message)
console.log('session:', JSON.stringify(data?.session))
console.log('email_confirmed_at:', data?.user?.email_confirmed_at)
console.log('user_metadata:', JSON.stringify(data?.user?.user_metadata))
// Check if profile was auto-created
const { data: prof } = await sb.from('profiles').select('*').eq('id', data?.user?.id).single()
console.log('profile:', prof ? JSON.stringify(prof) : 'NOT FOUND')
