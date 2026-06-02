import { useState, useMemo } from 'react'
import { BarChart3, Clock, Calendar, Target, TrendingUp, X } from 'lucide-react'
import { useBookStore } from '../store/bookStore'

interface StatsViewProps {
  isOpen: boolean
  onClose: () => void
}

export function StatsView({ isOpen, onClose }: StatsViewProps) {
  const books = useBookStore((s) => s.books)
  const [goalMinutes, setGoalMinutes] = useState(() => {
    try { return parseInt(localStorage.getItem('reading-goal') || '30') }
    catch { return 30 }
  })

  const stats = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10)
    const allDailyMinutes: Record<string, number> = {}
    let totalMinutes = 0
    let totalDays = 0

    books.forEach((b) => {
      if (!b.stats) return
      totalMinutes += b.stats.totalReadingTime
      Object.entries(b.stats.dailyMinutes).forEach(([date, mins]) => {
        allDailyMinutes[date] = (allDailyMinutes[date] || 0) + mins
      })
    })
    totalDays = Object.keys(allDailyMinutes).length

    // Streak
    let streak = 0
    const d = new Date()
    for (let i = 0; i < 365; i++) {
      const dateStr = d.toISOString().slice(0, 10)
      if (allDailyMinutes[dateStr] && allDailyMinutes[dateStr] > 0) {
        streak++
        d.setDate(d.getDate() - 1)
      } else break
    }

    const todayMinutes = allDailyMinutes[today] || 0
    const weeklyMinutes = Object.entries(allDailyMinutes)
      .filter(([date]) => {
        const d = new Date(date)
        const weekAgo = new Date()
        weekAgo.setDate(weekAgo.getDate() - 7)
        return d >= weekAgo
      })
      .reduce((sum, [, m]) => sum + m, 0)

    // Heatmap data (last 91 days)
    const heatmap: { date: string; minutes: number; level: number }[] = []
    for (let i = 90; i >= 0; i--) {
      const date = new Date()
      date.setDate(date.getDate() - i)
      const dateStr = date.toISOString().slice(0, 10)
      const mins = allDailyMinutes[dateStr] || 0
      heatmap.push({
        date: dateStr,
        minutes: mins,
        level: mins === 0 ? 0 : mins < 10 ? 1 : mins < 30 ? 2 : mins < 60 ? 3 : 4,
      })
    }

    return { totalMinutes, totalDays, streak, todayMinutes, weeklyMinutes, heatmap }
  }, [books])

  const finishedBooks = books.filter((b) => b.status === 'finished').length
  const readingBooks = books.filter((b) => b.status === 'reading').length

  if (!isOpen) return null

  const levelColors = [
    'bg-gray-200 dark:bg-gray-700',
    'bg-green-200 dark:bg-green-800',
    'bg-green-400 dark:bg-green-600',
    'bg-green-600',
    'bg-green-800',
  ]

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={onClose}>
      <div
        className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl p-6 w-[600px] max-w-[95vw] max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <BarChart3 size={22} /> 阅读统计
          </h2>
          <button onClick={onClose} className="p-1 hover:bg-black/5 rounded-full"><X size={20} /></button>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-4 gap-3 mb-6">
          <div className="bg-blue-50 dark:bg-blue-900/30 rounded-lg p-3 text-center">
            <Clock size={18} className="mx-auto mb-1 text-blue-500" />
            <div className="text-lg font-bold">{Math.round(stats.totalMinutes / 60)}h</div>
            <div className="text-xs opacity-60">总时长</div>
          </div>
          <div className="bg-green-50 dark:bg-green-900/30 rounded-lg p-3 text-center">
            <Calendar size={18} className="mx-auto mb-1 text-green-500" />
            <div className="text-lg font-bold">{stats.totalDays}</div>
            <div className="text-xs opacity-60">阅读天数</div>
          </div>
          <div className="bg-orange-50 dark:bg-orange-900/30 rounded-lg p-3 text-center">
            <TrendingUp size={18} className="mx-auto mb-1 text-orange-500" />
            <div className="text-lg font-bold">{stats.streak}</div>
            <div className="text-xs opacity-60">连续天数</div>
          </div>
          <div className="bg-purple-50 dark:bg-purple-900/30 rounded-lg p-3 text-center">
            <Target size={18} className="mx-auto mb-1 text-purple-500" />
            <div className="text-lg font-bold">{stats.todayMinutes}/{goalMinutes}m</div>
            <div className="text-xs opacity-60">今日目标</div>
          </div>
        </div>

        {/* Heatmap */}
        <div className="mb-6">
          <h3 className="text-sm font-semibold mb-2">阅读热力图 (近90天)</h3>
          <div className="flex flex-wrap gap-1">
            {stats.heatmap.map((day) => (
              <div
                key={day.date}
                className={`w-3.5 h-3.5 rounded-sm ${levelColors[day.level]}`}
                title={`${day.date}: ${day.minutes}分钟`}
              />
            ))}
          </div>
          <div className="flex items-center gap-1 mt-2 text-xs opacity-50">
            <span>少</span>
            {levelColors.map((c, i) => (
              <div key={i} className={`w-3 h-3 rounded-sm ${c}`} />
            ))}
            <span>多</span>
          </div>
        </div>

        {/* Books summary */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="text-center">
            <div className="text-2xl font-bold">{books.length}</div>
            <div className="text-xs opacity-60">总藏书</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-blue-500">{readingBooks}</div>
            <div className="text-xs opacity-60">在读</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-green-500">{finishedBooks}</div>
            <div className="text-xs opacity-60">已读完</div>
          </div>
        </div>

        {/* Reading goal setting */}
        <div>
          <h3 className="text-sm font-semibold mb-2">每日阅读目标</h3>
          <div className="flex items-center gap-3">
            <input type="range" min="5" max="120" step="5" value={goalMinutes}
              onChange={(e) => {
                const v = parseInt(e.target.value)
                setGoalMinutes(v)
                try { localStorage.setItem('reading-goal', String(v)) } catch {}
              }}
              className="flex-1 h-1 accent-blue-500" />
            <span className="text-sm font-medium w-16 text-right">{goalMinutes} 分钟</span>
          </div>
          <div className="mt-2">
            <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
              <div
                className="bg-blue-500 h-2 rounded-full transition-all"
                style={{ width: `${Math.min(100, (stats.todayMinutes / goalMinutes) * 100)}%` }}
              />
            </div>
            <p className="text-xs opacity-50 mt-1">
              {stats.todayMinutes >= goalMinutes ? '已完成今日目标!' : `还差 ${goalMinutes - stats.todayMinutes} 分钟`}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
