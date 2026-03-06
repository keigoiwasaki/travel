import { useState, useEffect, useRef } from 'react'
import { supabase, MessageRow } from '../lib/supabase'

interface Props {
  albumId: string
  userId: string
  userEmail: string
}

export default function AlbumChatScreen({ albumId, userId, userEmail }: Props) {
  const [messages, setMessages] = useState<MessageRow[]>([])
  const [loading, setLoading] = useState(true)
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      const { data } = await supabase
        .from('album_messages')
        .select('*')
        .eq('album_id', albumId)
        .order('created_at', { ascending: true })
        .limit(200)
      setMessages((data ?? []) as MessageRow[])
      setLoading(false)
    }
    load()

    // Realtime 購読
    const channel = supabase
      .channel(`chat-${albumId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'album_messages', filter: `album_id=eq.${albumId}` },
        payload => {
          setMessages(prev => [...prev, payload.new as MessageRow])
        }
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [albumId])

  // 新メッセージで自動スクロール
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSend = async () => {
    const body = input.trim()
    if (!body || sending) return
    setSending(true)
    setInput('')
    await supabase
      .from('album_messages')
      .insert({ album_id: albumId, user_id: userId, user_email: userEmail, body })
    setSending(false)
  }

  const senderName = (email: string) => email.split('@')[0]

  return (
    <div className="absolute inset-0 flex flex-col">
      {/* メッセージ一覧 */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2">
        {loading ? (
          <div className="flex items-center justify-center pt-16">
            <p className="text-slate-500 text-sm">読み込み中...</p>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center pt-16 text-center">
            <p className="text-4xl mb-3">💬</p>
            <p className="text-slate-400 text-sm">メッセージがありません</p>
            <p className="text-slate-600 text-xs mt-1">最初のメッセージを送ってみましょう</p>
          </div>
        ) : (
          messages.map(msg => {
            const isMe = msg.user_id === userId
            return (
              <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[75%] ${isMe ? 'items-end' : 'items-start'} flex flex-col gap-0.5`}>
                  {!isMe && (
                    <p className="text-slate-500 text-xs px-1">{senderName(msg.user_email)}</p>
                  )}
                  <div className={`px-3 py-2 rounded-2xl text-sm ${
                    isMe
                      ? 'bg-blue-600 text-white rounded-br-sm'
                      : 'bg-slate-700 text-slate-100 rounded-bl-sm'
                  }`}>
                    {msg.body}
                  </div>
                  <p className="text-slate-600 text-xs px-1">
                    {new Date(msg.created_at).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </div>
            )
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* 入力欄 */}
      <div className="flex-shrink-0 px-3 py-2 border-t border-slate-700 flex gap-2 items-end">
        <textarea
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend() } }}
          placeholder="メッセージを入力..."
          rows={1}
          className="flex-1 bg-slate-800 text-white text-sm rounded-2xl px-3 py-2.5 outline-none focus:ring-1 focus:ring-blue-500 resize-none"
          style={{ maxHeight: '100px', overflowY: 'auto' }}
        />
        <button
          onClick={handleSend}
          disabled={!input.trim() || sending}
          className="bg-blue-600 disabled:bg-slate-700 text-white w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 transition-colors"
        >
          ↑
        </button>
      </div>
    </div>
  )
}
