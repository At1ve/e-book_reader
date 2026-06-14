import { ArrowLeft, Menu, Search, Settings, Maximize, Minimize, Bookmark, Volume2, VolumeX, Keyboard, Brain } from 'lucide-react'

interface ReaderHeaderProps {
  title: string
  visible?: boolean
  isIdle?: boolean
  isSidebarOpen: boolean
  isSettingsOpen: boolean
  isFullscreen?: boolean
  isDark?: boolean
  isBookmarked?: boolean
  isSpeaking?: boolean
  onBack: () => void
  onToggleSidebar: () => void
  onToggleSettings: () => void
  onToggleFullscreen?: () => void
  onToggleSearch?: () => void
  onToggleBookmark?: () => void
  onToggleTts?: () => void
  onToggleAi?: () => void
  onToggleShortcuts?: () => void
  isSearchOpen?: boolean
}

export function ReaderHeader({
  title, visible, isIdle, isSidebarOpen, isSettingsOpen, isFullscreen = false,
  isDark = false, isBookmarked = false, isSpeaking = false,
  onBack, onToggleSidebar, onToggleSettings, onToggleFullscreen,
  onToggleSearch, onToggleBookmark, onToggleTts, onToggleAi, onToggleShortcuts,
  isSearchOpen = false,
}: ReaderHeaderProps) {
  return (
    <div
      className={`absolute top-0 left-0 right-0 h-14 flex items-center justify-between px-4 z-20 shrink-0 select-none transition-all duration-500 ${
        (visible !== undefined ? visible : !isIdle) ? 'translate-y-0 opacity-100' : '-translate-y-full opacity-0'
      } ${isDark ? 'bg-[#1e1e1e]/90 text-white shadow-md' : 'bg-white/90 shadow-sm backdrop-blur'}`}
    >
      <div className="flex items-center gap-4 w-1/3">
        <button
          onClick={onBack}
          className="p-2 hover:bg-black/5 hover:text-blue-500 rounded-full transition"
          title="返回 (Esc)"
        >
          <ArrowLeft size={20} />
        </button>
        <button
          onClick={onToggleSidebar}
          className={`p-2 hover:bg-black/5 rounded-full transition ${
            isSidebarOpen ? 'bg-black/5 text-blue-500' : ''
          }`}
          title="目录"
        >
          <Menu size={20} />
        </button>
        {onToggleSearch && (
          <button
            onClick={onToggleSearch}
            className={`p-2 hover:bg-black/5 rounded-full transition ${
              isSearchOpen ? 'bg-black/5 text-blue-500' : ''
            }`}
            title="搜索"
          >
            <Search size={20} />
          </button>
        )}
      </div>

      <span className="font-medium truncate text-center flex-1">{title}</span>

      <div className="flex items-center justify-end w-1/3 gap-1 relative">
        {onToggleShortcuts && (
          <button onClick={onToggleShortcuts}
            className="p-2 hover:bg-black/5 rounded-full transition"
            title="快捷键 (?)">
            <Keyboard size={18} />
          </button>
        )}
        {onToggleTts && (
          <button onClick={onToggleTts}
            className={`p-2 hover:bg-black/5 rounded-full transition ${isSpeaking ? 'text-blue-500' : ''}`}
            title="朗读">
            {isSpeaking ? <Volume2 size={20} /> : <VolumeX size={20} />}
          </button>
        )}
        {onToggleBookmark && (
          <button
            onClick={onToggleBookmark}
            className={`p-2 hover:bg-black/5 rounded-full transition ${
              isBookmarked ? 'text-red-500' : ''
            }`}
            title="添加/取消书签"
          >
            <Bookmark size={20} fill={isBookmarked ? 'currentColor' : 'none'} />
          </button>
        )}

        {onToggleAi && (
          <button
            onClick={onToggleAi}
            className="p-2 hover:bg-black/5 rounded-full transition"
            title="AI 问答"
          >
            <Brain size={18} />
          </button>
        )}

        {onToggleFullscreen && (
          <button
            onClick={onToggleFullscreen}
            className="p-2 hover:bg-black/5 rounded-full transition"
            title="全屏 (F11)"
          >
            {isFullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
          </button>
        )}

        <button
          onClick={onToggleSettings}
          className={`p-2 hover:bg-black/5 rounded-full transition ${
            isSettingsOpen ? 'bg-black/5 text-blue-500' : ''
          }`}
          title="阅读设置"
        >
          <Settings size={20} />
        </button>
      </div>
    </div>
  )
}