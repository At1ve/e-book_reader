import { useState, useRef, useEffect } from 'react'
import { Highlighter, Underline, StickyNote, Copy, Search, Volume2, Languages, BookOpen, X, Trash2, ChevronDown } from 'lucide-react'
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

const HIGHLIGHT_COLORS = ['#fef08a', '#fca5a5', '#a5f3fc', '#c4b5fd', '#86efac', '#fdba74', '#f0abfc', '#67e8f9']
const UNDERLINE_COLORS = ['#eab308', '#ef4444', '#3b82f6', '#8b5cf6', '#22c55e', '#f97316', '#ec4899', '#06b6d4']

function ToolBtn({ Icon, label, onClick, active }: {
  Icon: React.ElementType
  label: string
  onClick: () => void
  active?: boolean
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
        active
          ? 'bg-blue-500/30 text-blue-300'
          : 'text-gray-300 hover:bg-gray-600 hover:text-white'
      }`}
    >
      <Icon size={18} />
    </button>
  )
}

export function SelectionPopover({
  selection, isDark: _isDark, onClear,
  onHighlight, onUnderline, onNote, onCopy, onSearch, onSpeak, onTranslate, onDictionary,
  existingAnnotation, onRemoveAnnotation,
}: SelectionPopoverProps) {
  const [showHighlightPicker, setShowHighlightPicker] = useState(false)
  const [showUnderlinePicker, setShowUnderlinePicker] = useState(false)
  const [showMore, setShowMore] = useState(false)
  const popoverRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setShowHighlightPicker(false)
    setShowUnderlinePicker(false)
    setShowMore(false)
  }, [selection?.cfi])

  useEffect(() => {
    if (!selection) return
    const onMouseDown = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        onClear()
      }
    }
    const timer = setTimeout(() => document.addEventListener('mousedown', onMouseDown), 0)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('mousedown', onMouseDown)
    }
  }, [selection, onClear])

  if (!selection) return null

  const popoverTop = selection.rect.top - 12
  const popoverCenter = selection.rect.left + selection.rect.width / 2
  const isNearRight = popoverCenter > window.innerWidth - 180
  const left = isNearRight ? 'auto' : `${Math.max(8, popoverCenter)}px`
  const right = isNearRight ? '8px' : 'auto'
  const translateX = isNearRight ? '0' : '-50%'
  const arrowLeft = isNearRight ? 'calc(100% - 20px)' : '50%'

  return (
    <div
      ref={popoverRef}
      className="fixed z-50 rounded-xl shadow-2xl"
      style={{
        top: Math.max(8, popoverTop),
        left,
        right,
        transform: `translateX(${translateX})`,
        minWidth: '280px',
        maxWidth: 'calc(100vw - 16px)',
      }}
    >
      {/* Selection text preview */}
      <div className="rounded-t-xl bg-gray-700 px-3.5 py-2.5">
        <p className="text-xs leading-relaxed line-clamp-2 text-gray-300 italic">
          &ldquo;{selection.text.slice(0, 150)}&rdquo;
        </p>
      </div>

      {existingAnnotation ? (
        <div className="flex items-center justify-between rounded-b-xl bg-gray-800 px-3.5 py-2">
          <span className="text-xs text-gray-400">已有标注</span>
          <button
            onClick={onRemoveAnnotation}
            className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-red-400 hover:bg-red-500/20 transition text-xs font-medium"
          >
            <Trash2 size={14} />
            删除
          </button>
        </div>
      ) : (
        <div className="rounded-b-xl bg-gray-800">
          {/* Primary action row */}
          <div className="flex items-center justify-center gap-1 px-2 py-1.5">
            <ToolBtn Icon={Highlighter} label="高亮" onClick={() => { setShowHighlightPicker((v) => !v); setShowUnderlinePicker(false) }} active={showHighlightPicker} />
            <ToolBtn Icon={Underline} label="下划线" onClick={() => { setShowUnderlinePicker((v) => !v); setShowHighlightPicker(false) }} active={showUnderlinePicker} />
            <ToolBtn Icon={StickyNote} label="笔记" onClick={onNote} />
            <div className="mx-1 h-6 w-px bg-gray-600" />
            <ToolBtn Icon={Copy} label="复制" onClick={onCopy} />
            <ToolBtn Icon={Search} label="搜索" onClick={onSearch} />
            <button
              onClick={() => setShowMore((v) => !v)}
              aria-label="更多"
              title="更多"
              className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
                showMore ? 'bg-blue-500/30 text-blue-300' : 'text-gray-400 hover:bg-gray-600 hover:text-white'
              }`}
            >
              <ChevronDown size={16} className={`transition-transform ${showMore ? 'rotate-180' : ''}`} />
            </button>
          </div>

          {/* Secondary action row */}
          {showMore && (
            <div className="flex items-center justify-center gap-1 border-t border-gray-700 px-2 py-1.5">
              <ToolBtn Icon={Volume2} label="朗读" onClick={onSpeak} />
              <ToolBtn Icon={Languages} label="翻译" onClick={onTranslate} />
              <ToolBtn Icon={BookOpen} label="查词典" onClick={onDictionary} />
              <div className="mx-1 h-6 w-px bg-gray-600" />
              <button
                onClick={onClear}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-600 hover:text-gray-300 transition-colors"
                title="关闭"
              >
                <X size={16} />
              </button>
            </div>
          )}

          {/* Highlight color picker */}
          {showHighlightPicker && (
            <div className="border-t border-gray-700 px-3.5 py-2.5">
              <div className="flex items-center gap-2 flex-wrap justify-center">
                {HIGHLIGHT_COLORS.map((color) => (
                  <button
                    key={color}
                    onClick={() => { onHighlight(color); setShowHighlightPicker(false) }}
                    className="h-7 w-7 rounded-full ring-1 ring-white/20 hover:ring-white/50 hover:scale-110 transition-all"
                    style={{ backgroundColor: color }}
                    title={color}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Underline color picker */}
          {showUnderlinePicker && (
            <div className="border-t border-gray-700 px-3.5 py-2.5">
              <div className="flex items-center gap-2 flex-wrap justify-center">
                {UNDERLINE_COLORS.map((color) => (
                  <button
                    key={color}
                    onClick={() => { onUnderline(color); setShowUnderlinePicker(false) }}
                    className="h-7 w-7 rounded-full ring-1 ring-white/20 hover:ring-white/50 hover:scale-110 transition-all"
                    style={{ backgroundColor: color }}
                    title={color}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Triangle arrow */}
      <div
        className="absolute bottom-0 translate-y-full w-3 h-3 rotate-45 border-r border-b bg-gray-800 border-gray-800"
        style={{ left: arrowLeft, marginLeft: -6 }}
      />
    </div>
  )
}
