import { createClient } from '@supabase/supabase-js'
const url = 'https://uglqkrgqtjmkrmqvzfez.supabase.co'
const key = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVnbHFrcmdxdGpta3JtcXZ6ZmV6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM4NDU1MjQsImV4cCI6MjA5OTQyMTUyNH0.l6DvYYYZDRog05GABgCb2zAR5qcwYFYIL157jLhkipA'
const sb = createClient(url, key)
const { data: d1, error: e1 } = await sb.auth.signUp({ email: 'garrell@tmj.com', password: 'TempPass123!' })
console.log('signup1:', d1?.user?.id, 'err:', e1?.message)
const { data: d2, error: e2 } = await sb.auth.signUp({ email: 'notanemail', password: 'TempPass123!' })
console.log('signup2(invalid email):', d2?.user?.id, 'err:', e2?.message)
const { data: d3, error: e3 } = await sb.auth.signUp({ email: 'garrell2@tmj.com', password: '123' })
console.log('signup3(weak pw):', d3?.user?.id, 'err:', e3?.message)
const { data: d4, error: e4 } = await sb.auth.signUp({ email: 'garrell@tmj.com', password: 'TempPass123!' })
console.log('signup4(dup):', d4?.user?.id, 'err:', e4?.message)
