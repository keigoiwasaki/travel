import { useState, useEffect } from 'react'
import { User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

function toJapanese(message: string): string {
  if (message.includes('Invalid login credentials')) return 'メールアドレスまたはパスワードが正しくありません'
  if (message.includes('Email not confirmed')) return 'メールの確認が完了していません'
  if (message.includes('User already registered')) return 'このメールアドレスはすでに登録されています'
  if (message.includes('Password should be at least')) return 'パスワードは6文字以上にしてください'
  if (message.includes('Unable to validate email address')) return '有効なメールアドレスを入力してください'
  if (message.includes('Email rate limit exceeded')) return 'しばらく時間をおいて再試行してください'
  return message
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [authError, setAuthError] = useState<string | null>(null)

  useEffect(() => {
    // 初期セッション確認
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null)
      setAuthLoading(false)
    })

    // トークン自動リフレッシュ + 状態変化監視
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })

    return () => subscription.unsubscribe()
  }, [])

  const signIn = async (email: string, password: string) => {
    setAuthError(null)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) setAuthError(toJapanese(error.message))
  }

  const signUp = async (email: string, password: string) => {
    setAuthError(null)
    const { error } = await supabase.auth.signUp({ email, password })
    if (error) setAuthError(toJapanese(error.message))
  }

  const signOut = async () => {
    await supabase.auth.signOut()
  }

  const selectCourse = async (course: string) => {
    const { data } = await supabase.auth.updateUser({ data: { course } })
    if (data.user) setUser(data.user)
  }

  return { user, authLoading, authError, signIn, signUp, signOut, selectCourse }
}
