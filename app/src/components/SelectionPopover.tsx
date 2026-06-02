import { useState, useRef, useEffect } from 'react'
import { Highlighter, Underline, StickyNote, Copy, Search, Volume2, Languages, BookOpen, X } from 'lucide-react'
import type { Annotation } from '../types'

export interface SelectionData {
  text: string
  cfi: string
  rect: { left: number; top: number; width: number; height: number }
}

interface SelectionPopoverProps {
  selection: SelectionData | null
  isDark: boolean
  onClear: () => void
  onHighlight: (color: string) => void
  onUnderline: (color: string) => void
  onNote: () => void
  onCopy: () => void
  onSearch: () => void
  onSpeak: () => void
  onTranslate: () => void
  onDictionary: () => void
  existingAnnotation?: Annotation | null
  onRemoveAnnotation?: () => void
}

const HIGHLIGHT_COLORS = ['#fef08a', '#fca5a5', '#a5f3fc', '#c4b5fd', '#86efac']
const UNDERLINE_COLORS = ['#eab308', '#ef4444', '#3b82f6', '#8b5cf6', '#22c55e']

export function SelectionPopover({
  selection, isDark, onClear,
  onHighlight, onUnderline, onNote, onCopy, onSearch, onSpeak, onTranslate, onDictionary,
  existingAnnotation, onRemoveAnnotation,
}: SelectionPopoverProps) {
  const [showColors, setShowColors] = useState<'highlight' | 'underline' | null>(null)
  const popoverRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setShowColors(null)
  }, [selection?.cfi])

  if (!selection) return null

  const top = selection.rect.top - 50
  const left = Math.max(10, Math.min(selection.rect.left + selection.rect.width / 2, window.innerWidth - 160))

  return (
    <div
      ref={popoverRef}
      className={`fixed z-50 shadow-2xl rounded-lg border transition-opacity ${
        isDark ? 'bg-gray-800 border-gray-700 text-white' : 'bg-white border-gray-200 text-gray-800'
      }`}
      style={{ top: Math.max(5, top), left, transform: 'translateX(-50%)' }}
    >
      {existingAnnotation ? (
        <div className="flex items-center gap-1 px-2 py-1.5">
          <span className="text-xs opacity-70 px-2">已有标注</span>
          <button onClick={onRemoveAnnotation}
            className="p-1.5 hover:bg-red-100 rounded text-red-500 transition"
            title="删除标注">
            <X size={16} />
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-0.5 px-1.5 py-1.5">
          <button onClick={() => setShowColors(showColors === 'highlight' ? null : 'highlight')}
            className={`p-1.5 rounded hover:bg-yellow-100 hover:text-yellow-600 transition ${
              showColors === 'highlight' ? 'bg-yellow-100 text-yellow-600' : ''
            }`} title="高亮">
            <Highlighter size={16} />
          </button>
          <button onClick={() => setShowColors(showColors === 'underline' ? null : 'underline')}
            className={`p-1.5 rounded hover:bg-blue-100 hover:text-blue-600 transition ${
              showColors === 'underline' ? 'bg-blue-100 text-blue-600' : ''
            }`} title="下划线">
            <Underline size={16} />
          </button>
          <button onClick={onNote}
            className="p-1.5 rounded hover:bg-purple-100 hover:text-purple-600 transition"
            title="笔记">
            <StickyNote size={16} />
          </button>
          <div className="w-px h-5 mx-1 bg-gray-300" />
          <button onClick={onCopy}
            className="p-1.5 rounded hover:bg-black/5 transition" title="复制">
            <Copy size={16} />
          </button>
          <button onClick={onSearch}
            className="p-1.5 rounded hover:bg-black/5 transition" title="搜索">
            <Search size={16} />
          </button>
          <button onClick={onSpeak}
            className="p-1.5 rounded hover:bg-black/5 transition" title="朗读">
            <Volume2 size={16} />
          </button>
          <button onClick={onTranslate}
            className="p-1.5 rounded hover:bg-black/5 transition" title="翻译">
            <Languages size={16} />
          </button>
          <button onClick={onDictionary}
            className="p-1.5 rounded hover:bg-black/5 transition" title="查词">
            <BookOpen size={16} />
          </button>
          <button onClick={onClear}
            className="p-1.5 rounded hover:bg-black/5 transition opacity-50" title="关闭">
            <X size={16} />
          </button>
        </div>
      )}

      {showColors && (
        <div className={`flex items-center gap-1 px-2 pb-1.5 border-t ${
          isDark ? 'border-gray-700' : 'border-gray-100'
        }`}>
          {(showColors === 'highlight' ? HIGHLIGHT_COLORS : UNDERLINE_COLORS).map((color) => (
            <button
              key={color}
              onClick={() => {
                if (showColors === 'highlight') onHighlight(color)
                else onUnderline(color)
                setShowColors(null)
              }}
              className="w-6 h-6 rounded-full border-2 border-transparent hover:scale-110 transition-transform"
              style={{ backgroundColor: color }}
              title={color}
            />
          ))}
        </div>
      )}
    </div>
  )
}
