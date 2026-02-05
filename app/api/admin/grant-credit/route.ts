import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@supabase/supabase-js"

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

export async function POST(req: NextRequest) {
  try {
    const { user_id, amount } = await req.json()

    if (!user_id || !amount || amount <= 0) {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 })
    }

    const supabase = createClient(supabaseUrl, supabaseKey)

    // Get current balance
    const { data: balData, error: balErr } = await supabase.rpc("get_user_balance", { p_user_id: user_id })
    if (balErr) {
      return NextResponse.json({ error: balErr.message }, { status: 500 })
    }

    const currentBalance = (balData as number) ?? 0
    const newBalance = currentBalance + amount

    // Insert ledger entry
    const { error: ledgerErr } = await supabase.from("credit_ledger").insert({
      user_id,
      amount,
      balance_after: newBalance,
      type: "grant",
      description: `Admin granted ${amount} credits`,
    })

    if (ledgerErr) {
      return NextResponse.json({ error: ledgerErr.message }, { status: 500 })
    }

    // Audit log
    await supabase.from("audit_log").insert({
      user_id,
      action: "admin_grant_credits",
      entity: "credit_ledger",
      details: { amount, new_balance: newBalance },
    })

    return NextResponse.json({ success: true, new_balance: newBalance })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
