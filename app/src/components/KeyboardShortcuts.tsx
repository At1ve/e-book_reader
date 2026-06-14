import { useTranslation } from 'react-i18next'
import { X } from 'lucide-react'

interface ShortcutGroup {
  group: string
  items: { keys: string; desc: string }[]
}

function buildShortcuts(t: (key: string) => string): ShortcutGroup[] {
  return [
    {
      group: t('shortcuts.navigation'),
      items: [
        { keys: '← / PageUp', desc: t('shortcuts.prevPage') },
        { keys: '→ / PageDown / Space', desc: t('shortcuts.nextPage') },
        { keys: 'Esc', desc: t('shortcuts.backToShelf') },
      ],
    },
    {
      group: t('shortcuts.reader'),
      items: [
        { keys: 'F11', desc: t('shortcuts.toggleFullscreen') },
        { keys: '+ / -', desc: t('shortcuts.zoomPdf') },
        { keys: 'Ctrl + 滚轮', desc: t('shortcuts.zoomPdfWheel') },
        { keys: 'f / F', desc: t('shortcuts.toggleFitCbz') },
      ],
    },
    {
      group: t('shortcuts.scrollReader'),
      items: [
        { keys: '↑ / ↓', desc: t('shortcuts.scrollUpDown') },
        { keys: 'PageUp / PageDown', desc: t('shortcuts.scrollPage') },
      ],
    },
  ]
}

interface Props {
  isOpen: boolean
  isDark: boolean
  onClose: () => void
}

export function KeyboardShortcuts({ isOpen, isDark, onClose }: Props) {
  const { t } = useTranslation()

  if (!isOpen) return null

  const groups = buildShortcuts(t)

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={onClose}>
      <div
        className={`rounded-lg p-6 w-96 max-h-[80vh] overflow-y-auto shadow-xl ${
          isDark ? 'bg-gray-800 text-white' : 'bg-white text-gray-900'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-lg">{t('shortcuts.title')}</h2>
          <button onClick={onClose} className="p-1 rounded hover:bg-gray-200 dark:hover:bg-gray-700">
            <X size={20} />
          </button>
        </div>

        {groups.map((g, gi) => (
          <div key={gi} className="mb-3">
            <h3 className={`text-xs font-semibold uppercase mb-1.5 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
              {g.group}
            </h3>
            <div className="space-y-0.5">
              {g.items.map((s, i) => (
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
          </div>
        ))}

      </div>
    </div>
  )
}
