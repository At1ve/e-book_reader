import { Play, Pause, Square, SkipBack, SkipForward, Clock, ChevronUp } from 'lucide-react'

interface TtsPanelProps {
  isOpen: boolean
  isDark: boolean
  isSpeaking: boolean
  isPaused: boolean
  rate: number
  pitch: number
  voiceName: string
  voices: SpeechSynthesisVoice[]
  sleepMinutes: number
  currentSentence: string
  onPlay: () => void
  onPause: () => void
  onResume: () => void
  onStop: () => void
  onRateChange: (rate: number) => void
  onPitchChange: (pitch: number) => void
  onVoiceChange: (voice: SpeechSynthesisVoice) => void
  onSleepTimer: (minutes: number) => void
  onClose: () => void
}

const SLEEP_OPTIONS = [0, 5, 10, 15, 20, 30, 45, 60]

export function TtsPanel({
  isOpen, isDark, isSpeaking, isPaused, rate, pitch, voiceName,
  voices, sleepMinutes, currentSentence,
  onPlay, onPause, onResume, onStop,
  onRateChange, onPitchChange, onVoiceChange, onSleepTimer, onClose,
}: TtsPanelProps) {
  if (!isOpen) return null

  return (
    <div
      className={`absolute bottom-12 left-1/2 -translate-x-1/2 z-30 rounded-xl shadow-2xl border p-4 w-[420px] max-w-[95vw] ${
        isDark ? 'bg-[#2a2a2a] border-gray-700 text-white' : 'bg-white border-gray-200'
      }`}
    >
      {/* Current sentence */}
      {currentSentence && (
        <div className={`text-xs mb-3 px-2 py-1.5 rounded truncate ${
          isDark ? 'bg-[#333]' : 'bg-gray-100'
        }`}>
          {currentSentence}
        </div>
      )}

      {/* Playback controls */}
      <div className="flex items-center justify-center gap-3 mb-3">
        <button onClick={() => onRateChange(rate - 0.25)}
          className="p-1.5 hover:bg-black/5 rounded transition" title="减速">
          <SkipBack size={18} />
        </button>
        {!isSpeaking || isPaused ? (
          <button
            onClick={isPaused ? onResume : onPlay}
            className="p-3 bg-blue-500 text-white rounded-full hover:bg-blue-600 transition"
            title="播放"
          >
            <Play size={20} fill="currentColor" />
          </button>
        ) : (
          <button
            onClick={onPause}
            className="p-3 bg-blue-500 text-white rounded-full hover:bg-blue-600 transition"
            title="暂停"
          >
            <Pause size={20} fill="currentColor" />
          </button>
        )}
        <button onClick={onStop}
          className="p-1.5 hover:bg-black/5 rounded transition text-red-500" title="停止">
          <Square size={18} fill="currentColor" />
        </button>
        <button onClick={() => onRateChange(rate + 0.25)}
          className="p-1.5 hover:bg-black/5 rounded transition" title="加速">
          <SkipForward size={18} />
        </button>
      </div>

      {/* Rate & Pitch sliders */}
      <div className="grid grid-cols-2 gap-3 mb-3">
        <div>
          <div className="flex justify-between text-xs opacity-60 mb-1">
            <span>速度</span><span>{rate.toFixed(2)}x</span>
          </div>
          <input type="range" min="0.5" max="3" step="0.05" value={rate}
            onChange={(e) => onRateChange(parseFloat(e.target.value))}
            className="w-full h-1 accent-blue-500" />
        </div>
        <div>
          <div className="flex justify-between text-xs opacity-60 mb-1">
            <span>音调</span><span>{pitch.toFixed(1)}</span>
          </div>
          <input type="range" min="0.5" max="2" step="0.1" value={pitch}
            onChange={(e) => onPitchChange(parseFloat(e.target.value))}
            className="w-full h-1 accent-blue-500" />
        </div>
      </div>

      {/* Voice & Sleep timer */}
      <div className="flex items-center gap-3">
        <select
          value={voiceName}
          onChange={(e) => {
            const v = voices.find((x) => x.name === e.target.value)
            if (v) onVoiceChange(v)
          }}
          className={`flex-1 text-xs p-1.5 rounded border ${
            isDark ? 'bg-[#333] border-gray-600' : 'bg-white border-gray-200'
          }`}
        >
          {voices.map((v) => (
            <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>
          ))}
        </select>

        <div className="flex items-center gap-1">
          <Clock size={14} className="opacity-50" />
          <select
            value={sleepMinutes}
            onChange={(e) => onSleepTimer(parseInt(e.target.value))}
            className={`text-xs p-1.5 rounded border ${
              isDark ? 'bg-[#333] border-gray-600' : 'bg-white border-gray-200'
            }`}
          >
            {SLEEP_OPTIONS.map((m) => (
              <option key={m} value={m}>{m === 0 ? '定时关闭' : `${m}分钟`}</option>
            ))}
          </select>
        </div>

        <button onClick={onClose}
          className="p-1.5 hover:bg-black/5 rounded transition opacity-50">
          <ChevronUp size={16} />
        </button>
      </div>
    </div>
  )
}
