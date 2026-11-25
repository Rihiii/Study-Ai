import { supabase as defaultClient } from './supabaseClient.js'

function requireClient(client) {
  if (!client) throw new Error('Supabaseの接続設定がありません。')
  return client
}

export function createAuthRepository(client = defaultClient) {
  return {
    async getSession() {
      const { data, error } = await requireClient(client).auth.getSession()
      if (error) throw error
      return data?.session || null
    },

    subscribe(callback) {
      const { data, error } = requireClient(client).auth.onAuthStateChange((event, session) => {
        callback?.(event, session || null)
      })
      if (error) throw error
      return () => data?.subscription?.unsubscribe()
    },

    async signIn(email, password) {
      const { data, error } = await requireClient(client).auth.signInWithPassword({
        email: String(email || '').trim(),
        password,
      })
      if (error) throw error
      return data?.session || null
    },

    async signUp(email, password) {
      const { data, error } = await requireClient(client).auth.signUp({
        email: String(email || '').trim(),
        password,
      })
      if (error) throw error
      return data || {}
    },

    async signOut() {
      const { error } = await requireClient(client).auth.signOut()
      if (error) throw error
      return true
    },
  }
}

export const authRepository = createAuthRepository()
