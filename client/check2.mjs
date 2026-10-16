import { createClient } from '@supabase/supabase-js'
const url = 'https://uglqkrgqtjmkrmqvzfez.supabase.co'
const key = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVnbHFrcmdxdGpta3JtcXZ6ZmV6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM4NDU1MjQsImV4cCI6MjA5OTQyMTUyNH0.l6DvYYYZDRog05GABgCb2zAR5qcwYFYIL157jLhkipA'
const sb = createClient(url, key)
const { data: pol } = await sb.from('pg_policy').select('polname, polcmd, polroles').limit(30)
console.log('policies:', pol?.map(p=>p.polname))
const { data: fa } = await sb.from('file_assets').select('*').limit(1)
console.log('file_assets cols:', fa && fa[0] ? Object.keys(fa[0]) : 'empty')
const { data: ap } = await sb.from('applicants').select('*').limit(1)
console.log('applicants cols:', ap && ap[0] ? Object.keys(ap[0]) : 'empty')
const { data: pi } = await sb.from('personal_information').select('*').limit(1)
console.log('personal_information cols:', pi && pi[0] ? Object.keys(pi[0]) : 'empty')
