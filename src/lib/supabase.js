import { createClient } from "@supabase/supabase-js"

// Publishable key memang dirancang untuk dipakai di browser; keamanan data dijaga oleh RLS.
const url = import.meta.env.VITE_SUPABASE_URL || "https://dsjncdzdhxaagrsxeqqe.supabase.co"
const key =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_8dBcNCH3WRbYogR8AJVWKg_9E50MQU4"

export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true },
})

export const APP_NAME = import.meta.env.VITE_APP_NAME || "Sales Sharing gan"

/**
 * Ambil semua baris melewati batas 1000 baris PostgREST.
 * `build` harus mengembalikan query baru yang sudah diurutkan (order) agar paging stabil.
 */
export async function fetchAll(build, pageSize = 1000) {
  const out = []
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await build().range(from, from + pageSize - 1)
    if (error) throw error
    out.push(...data)
    if (data.length < pageSize) break
  }
  return out
}
