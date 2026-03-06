import { useState, useRef, useEffect } from 'react'
import WorldMap from './components/WorldMap'
import PhotoUpload from './components/PhotoUpload'
import PhotoPinMap from './components/PhotoPinMap'
import CountryPanel from './components/CountryPanel'
import AuthScreen from './components/AuthScreen'
import OnboardingScreen from './components/OnboardingScreen'
import AlbumListScreen from './components/AlbumListScreen'
import AlbumDetailScreen from './components/AlbumDetailScreen'
import { useTravelStore } from './hooks/useTravelStore'
import { useAuth } from './hooks/useAuth'
import { supabase } from './lib/supabase'
import { TravelPhoto } from './types'

type View = 'map' | 'pins' | 'albums' | 'add'

function RegionPhotoGrid({ photos, onUpdateComment }: { photos: TravelPhoto[]; onUpdateComment?: (id: string, comment: string) => void }) {
  const [enlargedIndex, setEnlargedIndex] = useState<number | null>(null)
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null)
  const sorted = [...photos].sort((a, b) => {
    if (!a.takenAt && !b.takenAt) return 0
    if (!a.takenAt) return 1
    if (!b.takenAt) return -1
    return new Date(a.takenAt).getTime() - new Date(b.takenAt).getTime()
  })
  if (sorted.length === 0) {
    return (
      <div className="flex items-center justify-center p-6 text-slate-500 text-sm">
        写真がありません
      </div>
    )
  }
  return (
    <>
      {enlargedIndex !== null && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center"
          onClick={() => setEnlargedIndex(null)}
        >
          <img src={sorted[enlargedIndex].dataUrl} className="max-w-[90%] max-h-[85vh] object-contain" onClick={e => e.stopPropagation()} />
          {enlargedIndex > 0 && (
            <button
              onClick={e => { e.stopPropagation(); setEnlargedIndex(enlargedIndex - 1) }}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-white text-3xl w-10 h-10 flex items-center justify-center bg-black/40 rounded-full"
            >‹</button>
          )}
          {enlargedIndex < sorted.length - 1 && (
            <button
              onClick={e => { e.stopPropagation(); setEnlargedIndex(enlargedIndex + 1) }}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-white text-3xl w-10 h-10 flex items-center justify-center bg-black/40 rounded-full"
            >›</button>
          )}
          <button onClick={() => setEnlargedIndex(null)} className="absolute top-4 right-4 text-white text-3xl w-10 h-10 flex items-center justify-center">×</button>
          <p className="absolute bottom-4 text-white/60 text-xs">{enlargedIndex + 1} / {sorted.length}</p>
        </div>
      )}
      <div className="divide-y divide-slate-700/50 overflow-y-auto">
        {sorted.map((photo, i) => (
          <div key={photo.id} className="p-2">
            <div className="flex gap-2 items-center">
              <img
                src={photo.dataUrl}
                alt={photo.filename}
                className="w-14 h-14 object-cover rounded flex-shrink-0 cursor-pointer"
                onClick={() => setEnlargedIndex(i)}
              />
              <div className="flex-1 min-w-0">
                <p className="text-white text-xs font-medium truncate">{photo.state ?? photo.city ?? '—'}</p>
                <p className="text-slate-400 text-xs mt-0.5">
                  {photo.takenAt ? new Date(photo.takenAt).toLocaleString('ja-JP', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—'}
                </p>
              </div>
            </div>
            {/* コメント（日記） */}
            {onUpdateComment && (
              editingCommentId === photo.id ? (
                <textarea
                  autoFocus
                  defaultValue={photo.comment ?? ''}
                  onBlur={e => { onUpdateComment(photo.id, e.target.value); setEditingCommentId(null) }}
                  className="mt-1.5 w-full bg-slate-700 text-white text-xs rounded px-2 py-1.5 resize-none outline-none focus:ring-1 focus:ring-blue-500"
                  rows={3}
                  placeholder="コメントを入力..."
                />
              ) : (
                <p
                  onClick={() => setEditingCommentId(photo.id)}
                  className={`mt-1.5 text-xs px-1 cursor-pointer rounded ${photo.comment ? 'text-slate-300' : 'text-slate-600 hover:text-slate-400'}`}
                >
                  {photo.comment ?? '+ コメントを追加'}
                </p>
              )
            )}
          </div>
        ))}
      </div>
    </>
  )
}

