"use client"
import { createClient } from "@supabase/supabase-js"

/* ─────────────────────────────────────────────────────────────────────── */
/* DB ROW TYPES                                                              */
/* ─────────────────────────────────────────────────────────────────────── */
export interface UserProfile {
  id: string
  email: string
  name: string | null
  company: string | null
  role: string
  status: string
  created_at: string
  updated_at: string
}

export interface Lead {
  id: string
  lead_id: string
  company_name: string
  contact_name: string | null
  email: string | null
  phone: string | null
  industry: string | null
  location: string | null
  company_size: string | null
  revenue_range: string | null
  capital_need: string | null
  status: string
  quality_tier: string | null
  created_at: string
  updated_at: string
}

export interface LeadAccess {
  id: string
  user_id: string
  lead_id: string
  accessed_at: string
  access_type: string
}

export interface CreditLedger {
  id: string
  user_id: string
  amount: number
  balance_after: number
  type: string
  description: string | null
  metadata: Record<string, unknown> | null
  created_at: string
}

export interface AuditLog {
  id: string
  user_id: string | null
  action: string
  entity: string | null
  entity_id: string | null
  details: Record<string, unknown> | null
  ip_address: string | null
  user_agent: string | null
  created_at: string
}

/* ─────────────────────────────────────────────────────────────────────── */
/* SINGLETON CLIENT                                                          */
/* ─────────────────────────────────────────────────────────────────────── */
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ""
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ""

let instance: ReturnType<typeof createClient> | null = null

export function getSupabase() {
  if (!instance) {
    instance = createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  }
  return instance
}
