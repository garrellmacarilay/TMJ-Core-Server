import { createClient } from '@supabase/supabase-js'
const url = 'https://uglqkrgqtjmkrmqvzfez.supabase.co'
const key = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVnbHFrcmdxdGpta3JtcXZ6ZmV6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM4NDU1MjQsImV4cCI6MjA5OTQyMTUyNH0.l6DvYYYZDRog05GABgCb2zAR5qcwYFYIL157jLhkipA'
const sb = createClient(url, key)
const tables = ['applicants','applicant_documents','applicant_legal_information','applicant_educational_background','applicant_employment_history','personal_information','profiles','roles','notifications','logs','file_assets','requirements','categories']
for (const t of tables) {
  const { data, error } = await sb.from(t).select('*').limit(1)
  console.log(t, error ? `ERR: ${error.message}` : `OK (${data.length})`)
}
const { data: buckets } = await sb.storage.listBuckets()
console.log('buckets:', buckets?.map(b=>b.id))
