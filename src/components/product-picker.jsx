import { useEffect, useRef, useState } from "react"
import { Search } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useDebounce } from "@/hooks/use-debounce"
import { cn, rupiah } from "@/lib/utils"
import { Spinner } from "@/components/common"

const SENTUH = typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches

/**
 * Pencarian produk memakai fungsi search_products (tahan typo spasi/strip, kode, brand).
 * `dalamKeranjang`: { [product_id]: qty } untuk menandai produk yang sudah dipilih.
 */
export function ProductPicker({ onSelect, autoFocus, inputRef: externalRef, dalamKeranjang = {} }) {
  const [q, setQ] = useState("")
  const dq = useDebounce(q.trim(), 220)
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const localRef = useRef(null)
  const inputRef = externalRef ?? localRef
  const listRef = useRef(null)

  useEffect(() => {
    let cancel = false
    if (!dq) {
      setItems([])
      return
    }
    setLoading(true)
    supabase
      .rpc("search_products", { p_query: dq, p_limit: 20, p_only_active: true })
      .then(({ data, error }) => {
        if (cancel) return
        setLoading(false)
        setItems(error ? [] : data)
        setActive(0)
      })
    return () => {
      cancel = true
    }
  }, [dq])

  useEffect(() => {
    listRef.current?.querySelector(`[data-idx="${active}"]`)?.scrollIntoView({ block: "nearest" })
  }, [active])

  function pick(p) {
    onSelect(p)
    setQ("")
    setItems([])
    setOpen(false)
    // HP: tutup keyboard agar keranjang langsung terlihat; komputer: tetap siap mengetik
    if (SENTUH) inputRef.current?.blur()
    else inputRef.current?.focus()
  }

  function onKeyDown(e) {
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setOpen(true)
      setActive((a) => Math.min(a + 1, items.length - 1))
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === "Enter") {
      e.preventDefault()
      if (items[active]) pick(items[active])
    } else if (e.key === "Escape") {
      setOpen(false)
    }
  }

  const show = open && q.trim() !== ""

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" />
      <input
        ref={inputRef}
        autoFocus={autoFocus}
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={onKeyDown}
        placeholder="Cari produk, brand, atau kode…"
        enterKeyHint="search"
        autoComplete="off"
        className="h-12 w-full rounded-2xl border border-input bg-card pr-11 pl-12 text-base shadow-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
        role="combobox"
        aria-expanded={show}
        aria-autocomplete="list"
      />
      {loading && <Spinner className="absolute top-1/2 right-4 -translate-y-1/2" />}

      {show && (
        <div
          ref={listRef}
          className="absolute z-40 mt-1.5 max-h-80 w-full overflow-y-auto rounded-2xl border bg-popover p-1.5 shadow-lg"
          role="listbox"
        >
          {items.length === 0 && !loading && dq && (
            <p className="px-3 py-6 text-center text-xs text-muted-foreground">
              Produk “{dq}” tidak ditemukan
            </p>
          )}
          {items.map((p, i) => {
            const n = dalamKeranjang[p.id] || 0
            return (
              <button
                type="button"
                key={p.id}
                data-idx={i}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(p)}
                className={cn(
                  "flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-left",
                  i === active && "bg-accent",
                )}
              >
                <span className="min-w-0">
                  <span className="line-clamp-2 block text-xs leading-snug font-semibold">{p.nama}</span>
                  <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                    {p.brand || "Tanpa brand"}
                    {p.sku ? ` · ${p.sku}` : ""}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-xs font-bold tabular">{rupiah(p.harga)}</span>
                  {n > 0 && (
                    <span className="mt-0.5 inline-block rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground">
                      Di keranjang ×{n}
                    </span>
                  )}
                </span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
