import { createClient } from '@supabase/supabase-js'
const url = 'https://uglqkrgqtjmkrmqvzfez.supabase.co'
const key = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVnbHFrcmdxdGpta3JtcXZ6ZmV6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM4NDU1MjQsImV4cCI6MjA5OTQyMTUyNH0.l6DvYYYZDRog05GABgCb2zAR5qcwYFYIL157jLhkipA'
const sb = createClient(url, key)
// Try to query the actual schema to see what tables exist
const { data, error } = await sb.from('applicants').select('*').limit(1)
console.log('applicants:', error ? error.message : 'OK')
// Check if applicant_documents exists
const { data: ad, error: ade } = await sb.from('applicant_documents').select('*').limit(1)
console.log('applicant_documents:', ade ? ade.message : 'OK')
// Check file_assets columns
const { data: fa } = await sb.from('file_assets').select('id,bucket,storage_path,original_filename').limit(1)
console.log('file_assets:', fa)
// Check personal_information columns
const { data: pi } = await sb.from('personal_information').select('*').limit(1)
console.log('personal_information:', pi && pi[0] ? Object.keys(pi[0]) : 'empty')
// Check if applicant_legal_information exists
const { data: ali } = await sb.from('applicant_legal_information').select('*').limit(1)
console.log('applicant_legal_information:', ali)
