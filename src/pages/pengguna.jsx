import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"
import { Info, ShieldCheck } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/hooks/use-auth"
import { errMsg, tanggal } from "@/lib/utils"
import { EmptyState, PageHeader, Spinner } from "@/components/common"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { NativeSelect } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

export default function PenggunaPage() {
  const { user, reloadProfile } = useAuth()
  const [rows, setRows] = useState(null)
  const [busyId, setBusyId] = useState(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("profiles").select("*").order("created_at")
    if (error) toast.error(errMsg(error))
    setRows(data ?? [])
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function update(p, patch) {
    setBusyId(p.id)
    const { error } = await supabase.from("profiles").update(patch).eq("id", p.id)
    setBusyId(null)
    if (error) return toast.error(errMsg(error))
    toast.success("Pengguna diperbarui")
    await load()
    if (p.id === user?.id) reloadProfile()
  }

  return (
    <>
      <PageHeader title="Pengguna" description="Atur peran dan status akun. Hanya admin yang bisa melihat halaman ini." />

      <Card className="mb-4 border-sky-200 bg-sky-50">
        <CardContent className="flex gap-3 py-4 text-sm text-sky-900">
          <Info className="mt-0.5 size-4 shrink-0" />
          <p>
            Untuk menambah pengguna baru, buat akun di Supabase Dashboard → Authentication → Users →
            “Add user”. Akun baru otomatis berperan <b>staf</b> dan muncul di daftar ini. Staf bisa
            mencatat penjualan; hanya admin yang bisa mengubah produk, menghapus transaksi, dan mengelola
            pengguna.
          </p>
        </CardContent>
      </Card>

      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nama</TableHead>
              <TableHead>Peran</TableHead>
              <TableHead>Aktif</TableHead>
              <TableHead className="hidden sm:table-cell">Bergabung</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows === null ? (
              <TableRow>
                <TableCell colSpan={4} className="py-10 text-center">
                  <Spinner className="mx-auto" />
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4}>
                  <EmptyState icon={ShieldCheck} title="Belum ada pengguna" />
                </TableCell>
              </TableRow>
            ) : (
              rows.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <span className="font-semibold">{p.nama || "(tanpa nama)"}</span>
                    {p.id === user?.id && (
                      <Badge variant="outline" className="ml-2">
                        Anda
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <NativeSelect
                      value={p.role}
                      disabled={busyId === p.id}
                      onChange={(e) => update(p, { role: e.target.value })}
                      className="h-8 w-28"
                    >
                      <option value="admin">Admin</option>
                      <option value="staf">Staf</option>
                    </NativeSelect>
                  </TableCell>
                  <TableCell>
                    <Switch
                      checked={p.aktif}
                      disabled={busyId === p.id}
                      onCheckedChange={(v) => update(p, { aktif: v })}
                      aria-label="Aktif"
                    />
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">{tanggal(p.created_at)}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>
    </>
  )
}
