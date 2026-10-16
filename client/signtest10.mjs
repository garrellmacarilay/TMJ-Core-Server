import { createClient } from '@supabase/supabase-js'
const url = 'https://uglqkrgqtjmkrmqvzfez.supabase.co'
const key = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVnbHFrcmdxdGpta3JtcXZ6ZmV6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM4NDU1MjQsImV4cCI6MjA5OTQyMTUyNH0.l6DvYYYZDRog05GABgCb2zAR5qcwYFYIL157jLhkipA'
const sb = createClient(url, key)
// Try querying auth.users directly with anon key
const { data, error } = await sb.from('auth.users').select('id').limit(1)
console.log('anon auth.users query:', error ? error.message : 'OK ' + JSON.stringify(data))
// Try an RPC that doesn't exist
const { data: d2, error: e2 } = await sb.rpc('check_email_exists', { p_email: 'test@test.com' })
console.log('rpc check_email_exists:', e2 ? e2.message : JSON.stringify(d2))
