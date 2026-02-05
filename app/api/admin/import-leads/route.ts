import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@supabase/supabase-js"

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

export async function POST(req: NextRequest) {
  try {
    const { rows } = await req.json()

    if (!rows || !Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json({ error: "Invalid input: rows required" }, { status: 400 })
    }

    const supabase = createClient(supabaseUrl, supabaseKey)

    // Verify admin role (server-side enforcement)
    const { data: sessionData } = await supabase.auth.getSession()
    if (!sessionData?.session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { data: profileData, error: profileErr } = await supabase
      .from("user_profiles")
      .select("role")
      .eq("id", sessionData.session.user.id)
      .single()

    if (profileErr || !profileData || (profileData as { role: string }).role !== "admin") {
      return NextResponse.json({ error: "Forbidden: admin only" }, { status: 403 })
    }

    // Validate and normalize rows
    const validatedRows = rows.map((row: Record<string, unknown>, idx: number) => ({
      lead_id: row.lead_id || `LEAD-${Date.now()}-${idx}`,
      company_name: row.company_name || row.company || "Unknown",
      contact_name: row.contact_name || row.contact || null,
      email: row.email || null,
      phone: row.phone || null,
      industry: row.industry || null,
      location: row.location || null,
      company_size: row.company_size || null,
      revenue_range: row.revenue_range || row.revenue || null,
      capital_need: row.capital_need || null,
      status: "available",
      quality_tier: row.quality_tier || "standard",
    }))

    // Insert leads
    const { error: insertErr } = await supabase.from("leads").insert(validatedRows)

    if (insertErr) {
      return NextResponse.json({ error: insertErr.message }, { status: 500 })
    }

    // Audit log
    await supabase.from("audit_log").insert({
      user_id: sessionData.session.user.id,
      action: "admin_import_leads",
      entity: "leads",
      details: { count: validatedRows.length },
    })

    return NextResponse.json({ success: true, imported: validatedRows.length })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