export default function App() {
  const { user, authLoading, authError, signIn, signUp, signOut, selectCourse } = useAuth()
  const { photos, loading, addPhoto, removePhoto, updateComment, clearAllPhotos, visitedCountries } = useTravelStore(user?.id ?? '')
  const [showClearConfirm, setShowClearConfirm] = useState(false)
  const [view, setView] = useState<View>('map')
  const [selectedAlbumId, setSelectedAlbumId] = useState<string | null>(null)
  const [selectedAlbumName, setSelectedAlbumName] = useState('')

  // 招待リンク参加処理（?join=TOKEN）
  useEffect(() => {
    if (!user) return
    const params = new URLSearchParams(location.search)
    const joinToken = params.get('join')
    if (!joinToken) return

    // URLパラメータを消す
    history.replaceState(null, '', location.pathname)

    const joinAlbum = async () => {
      const { data: album } = await supabase
        .from('albums')
        .select('id')
        .eq('invite_token', joinToken)
        .single()
      if (!album) return
      // 既にメンバーでなければ追加
      await supabase
        .from('album_members')
        .upsert({ album_id: album.id, user_id: user.id }, { onConflict: 'album_id,user_id' })
      // アルバムタブへ移動
      setView('albums')
    }
    joinAlbum()
  }, [user]) // eslint-disable-line react-hooks/exhaustive-deps
  const [selectedCountry, setSelectedCountry] = useState<string | null>(null)
  const [selectedCountryName, setSelectedCountryName] = useState('')
  const [selectedRegionKey, setSelectedRegionKey] = useState<string | null>(null)
  const [selectedRegionName, setSelectedRegionName] = useState('')
  // 地域クリック直後に国クリックが上書きするのを防ぐフラグ
  const regionJustClickedRef = useRef(false)
  // Leafletのステールクロージャ回避：レンダー中に同期更新するのでイベント時に常に最新値を参照できる
  const selectedRegionKeyRef = useRef<string | null>(null)
  selectedRegionKeyRef.current = selectedRegionKey

  // 地域キーに対応する写真
  const regionPhotos = selectedRegionKey
    ? photos.filter(p => {
        const key = p.stateCode ?? (p.lat != null && p.lon != null ? `${p.lat.toFixed(1)},${p.lon.toFixed(1)}` : null)
        return key === selectedRegionKey
      })
    : []
  // 地域名：ポリゴン取得時に保存した名前を優先、なければ写真メタデータから取得
  const regionName = selectedRegionName
    || regionPhotos[0]?.state
    || regionPhotos[0]?.city
    || 'この地域'
  const selectedRegionCountryCode = regionPhotos.length > 0 ? regionPhotos[0].countryCode : null

  const handleCountryClick = (code: string, name: string) => {
    // 地域クリック直後は国クリックを無視（両方のハンドラが同時発火するケースへの対策）
    if (regionJustClickedRef.current) return
    // 地域が選択中 → 地域を閉じて国パネルを開く
    if (selectedRegionKeyRef.current) {
      setSelectedRegionKey(null)
      setSelectedRegionName('')
      setSelectedCountry(code)
      setSelectedCountryName(name)
      return
    }
    if (selectedCountry === code) {
      // 同じ国を再クリック → 解除
      setSelectedCountry(null)
      setSelectedCountryName('')
    } else {
      setSelectedCountry(code)
      setSelectedCountryName(name)
      setView('map')
    }
  }

  const handleRegionClick = (key: string, name: string) => {
    regionJustClickedRef.current = true
    setTimeout(() => { regionJustClickedRef.current = false }, 100)
    // refで最新のselectedRegionKeyを参照（Leafletのステールクロージャ回避）
    if (selectedRegionKeyRef.current === key) {
      // 同じ地域を再クリック → 解除
      setSelectedRegionKey(null)
      setSelectedRegionName('')
      setSelectedCountry(null)
      setSelectedCountryName('')
    } else {
      // 別の地域 or 未選択 → 新しい地域を選択
      setSelectedCountry(null)
      setSelectedCountryName('')
      setSelectedRegionKey(key)
      setSelectedRegionName(name)
    }
  }

  // 都市ボタンから地図のリージョンをハイライト（国パネルは閉じない）
  const handleCityHighlight = (regionKey: string | null) => {
    setSelectedRegionKey(regionKey)
    setSelectedRegionName('')
  }

  const handleClosePanel = () => {
    setSelectedCountry(null)
    setSelectedCountryName('')
    setSelectedRegionKey(null)
    setSelectedRegionName('')
  }

  const handleNavClick = (v: View) => {
    setView(v)
    if (v !== 'map') {
      setSelectedCountry(null)
      setSelectedCountryName('')
      setSelectedRegionKey(null)
      setSelectedRegionName('')
    }
  }

  if (authLoading) {
    return (
      <div className="h-screen bg-slate-900 flex items-center justify-center">
        <p className="text-slate-400">読み込み中...</p>
      </div>
    )
  }

  if (!user) {
    return <AuthScreen onSignIn={signIn} onSignUp={signUp} error={authError} />
  }

  if (!user.user_metadata?.course) {
    return <OnboardingScreen onSelect={selectCourse} />
  }

  if (loading) {
    return (
      <div className="h-screen bg-slate-900 flex items-center justify-center">
        <p className="text-slate-400">読み込み中...</p>
      </div>
    )
  }

  return (
    <div className="h-screen bg-slate-900 text-white flex flex-col overflow-hidden">

      {/* メインエリア（ナビ分の余白を下に確保） */}
      <main className="flex-1 relative overflow-hidden min-h-0" style={{ paddingBottom: 'calc(56px + env(safe-area-inset-bottom, 0px))' }}>

        {/* ポリゴン地図（ピンマップ表示中は描画しない：2つのLeafletが同時に存在すると競合する） */}
        {view !== 'pins' && (
          <div className="absolute inset-0 isolate">
            <WorldMap
              visitedCountries={visitedCountries}
              selectedCountry={selectedCountry}
              selectedRegionKey={selectedRegionKey}
              selectedRegionCountryCode={selectedRegionCountryCode}
              photos={photos}
              onCountryClick={handleCountryClick}
              onRegionClick={handleRegionClick}
            />
          </div>
        )}

        {/* 訪問国数バッジ（地図上に浮かぶ） */}
        {view === 'map' && (
          <div className="absolute top-3 right-3 z-20 pointer-events-none">
            <span className="bg-slate-900/80 backdrop-blur text-green-400 text-xs font-medium px-2.5 py-1 rounded-full">
              🌍 {visitedCountries.length} カ国
            </span>
          </div>
        )}

        {/* 国詳細パネル（右サイドバー） */}
        {selectedCountry && view === 'map' && (
          <div className="absolute top-0 right-0 bottom-0 z-20 w-64 flex flex-col bg-slate-800 border-l border-slate-700 shadow-2xl">
            <CountryPanel
              countryCode={selectedCountry}
              countryName={selectedCountryName}
              photos={photos}
              onRemovePhoto={removePhoto}
              onUpdateComment={updateComment}
              onClose={handleClosePanel}
              onCityHighlight={handleCityHighlight}
            />
          </div>
        )}

        {/* 地域パネル（右サイドバー）- 国パネルが開いている時は非表示 */}
        {selectedRegionKey && !selectedCountry && view === 'map' && (
          <div className="absolute top-0 right-0 bottom-0 z-20 w-64 flex flex-col bg-slate-800 border-l border-slate-700 shadow-2xl">
            <div className="flex items-center justify-between px-3 py-3 border-b border-slate-700 flex-shrink-0">
              <div>
                {/* パンくず：国名（クリックで国全体を選択）＞ 地域名 */}
                {regionPhotos.length > 0 && (
                  <div className="flex items-center gap-1 text-xs mb-0.5">
                    <button
                      onClick={() => handleCountryClick(regionPhotos[0].countryCode, regionPhotos[0].countryName)}
                      className="text-blue-400 hover:text-blue-300 transition-colors"
                    >
                      {regionPhotos[0].countryName}
                    </button>
                    <span className="text-slate-500">›</span>
                    <span className="text-slate-300">{regionName}</span>
                  </div>
                )}
                <h2 className="text-white font-bold text-sm">{regionName}</h2>
                <p className="text-slate-400 text-xs mt-0.5">{regionPhotos.length}枚</p>
              </div>
              <button onClick={handleClosePanel} className="text-slate-400 hover:text-white w-7 h-7 flex items-center justify-center text-lg flex-shrink-0">×</button>
            </div>
            <RegionPhotoGrid photos={regionPhotos} onUpdateComment={updateComment} />
          </div>
        )}

        {/* ピンマップ */}
        {view === 'pins' && (
          <div className="absolute inset-0 isolate">
            <PhotoPinMap photos={photos} onUpdateComment={updateComment} />
          </div>
        )}

        {/* アルバム */}
        {view === 'albums' && (
          selectedAlbumId ? (
            <AlbumDetailScreen
              albumId={selectedAlbumId}
              albumName={selectedAlbumName}
              userId={user.id}
              userEmail={user.email ?? ''}
              onBack={() => { setSelectedAlbumId(null); setSelectedAlbumName('') }}
            />
          ) : (
            <AlbumListScreen
              userId={user.id}
              onOpenAlbum={(id, name) => { setSelectedAlbumId(id); setSelectedAlbumName(name) }}
            />
          )
        )}

        {/* 追加画面（地図の上に全画面オーバーレイ） */}
        {view === 'add' && (
          <div className="absolute inset-0 z-10 bg-slate-900 overflow-y-auto">
            <div className="p-3 pb-safe">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-slate-400 text-xs font-semibold uppercase tracking-wider">
                  写真を追加
                </h2>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 text-xs truncate max-w-[120px]">{user.email}</span>
                  <button
                    onClick={async () => {
                      await clearAllPhotos()
                      localStorage.removeItem('travel_state_polygons_v1')
                      await signOut()
                    }}
                    className="text-slate-500 text-xs hover:text-red-400 transition-colors whitespace-nowrap"
                  >
                    ログアウト
                  </button>
                </div>
              </div>
              <PhotoUpload onAdd={async (photo) => { await addPhoto(photo) }} />

              <div className="mt-4 bg-slate-800 rounded-xl p-4">
                <h3 className="text-slate-300 text-sm font-medium mb-2">ヒント</h3>
                <ul className="text-slate-500 text-xs space-y-1.5">
                  <li>📍 GPS付きの写真は国・都市が自動で判定されます</li>
                  <li>🖼️ 複数の写真を一度に選択できます</li>
                  <li>🗺️ 地図の国をタップすると写真が表示されます</li>
                </ul>
              </div>

              <div className="mt-3">
                <button
                  onClick={async () => {
                    if ('serviceWorker' in navigator) {
                      const regs = await navigator.serviceWorker.getRegistrations()
                      for (const reg of regs) await reg.unregister()
                    }
                    if ('caches' in window) {
                      const keys = await caches.keys()
                      await Promise.all(keys.map(k => caches.delete(k)))
                    }
                    window.location.reload()
                  }}
                  className="w-full text-slate-500 text-xs py-2 hover:text-blue-400 transition-colors"
                >
                  アプリを最新版に更新
                </button>
              </div>

              {photos.length > 0 && (
                <div className="mt-1">
                  {!showClearConfirm ? (
                    <button
                      onClick={() => setShowClearConfirm(true)}
                      className="w-full text-slate-500 text-xs py-2 hover:text-red-400 transition-colors"
                    >
                      全ての写真を削除してやり直す
                    </button>
                  ) : (
                    <div className="bg-slate-800 rounded-xl p-4 text-center space-y-3">
                      <p className="text-slate-300 text-sm">本当に全ての写真を削除しますか？</p>
                      <p className="text-slate-500 text-xs">この操作は元に戻せません</p>
                      <div className="flex gap-2">
                        <button
                          onClick={() => setShowClearConfirm(false)}
                          className="flex-1 bg-slate-700 text-slate-300 text-sm py-2 rounded-lg"
                        >
                          キャンセル
                        </button>
                        <button
                          onClick={async () => {
                            await clearAllPhotos()
                            localStorage.removeItem('travel_state_polygons_v1')
                            setShowClearConfirm(false)
                            handleClosePanel()
                          }}
                          className="flex-1 bg-red-600 hover:bg-red-700 text-white text-sm py-2 rounded-lg"
                        >
                          削除する
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* ボトムナビゲーション（固定） */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 bg-slate-800 border-t border-slate-700 pb-safe">
        <div className="flex">
          {([
            { id: 'map'    as View, icon: '🗺️', label: '地図' },
            { id: 'pins'   as View, icon: '📍', label: '写真' },
            { id: 'albums' as View, icon: '📚', label: 'アルバム' },
            { id: 'add'    as View, icon: '＋',  label: '追加' },
          ]).map((tab) => (
            <button
              key={tab.id}
              onClick={() => handleNavClick(tab.id)}
              className={`flex-1 flex flex-col items-center justify-center py-3 gap-0.5 transition-colors ${
                view === tab.id ? 'text-blue-400' : 'text-slate-500'
              }`}
            >
              <span className={`text-xl ${
                tab.id === 'add'
                  ? 'bg-blue-600 w-10 h-10 rounded-full flex items-center justify-center text-white text-2xl leading-none -mt-5 shadow-lg'
                  : ''
              }`}>
                {tab.icon}
              </span>
              <span className="text-xs font-medium">{tab.label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  )
}
