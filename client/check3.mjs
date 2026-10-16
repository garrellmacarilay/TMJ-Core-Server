import { createClient } from '@supabase/supabase-js'
const url = 'https://uglqkrgqtjmkrmqvzfez.supabase.co'
const key = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVnbHFrcmdxdGpta3JtcXZ6ZmV6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM4NDU1MjQsImV4cCI6MjA5OTQyMTUyNH0.l6DvYYYZDRog05GABgCb2zAR5qcwYFYIL157jLhkipA'
const sb = createClient(url, key)
// Check if storage.objects has RLS enabled
const { data, error } = await sb.from('objects').select('*').limit(1)
console.log('storage.objects select:', error ? error.message : `OK ${data?.length}`)
// Check file_assets insert
const { data: fa, error: fae } = await sb.from('file_assets').insert({ original_filename: 'test.txt' }).select()
console.log('file_assets insert:', fae ? fae.message : JSON.stringify(fa))
// Check applicants insert
const { data: ap, error: ape } = await sb.from('applicants').insert({ application_no: 'TEST-1', profile_id: '00000000-0000-0000-0000-000000000000' }).select()
console.log('applicants insert:', ape ? ape.message : JSON.stringify(ap))
