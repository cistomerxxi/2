import { useEffect, useState } from "react"
import { Link, useNavigate } from "react-router"
import { toast } from "sonner"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { ArrowRight, Package, ReceiptText, ShoppingCart, TrendingUp, Users, Wallet } from "lucide-react"
import { fetchAll, supabase } from "@/lib/supabase"
import { addDays, errMsg, isoDate, noNota, rupiah, rupiahSingkat, tanggal } from "@/lib/utils"
import { PageHeader, EmptyState } from "@/components/common"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Badge } from "@/components/ui/badge"

const RANGE = 30

function Stat({ icon: Icon, label, value, sub, accent }) {
  return (
    <Card>
      <CardContent className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <p className="mt-1.5 truncate text-2xl font-extrabold tabular">{value}</p>
          {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
        </div>
        <div className={`rounded-lg p-2.5 ${accent ? "bg-highlight/30 text-amber-900" : "bg-accent text-accent-foreground"}`}>
          <Icon className="size-5" />
        </div>
      </CardContent>
    </Card>
  )
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-sm shadow-md">
      <p className="font-semibold">{label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="tabular text-muted-foreground">
          {p.name}: <span className="font-bold text-foreground">{p.dataKey === "trx" ? p.value : rupiah(p.value)}</span>
        </p>
      ))}
    </div>
  )
}

export default function DashboardPage() {
  const [data, setData] = useState(null)
  const navigate = useNavigate()

  useEffect(() => {
    const today = new Date()
    const from = isoDate(addDays(today, -(RANGE - 1)))
    const todayIso = isoDate(today)

    Promise.all([
      fetchAll(() => supabase.from("sales").select("id,tanggal,total").gte("tanggal", from).order("id")),
      fetchAll(() =>
        supabase
          .from("sale_items")
          .select("nama_produk,qty,subtotal,sales!inner(tanggal)")
          .gte("sales.tanggal", from)
          .order("id"),
      ),
      supabase.from("products").select("id", { count: "exact", head: true }).eq("aktif", true),
      supabase.from("customers").select("id", { count: "exact", head: true }),
      supabase
        .from("sales")
        .select("id,tanggal,total,metode_bayar,customers(nama)")
        .order("created_at", { ascending: false })
        .limit(6),
    ])
      .then(([sales, items, prod, cust, recent]) => {
        const byDay = new Map()
        for (let i = 0; i < RANGE; i++) {
          const d = isoDate(addDays(new Date(from + "T00:00:00"), i))
          byDay.set(d, { tanggal: d, omzet: 0, trx: 0 })
        }
        let omzet = 0
        let omzetHariIni = 0
        let trxHariIni = 0
        for (const s of sales) {
          const t = Number(s.total) || 0
          omzet += t
          const row = byDay.get(s.tanggal)
          if (row) {
            row.omzet += t
            row.trx += 1
          }
          if (s.tanggal === todayIso) {
            omzetHariIni += t
            trxHariIni += 1
          }
        }
        const prodMap = new Map()
        for (const it of items) {
          const cur = prodMap.get(it.nama_produk) ?? { nama: it.nama_produk, omzet: 0, qty: 0 }
          cur.omzet += Number(it.subtotal) || 0
          cur.qty += Number(it.qty) || 0
          prodMap.set(it.nama_produk, cur)
        }
        const top = [...prodMap.values()].sort((a, b) => b.omzet - a.omzet).slice(0, 6)

        setData({
          series: [...byDay.values()].map((r) => ({
            ...r,
            label: tanggal(r.tanggal, { day: "2-digit", month: "short" }),
          })),
          omzet,
          trx: sales.length,
          omzetHariIni,
          trxHariIni,
          rata: sales.length ? omzet / sales.length : 0,
          produkAktif: prod.count ?? 0,
          pelanggan: cust.count ?? 0,
          top,
          recent: recent.data ?? [],
        })
      })
      .catch((e) => toast.error(errMsg(e)))
  }, [])

  return (
    <>
      <PageHeader title="Dashboard" description={`Ringkasan ${RANGE} hari terakhir`}>
        <Button onClick={() => navigate("/kasir")}>
          <ShoppingCart /> Transaksi baru
        </Button>
      </PageHeader>

      {!data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
          <Skeleton className="h-80 rounded-xl sm:col-span-2 xl:col-span-4" />
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat
              icon={Wallet}
              label="Omzet hari ini"
              value={rupiah(data.omzetHariIni)}
              sub={`${data.trxHariIni} transaksi`}
              accent
            />
            <Stat
              icon={TrendingUp}
              label={`Omzet ${RANGE} hari`}
              value={rupiah(data.omzet)}
              sub={`${data.trx} transaksi · rata-rata ${rupiah(data.rata)}`}
            />
            <Stat icon={Package} label="Produk aktif" value={data.produkAktif.toLocaleString("id-ID")} />
            <Stat icon={Users} label="Pelanggan" value={data.pelanggan.toLocaleString("id-ID")} />
          </div>

          <div className="grid gap-6 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <CardHeader>
                <CardTitle>Omzet harian</CardTitle>
                <CardDescription>{RANGE} hari terakhir</CardDescription>
              </CardHeader>
              <CardContent className="h-72 pl-1">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="gOmzet" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke="var(--border)" />
                    <XAxis
                      dataKey="label"
                      tickLine={false}
                      axisLine={false}
                      fontSize={11}
                      interval="preserveStartEnd"
                      minTickGap={24}
                      stroke="var(--muted-foreground)"
                    />
                    <YAxis
                      tickFormatter={rupiahSingkat}
                      tickLine={false}
                      axisLine={false}
                      fontSize={11}
                      width={56}
                      stroke="var(--muted-foreground)"
                    />
                    <Tooltip content={<ChartTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="omzet"
                      name="Omzet"
                      stroke="var(--chart-1)"
                      strokeWidth={2.5}
                      fill="url(#gOmzet)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Produk terlaris</CardTitle>
                <CardDescription>Berdasarkan omzet</CardDescription>
              </CardHeader>
              <CardContent className="h-72 pl-1">
                {data.top.length === 0 ? (
                  <EmptyState icon={Package} title="Belum ada penjualan" />
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.top} layout="vertical" margin={{ left: 0, right: 12 }}>
                      <XAxis type="number" hide />
                      <YAxis
                        type="category"
                        dataKey="nama"
                        width={120}
                        tickLine={false}
                        axisLine={false}
                        fontSize={11}
                        tickFormatter={(v) => (v.length > 18 ? `${v.slice(0, 17)}…` : v)}
                      />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--muted)" }} />
                      <Bar dataKey="omzet" name="Omzet" fill="var(--chart-2)" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Transaksi terbaru</CardTitle>
              </div>
              <Link to="/penjualan" className="flex items-center gap-1 text-sm font-semibold text-primary">
                Semua <ArrowRight className="size-4" />
              </Link>
            </CardHeader>
            <CardContent className="pt-3">
              {data.recent.length === 0 ? (
                <EmptyState icon={ReceiptText} title="Belum ada transaksi">
                  Transaksi dari halaman Kasir akan muncul di sini.
                </EmptyState>
              ) : (
                <ul className="divide-y">
                  {data.recent.map((s) => (
                    <li key={s.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="font-semibold">{s.customers?.nama || "Umum"}</p>
                        <p className="text-xs text-muted-foreground">
                          {noNota(s.id)} · {tanggal(s.tanggal)}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        {s.metode_bayar && <Badge variant="secondary">{s.metode_bayar}</Badge>}
                        <span className="font-bold tabular">{rupiah(s.total)}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </>
  )
}
