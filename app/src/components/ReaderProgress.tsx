interface Chapter {
  label: string
  progress: number
}

interface ReaderProgressProps {
  progress: number
  isIdle: boolean
  isDark: boolean
  isLocationsReady?: boolean
  onProgressChange?: (progress: number) => void
  chapters?: Chapter[]
  currentChapter?: string
  estimatedMinutes?: number
}

export function ReaderProgress({
  progress, isIdle, isDark, isLocationsReady = true,
  onProgressChange, chapters, currentChapter, estimatedMinutes,
}: ReaderProgressProps) {
  return (
    <div
      className={`absolute bottom-0 left-0 right-0 z-20 transition-all duration-500 ${
        isIdle ? 'translate-y-full opacity-0' : 'translate-y-0 opacity-100'
      } ${isDark ? 'bg-[#1e1e1e]/90 border-gray-800' : 'bg-white/90 border-gray-200 backdrop-blur'} border-t`}
    >
      <div className="w-full max-w-4xl mx-auto px-6 lg:px-12 py-2">
        {(currentChapter || estimatedMinutes !== undefined) && (
          <div className="flex justify-between items-center mb-1 text-xs opacity-60">
            <span>{currentChapter || ''}</span>
            {estimatedMinutes !== undefined && estimatedMinutes > 0 && (
              <span>预计还需 {estimatedMinutes} 分钟</span>
            )}
          </div>
        )}
        <div className="flex items-center gap-3">
          <span className="text-xs w-12 text-right opacity-80">{progress.toFixed(1)}%</span>
          <div className="flex-1 relative">
            {onProgressChange ? (
              <>
                <input
                  type="range" min="0" max="100" step="0.1"
                  value={progress} disabled={!isLocationsReady}
                  onChange={(e) => onProgressChange(parseFloat(e.target.value))}
                  className={`w-full h-1.5 rounded-lg appearance-none cursor-pointer relative z-10 ${
                    !isLocationsReady ? 'opacity-50 cursor-wait' : ''
                  } ${isDark ? 'bg-gray-600 accent-blue-500' : 'bg-gray-300'}`}
                  title={isLocationsReady ? '拖动跳转' : '正在解析进度...'}
                />
                {chapters && chapters.length > 0 && (
                  <div className="absolute top-0 left-0 right-0 h-full pointer-events-none z-0">
                    {chapters.map((ch, i) => (
                      <div
                        key={i}
                        className="absolute top-0 h-full w-0.5 bg-blue-400/60"
                        style={{ left: `${ch.progress}%` }}
                        title={ch.label}
                      />
                    ))}
                  </div>
                )}
              </>
            ) : (
              <>
                <div className={`w-full h-1.5 rounded-lg ${isDark ? 'bg-gray-600' : 'bg-gray-300'}`}>
                  <div className="h-full bg-blue-500 rounded-lg transition-all" style={{ width: `${progress}%` }} />
                </div>
                {chapters && chapters.length > 0 && (
                  <div className="absolute top-0 left-0 right-0 h-full pointer-events-none">
                    {chapters.map((ch, i) => (
                      <div
                        key={i}
                        className="absolute top-0 h-full w-0.5 bg-blue-400/60"
                        style={{ left: `${ch.progress}%` }}
                        title={ch.label}
                      />
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
