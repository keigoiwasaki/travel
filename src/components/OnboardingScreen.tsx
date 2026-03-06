import { useState } from 'react'

interface Course {
  id: string
  icon: string
  label: string
  description: string
  available: boolean
}

const WORLD_COURSES: Course[] = [
  { id: 'world_countries', icon: '🌍', label: '世界各国',  description: '訪問した国を地図に記録',     available: true },
  { id: 'world_heritage',  icon: '🏛️', label: '世界遺産',  description: '世界遺産をチェックリストで記録', available: false },
  { id: 'world_mountains', icon: '⛰️', label: '世界の山',  description: '登った山を記録',              available: false },
  { id: 'world_castles',   icon: '🏯', label: '世界の城',  description: '訪れた城を記録',              available: false },
]

const JAPAN_COURSES: Course[] = [
  { id: 'japan_prefectures', icon: '🗾', label: '都道府県',   description: '訪問した都道府県を記録', available: false },
  { id: 'japan_heritage',    icon: '⛩️', label: '日本の遺産', description: '文化財・遺産を記録',    available: false },
  { id: 'japan_mountains',   icon: '🗻', label: '日本の山',   description: '登った山を記録',        available: false },
  { id: 'japan_castles',     icon: '🏯', label: '日本の城',   description: '訪れた城を記録',        available: false },
]

interface Props {
  onSelect: (course: string) => Promise<void>
}

export default function OnboardingScreen({ onSelect }: Props) {
  const [tab, setTab] = useState<'world' | 'japan'>('world')
  const [loading, setLoading] = useState(false)

  const courses = tab === 'world' ? WORLD_COURSES : JAPAN_COURSES

  const handleSelect = async (course: Course) => {
    if (!course.available || loading) return
    setLoading(true)
    await onSelect(course.id)
  }

  return (
    <div className="h-screen bg-slate-900 flex flex-col">
      {/* ヘッダー */}
      <div className="px-5 pt-12 pb-6">
        <h1 className="text-white text-2xl font-bold">コースを選ぶ</h1>
        <p className="text-slate-400 text-sm mt-1">何を記録していきますか？</p>
      </div>

      {/* タブ */}
      <div className="flex mx-4 bg-slate-800 rounded-xl p-1 mb-4">
        <button
          onClick={() => setTab('world')}
          className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
            tab === 'world' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          🌏 世界
        </button>
        <button
          onClick={() => setTab('japan')}
          className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
            tab === 'japan' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          🗾 日本
        </button>
      </div>

      {/* コース一覧 */}
      <div className="flex-1 overflow-y-auto px-4 space-y-3">
        {courses.map(course => (
          <button
            key={course.id}
            onClick={() => handleSelect(course)}
            disabled={!course.available || loading}
            className={`w-full flex items-center gap-4 p-4 rounded-2xl text-left transition-colors ${
              course.available
                ? 'bg-slate-800 hover:bg-slate-700 active:bg-slate-600'
                : 'bg-slate-800/50 cursor-not-allowed'
            }`}
          >
            <span className="text-3xl flex-shrink-0">{course.icon}</span>
            <div className="flex-1 min-w-0">
              <p className={`font-semibold text-sm ${course.available ? 'text-white' : 'text-slate-500'}`}>
                {course.label}
              </p>
              <p className={`text-xs mt-0.5 ${course.available ? 'text-slate-400' : 'text-slate-600'}`}>
                {course.description}
              </p>
            </div>
            {course.available ? (
              <span className="text-blue-400 text-lg flex-shrink-0">›</span>
            ) : (
              <span className="text-slate-600 text-xs flex-shrink-0 whitespace-nowrap">準備中</span>
            )}
          </button>
        ))}
      </div>
    </div>
  )
}
