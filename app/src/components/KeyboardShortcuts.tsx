import { X } from 'lucide-react'

interface ShortcutItem {
  keys: string
  desc: string
}

const SHORTCUTS: ShortcutItem[] = [
  { keys: '← / PageUp', desc: '上一页' },
  { keys: '→ / PageDown / Space', desc: '下一页' },
  { keys: '↑ / ↓', desc: '向上/向下滚动 (MD/TXT/DOCX/FB2)' },
  { keys: 'Esc', desc: '返回书架' },
  { keys: 'F11', desc: '切换全屏' },
  { keys: '+ / -', desc: '缩放 (PDF)' },
  { keys: 'Ctrl + 滚轮', desc: '缩放 (PDF)' },
  { keys: 'f / F', desc: '切换缩放模式 (CBZ/CBR)' },
  { keys: '?', desc: '打开/关闭快捷键面板' },
]

interface Props {
  isOpen: boolean
  isDark: boolean
  onClose: () => void
}

export function KeyboardShortcuts({ isOpen, isDark, onClose }: Props) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={onClose}>
      <div
        className={`rounded-lg p-6 w-96 max-h-[80vh] overflow-y-auto shadow-xl ${
          isDark ? 'bg-gray-800 text-white' : 'bg-white text-gray-900'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-lg">键盘快捷键</h2>
          <button onClick={onClose} className="p-1 rounded hover:bg-gray-200 dark:hover:bg-gray-700">
            <X size={20} />
          </button>
        </div>
        <div className="space-y-1">
          {SHORTCUTS.map((s, i) => (
            <div key={i} className={`flex justify-between items-center py-1.5 px-2 rounded ${
              isDark ? 'hover:bg-gray-700' : 'hover:bg-gray-100'
            }`}>
              <span className="text-sm">{s.desc}</span>
              <kbd className={`px-2 py-0.5 rounded text-xs font-mono ${
                isDark ? 'bg-gray-600 text-gray-200' : 'bg-gray-100 text-gray-700 border'
              }`}>{s.keys}</kbd>
            </div>
          ))}
        </div>
        <p className={`text-xs mt-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
          提示: 在阅读器中按 ? 可以打开此面板
        </p>
      </div>
    </div>
  )
}
