import { createContext, useCallback, useContext, useEffect, useState } from "react"
import { toast } from "sonner"
import { supabase } from "@/lib/supabase"
import { errMsg } from "@/lib/utils"

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  // undefined = masih memeriksa sesi
  const [session, setSession] = useState(undefined)
  const [profile, setProfile] = useState(null)
  const [profileFor, setProfileFor] = useState(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => subscription.unsubscribe()
  }, [])

  const uid = session?.user?.id ?? null

  const loadProfile = useCallback(async () => {
    if (!uid) {
      setProfile(null)
      setProfileFor(null)
      return
    }
    const { data, error } = await supabase.from("profiles").select("*").eq("id", uid).maybeSingle()
    if (error) toast.error(errMsg(error))
    setProfile(data ?? null)
    setProfileFor(uid)
  }, [uid])

  useEffect(() => {
    loadProfile()
  }, [loadProfile])

  const value = {
    session,
    user: session?.user ?? null,
    profile,
    isAdmin: profile?.role === "admin" && profile?.aktif,
    loading: session === undefined || (uid !== null && profileFor !== uid),
    reloadProfile: loadProfile,
    signOut: () => supabase.auth.signOut(),
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth harus dipakai di dalam AuthProvider")
  return ctx
}
