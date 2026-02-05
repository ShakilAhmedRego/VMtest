"use client"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { getSupabase, UserProfile, Lead, LeadAccess, CreditLedger } from "@/lib/supabase"
import { exportToCSV } from "@/lib/csv"
import { Shield, Download, LogOut, Coins, Search, CreditCard, User } from "lucide-react"

export default function DashboardPage() {
  const router = useRouter()
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [balance, setBalance] = useState(0)
  const [leads, setLeads] = useState<Lead[]>([])
  const [accessRecords, setAccessRecords] = useState<LeadAccess[]>([])
  const [transactions, setTransactions] = useState<CreditLedger[]>([])
  const [selected, setSelected] = useState<string[]>([])
  
  const [search, setSearch] = useState("")
  const [industryFilter, setIndustryFilter] = useState("all")
  const [locationFilter, setLocationFilter] = useState("all")
  const [sizeFilter, setSizeFilter] = useState("all")
  
  const [loading, setLoading] = useState(true)
  const [msg, setMsg] = useState("")
  const [msgType, setMsgType] = useState<"success" | "error">("success")

  useEffect(() => {
    loadAll()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const loadAll = async () => {
    const sb = getSupabase()
    const { data: sessionData } = await sb.auth.getSession()
    if (!sessionData?.session) { router.push("/login"); return }
    const uid = sessionData.session.user.id

    const { data: profileData } = await sb.from("user_profiles").select("*").eq("id", uid).single()
    if (profileData) {
      const p = profileData as UserProfile
      if (p.role === "admin") { router.push("/admin"); return }
      setProfile(p)
    }

    const { data: balData } = await sb.rpc("get_user_balance", { p_user_id: uid })
    setBalance((balData as number) ?? 0)

    const { data: leadsData } = await sb.from("leads").select("*").eq("status", "available").order("created_at", { ascending: false })
    if (leadsData) setLeads(leadsData as Lead[])

    const { data: accessData } = await sb.from("lead_access").select("*").eq("user_id", uid)
    if (accessData) setAccessRecords(accessData as LeadAccess[])

    const { data: txData } = await sb.from("credit_ledger").select("*").eq("user_id", uid).order("created_at", { ascending: false }).limit(10)
    if (txData) setTransactions(txData as CreditLedger[])

    setLoading(false)
  }

  const toast = (text: string, type: "success" | "error") => {
    setMsg(text); setMsgType(type)
    setTimeout(() => setMsg(""), 4000)
  }

  const wasAccessed = (leadId: string) => accessRecords.some((r) => r.lead_id === leadId)

  const industries = ["all", ...new Set(leads.map((l) => l.industry).filter(Boolean) as string[])]
  const locations = ["all", ...new Set(leads.map((l) => l.location).filter(Boolean) as string[])]
  const sizes = ["all", ...new Set(leads.map((l) => l.company_size).filter(Boolean) as string[])]

  const filtered = leads.filter((l) => {
    const q = search.toLowerCase()
    const matchQ = !q || (l.company_name || "").toLowerCase().includes(q) || (l.contact_name || "").toLowerCase().includes(q) || (l.email || "").toLowerCase().includes(q)
    return matchQ && (industryFilter === "all" || l.industry === industryFilter) && (locationFilter === "all" || l.location === locationFilter) && (sizeFilter === "all" || l.company_size === sizeFilter)
  })

  const toggle = (id: string) =>
    setSelected((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const selectAll = () =>
    setSelected((p) => (p.length === filtered.length && filtered.length > 0 ? [] : filtered.map((l) => l.id)))

  const calcCost = () => selected.filter((id) => !wasAccessed(id)).length

  const handleDownload = async () => {
    if (!selected.length) { toast("Select at least one lead.", "error"); return }
    const cost = calcCost()
    if (cost > balance) { toast(`Not enough tokens. Need ${cost}, have ${balance}.`, "error"); return }

    const toDownload = leads.filter((l) => selected.includes(l.id))
    const rows = toDownload.map((l) => ({
      "Lead ID": l.lead_id,
      "Company": l.company_name || "",
      "Contact": l.contact_name || "",
      "Email": l.email || "",
      "Phone": l.phone || "",
      "Industry": l.industry || "",
      "Location": l.location || "",
      "Size": l.company_size || "",
      "Revenue": l.revenue_range || "",
      "Capital Need": l.capital_need || "",
    }))
    exportToCSV(rows, `verifiedmeasure_leads_${new Date().toISOString().split("T")[0]}.csv`)

    const newIds = selected.filter((id) => !wasAccessed(id))
    if (newIds.length) {
      const sb = getSupabase()
      const uid = profile!.id
      const newBal = balance - cost

      await sb.from("credit_ledger").insert({
        user_id: uid,
        amount: -cost,
        balance_after: newBal,
        type: "deduct",
        description: `Downloaded ${cost} leads`,
      })

      await sb.from("lead_access").insert(newIds.map((lid) => ({ user_id: uid, lead_id: lid, access_type: "download" })))

      await sb.from("audit_log").insert({
        user_id: uid,
        action: "download_leads",
        entity: "leads",
        details: { lead_ids: newIds, cost },
      })
    }

    setSelected([])
    toast(`Downloaded ${toDownload.length} leads! Cost: ${cost} tokens.`, "success")
    loadAll()
  }

  if (loading)
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" />
      </div>
    )

  return (
    <div className="min-h-screen bg-gray-50">
      {msg && (
        <div className="fixed top-4 right-4 z-50">
          <div className={`${msgType === "success" ? "bg-green-500" : "bg-red-500"} text-white px-5 py-3 rounded-xl shadow-lg font-medium`}>{msg}</div>
        </div>
      )}

      <div className="bg-white border-b sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center">
              <Shield className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">VerifiedMeasure</h1>
              <p className="text-xs text-gray-500">Data Distribution Platform (Enterprise DaaS)</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <User className="w-4 h-4" />
              <span className="font-medium">Client</span>
              <span className="text-gray-400">·</span>
              <span>{profile?.email}</span>
            </div>
            <button onClick={() => { getSupabase().auth.signOut(); router.push("/login") }} className="p-2 text-gray-500 hover:text-gray-700">
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-6 flex gap-6">
        {/* SIDEBAR */}
        <div className="w-80 space-y-6 flex-shrink-0">
          <div className="bg-white rounded-2xl shadow-sm border p-6">
            <div className="flex justify-between items-start mb-2">
              <h2 className="text-lg font-bold text-gray-900">Token Balance</h2>
              <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded-full font-medium">Active</span>
            </div>
            <p className="text-xs text-gray-500 mb-4">1 token = 1 new data access. Re-downloads are free.</p>
            <div className="text-5xl font-bold text-gray-900 mb-6">{balance}</div>
            <button className="w-full bg-gray-900 text-white py-2.5 rounded-xl font-semibold flex items-center justify-center gap-2 hover:bg-gray-800 mb-4">
              <CreditCard className="w-4 h-4" />
              Buy Tokens (demo)
            </button>
            <div className="border-t pt-4">
              <h3 className="text-sm font-semibold text-gray-900 mb-2">Business Rules</h3>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-600">Hybrid model (recommended)</span>
                  <div className="w-10 h-5 bg-blue-600 rounded-full relative"><div className="w-4 h-4 bg-white rounded-full absolute right-0.5 top-0.5"></div></div>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-600">Exclusive-only model</span>
                  <div className="w-10 h-5 bg-gray-300 rounded-full relative"><div className="w-4 h-4 bg-white rounded-full absolute left-0.5 top-0.5"></div></div>
                </div>
              </div>
              <p className="text-xs text-gray-500 mt-2">Hybrid: premium data is exclusive; standard allows up to 3 accesses.</p>
            </div>
            <div className="border-t mt-4 pt-4 text-xs text-gray-600">
              <div className="flex justify-between mb-1">
                <span>Visible pool (demo)</span>
                <span className="font-semibold">{leads.length}</span>
              </div>
              <div className="flex justify-between">
                <span>My downloaded leads</span>
                <span className="font-semibold">{accessRecords.length}</span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-2">Transactions</h2>
            <p className="text-xs text-gray-500 mb-4">Audit trail for token economy (demo).</p>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {transactions.length === 0 && <p className="text-xs text-gray-400 text-center py-4">No transactions yet</p>}
              {transactions.map((tx) => (
                <div key={tx.id} className="flex justify-between items-center text-xs border-b pb-2">
                  <div>
                    <div className="font-medium text-gray-700">{tx.type}</div>
                    <div className="text-gray-400">{new Date(tx.created_at).toLocaleString()}</div>
                  </div>
                  <div className={`font-bold ${tx.amount > 0 ? "text-green-600" : "text-red-600"}`}>
                    {tx.amount > 0 ? "+" : ""}{tx.amount}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* MAIN */}
        <div className="flex-1">
          <div className="bg-white rounded-2xl shadow-sm border p-6 mb-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Data Browser</h2>
            <p className="text-sm text-gray-600 mb-6">Filter/search the visible pool. Select records and export CSV. Token deduction occurs only for first-time accesses.</p>

            <div className="grid grid-cols-4 gap-3 mb-4">
              <div className="relative">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search company, contact, email..." className="w-full pl-9 pr-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <select value={industryFilter} onChange={(e) => setIndustryFilter(e.target.value)} className="px-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                {industries.map((i) => <option key={i} value={i}>{i === "all" ? "All Industries" : i}</option>)}
              </select>
              <select value={locationFilter} onChange={(e) => setLocationFilter(e.target.value)} className="px-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                {locations.map((l) => <option key={l} value={l}>{l === "all" ? "All Locations" : l}</option>)}
              </select>
              <select value={sizeFilter} onChange={(e) => setSizeFilter(e.target.value)} className="px-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                {sizes.map((s) => <option key={s} value={s}>{s === "all" ? "All sizes" : s}</option>)}
              </select>
            </div>

            <div className="flex items-center justify-between mb-4 pb-4 border-b">
              <div className="flex items-center gap-4">
                <button onClick={selectAll} className="text-sm font-medium text-blue-600 hover:underline">
                  {selected.length === filtered.length && filtered.length > 0 ? "Deselect all (filtered)" : "Select all (filtered)"}
                </button>
                <button onClick={() => setSelected([])} className="text-sm font-medium text-gray-600 hover:underline">Clear</button>
                <span className="text-sm text-gray-600">Showing <span className="font-bold">{filtered.length}</span> records</span>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-sm text-gray-600">
                  Selected: <span className="font-bold">{selected.length}</span>
                  <span className="mx-2">·</span>
                  Premium in selection: <span className="font-bold">0</span>
                </div>
                <div className="text-sm text-gray-600">
                  Token cost now: <span className="font-bold text-red-600">{calcCost()}</span> (new claims only)
                </div>
                <button onClick={handleDownload} disabled={!selected.length} className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold ${selected.length ? "bg-gray-600 text-white hover:bg-gray-700" : "bg-gray-300 text-gray-500 cursor-not-allowed"}`}>
                  <Download className="w-4 h-4" />
                  Download Selected CSV
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600 uppercase">✓</th>
                    <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600 uppercase">Company</th>
                    <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600 uppercase">Contact</th>
                    <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600 uppercase">Industry</th>
                    <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600 uppercase">Location</th>
                    <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600 uppercase">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {!filtered.length && <tr><td colSpan={6} className="px-3 py-8 text-center text-gray-500">No records found</td></tr>}
                  {filtered.map((lead) => {
                    const sel = selected.includes(lead.id)
                    const accessed = wasAccessed(lead.id)
                    return (
                      <tr key={lead.id} className="hover:bg-gray-50">
                        <td className="px-3 py-3"><input type="checkbox" checked={sel} onChange={() => toggle(lead.id)} className="w-4 h-4 accent-blue-600" /></td>
                        <td className="px-3 py-3">
                          <div className="font-semibold text-gray-900">{lead.company_name}</div>
                          <div className="text-xs text-gray-500">{lead.lead_id} · {lead.email}</div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="text-gray-700">{lead.contact_name}</div>
                          <div className="text-xs text-gray-500">{lead.phone}</div>
                        </td>
                        <td className="px-3 py-3"><span className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-xs font-medium">{lead.industry}</span></td>
                        <td className="px-3 py-3 text-gray-700">{lead.location}</td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2">
                            <span className="bg-gray-900 text-white px-2 py-1 rounded text-xs font-medium">available</span>
                            {accessed && <span className="text-xs text-green-600 font-medium">dl: 0/3</span>}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
