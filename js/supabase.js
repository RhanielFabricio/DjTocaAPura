import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const SUPABASE_URL = 'https://gfwicttlbwedrbqpgivd.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imdmd2ljdHRsYndlZHJicXBnaXZkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI5NDIxMzMsImV4cCI6MjA5ODUxODEzM30.KivWIJTAqnumELJ1ZISVnM8toQNpGu4TRTS8woVyLQc'

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
