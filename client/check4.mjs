import { createClient } from '@supabase/supabase-js'
const url = 'https://uglqkrgqtjmkrmqvzfez.supabase.co'
const key = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVnbHFrcmdxdGpta3JtcXZ6ZmV6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM4NDU1MjQsImV4cCI6MjA5OTQyMTUyNH0.l6DvYYYZDRog05GABgCb2zAR5qcwYFYIL157jLhkipA'
const sb = createClient(url, key)
// Check storage buckets via REST API
const r = await fetch(url + '/rest/v1/buckets', { headers: { apikey: key, Authorization: 'Bearer ' + key } })
console.log('buckets REST:', await r.text())
// Check if storage.objects RLS is enabled
const r2 = await fetch(url + '/rest/v1/objects?limit=1', { headers: { apikey: key, Authorization: 'Bearer ' + key } })
console.log('objects REST:', await r2.text())
