import { createClient } from '@supabase/supabase-js'
const url = 'https://uglqkrgqtjmkrmqvzfez.supabase.co'
const key = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVnbHFrcmdxdGpta3JtcXZ6ZmV6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM4NDU1MjQsImV4cCI6MjA5OTQyMTUyNH0.l6DvYYYZDRog05GABgCb2zAR5qcwYFYIL157jLhkipA'
const sb = createClient(url, key)
// fresh email
const e1 = 'fresh' + Date.now() + '@tmj.com'
const { data: d1, error: e1err } = await sb.auth.signUp({ email: e1, password: 'TempPass123!' })
console.log('fresh signup:', d1?.user?.id, 'err:', e1err?.message)
// immediate duplicate of same email
const { data: d2, error: e2err } = await sb.auth.signUp({ email: e1, password: 'TempPass123!' })
console.log('dup signup:', d2?.user?.id, 'err:', e2err?.message)
console.log('dup status:', e2err?.status)
