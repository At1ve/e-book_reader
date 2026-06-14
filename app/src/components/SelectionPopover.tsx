import { useState, useRef, useEffect } from 'react'
import { Highlighter, StickyNote, Copy, Search, Volume2, Languages, Bot, Trash2, Palette, Underline as UnderlineIcon, X } from 'lucide-react'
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
  onAi: () => void
  existingAnnotation?: Annotation | null
  onRemoveAnnotation?: () => void
}

const HIGHLIGHT_COLORS = ['#fef08a', '#fca5a5', '#a5f3fc', '#c4b5fd', '#86efac', '#fdba74', '#f0abfc', '#67e8f9']
const UNDERLINE_COLORS = ['#eab308', '#ef4444', '#3b82f6', '#8b5cf6', '#22c55e', '#f97316', '#ec4899', '#06b6d4']

interface ActionBtnProps {
  icon: React.ElementType
  label: string
  onClick: () => void
  color?: string
  active?: boolean
  size?: 'sm' | 'md'
}

function ActionBtn({ icon: Icon, label, onClick, color, active, size = 'md' }: ActionBtnProps) {
  const btnSize = size === 'md' ? 'h-11 min-w-[48px]' : 'h-10 min-w-[42px]'
  const iconSize = size === 'md' ? 20 : 17
  return (
    <button
      onClick={onClick}
      title={label}
      className={`relative flex flex-col items-center justify-center gap-0.5 ${btnSize} px-2.5 rounded-xl transition-all duration-150 ${
        active
          ? 'bg-blue-500/25 text-blue-400 shadow-sm shadow-blue-500/10'
          : 'text-gray-400 hover:bg-white/10 hover:text-white active:scale-95'
      }`}
    >
      <Icon size={iconSize} className={color || ''} />
      <span className="text-[10px] font-medium leading-none opacity-80">{label}</span>
    </button>
  )
}

function Divider() {
  return <div className="w-px h-9 bg-white/10 mx-0.5" />
}

export function SelectionPopover({
  selection, isDark: _isDark, onClear,
  onHighlight, onUnderline, onNote, onCopy, onSearch, onSpeak, onTranslate, onAi,
  existingAnnotation, onRemoveAnnotation,
}: SelectionPopoverProps) {
  const [showHighlightPicker, setShowHighlightPicker] = useState(false)
  const [showUnderlinePicker, setShowUnderlinePicker] = useState(false)
  const popoverRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setShowHighlightPicker(false)
    setShowUnderlinePicker(false)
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

  // 弹窗放在选区上方，指向选区；上方空间不足则放在下方
  const POPOVER_H = 160
  const viewH = window.innerHeight
  const selTop = selection.rect.top
  const selBottom = selTop + selection.rect.height
  // 上方需要的空间 = 弹窗高度 + 间距 + 箭头
  const needAbove = POPOVER_H + 16
  const needBelow = POPOVER_H + 16
  const hasAbove = selTop >= needAbove
  const hasBelow = (viewH - selBottom) >= needBelow
  const showAbove = hasAbove || !hasBelow

  const arrowAtBottom = showAbove
  const GAP = 6
  const popoverTop = arrowAtBottom ? selTop - POPOVER_H - GAP : selBottom + GAP

  const popoverCenter = selection.rect.left + selection.rect.width / 2
  const isNearRight = popoverCenter > window.innerWidth - 220
  const left = isNearRight ? 'auto' : `${Math.max(12, popoverCenter)}px`
  const right = isNearRight ? '12px' : 'auto'
  const translateX = isNearRight ? '0' : '-50%'
  const arrowLeft = isNearRight ? 'calc(100% - 24px)' : '50%'

  return (
    <div
      ref={popoverRef}
      className="fixed z-50"
      style={{
        // 确保不超出屏幕顶部，留 8px 边距
        top: Math.max(8, Math.min(popoverTop, viewH - 60)),
        left,
        right,
        transform: `translateX(${translateX})`,
        minWidth: '380px',
        maxWidth: 'calc(100vw - 24px)',
      }}
    >
      <div className={`relative bg-gray-800/95 backdrop-blur-xl rounded-2xl shadow-2xl shadow-black/40 border border-white/10 overflow-hidden ${arrowAtBottom ? '' : ''}`}>
        {/* Selection text preview - 亮色背景突出显示 */}
        <div className="px-4 pt-3.5 pb-3 border-b border-amber-400/20 bg-amber-400/10">
          <p className="text-[15px] leading-relaxed line-clamp-3 text-white font-semibold tracking-wide">
            &ldquo;{selection.text.slice(0, 200)}&rdquo;
          </p>
        </div>

        {existingAnnotation ? (
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-xs text-gray-400 flex items-center gap-1.5">
              <Palette size={14} className="text-yellow-400" />
              已有标注
            </span>
            <button
              onClick={onRemoveAnnotation}
              className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-red-400 hover:bg-red-500/15 transition-all"
            >
              <Trash2 size={14} />
              删除
            </button>
          </div>
        ) : (
          <>
            {/* Actions row */}
            <div className="px-3 py-3">
              <div className="flex items-center justify-center gap-0.5 flex-wrap">
                {/* Markup group */}
                <ActionBtn icon={Highlighter} label="高亮" onClick={() => { setShowHighlightPicker(v => !v); setShowUnderlinePicker(false) }} active={showHighlightPicker} color="text-yellow-400" />
                <ActionBtn icon={UnderlineIcon} label="下划线" onClick={() => { setShowUnderlinePicker(v => !v); setShowHighlightPicker(false) }} active={showUnderlinePicker} color="text-sky-400" />
                <ActionBtn icon={StickyNote} label="笔记" onClick={onNote} color="text-violet-400" />

                <Divider />

                {/* Utility group */}
                <ActionBtn icon={Copy} label="复制" onClick={onCopy} color="text-cyan-400" />
                <ActionBtn icon={Search} label="搜索" onClick={onSearch} color="text-indigo-400" />

                <Divider />

                {/* AI & Media group */}
                <ActionBtn icon={Bot} label="AI" onClick={onAi} color="text-blue-400" />
                <ActionBtn icon={Languages} label="翻译" onClick={onTranslate} color="text-emerald-400" />
                <ActionBtn icon={Volume2} label="朗读" onClick={onSpeak} color="text-amber-400" />

                <Divider />

                {/* Close */}
                <ActionBtn icon={X} label="关闭" onClick={onClear} size="sm" />
              </div>
            </div>

            {/* Highlight color picker */}
            {showHighlightPicker && (
              <div className="border-t border-white/5 px-4 py-2.5 bg-white/5">
                <div className="flex items-center gap-2 flex-wrap justify-center">
                  {HIGHLIGHT_COLORS.map((color) => (
                    <button
                      key={color}
                      onClick={() => { onHighlight(color); setShowHighlightPicker(false) }}
                      className="h-7 w-7 rounded-full ring-2 ring-white/10 hover:ring-white/40 hover:scale-125 active:scale-95 transition-all"
                      style={{ backgroundColor: color }}
                      title={color}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Underline color picker */}
            {showUnderlinePicker && (
              <div className="border-t border-white/5 px-4 py-2.5 bg-white/5">
                <div className="flex items-center gap-2 flex-wrap justify-center">
                  {UNDERLINE_COLORS.map((color) => (
                    <button
                      key={color}
                      onClick={() => { onUnderline(color); setShowUnderlinePicker(false) }}
                      className="h-7 w-7 rounded-full ring-2 ring-white/10 hover:ring-white/40 hover:scale-125 active:scale-95 transition-all"
                      style={{ backgroundColor: color }}
                      title={color}
                    />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Arrow — 根据弹窗位置指向选区 */}
      <div
        className={`absolute left-1/2 -translate-x-1/2 w-3 h-3 rotate-45 bg-gray-800 border-white/10 ${
          arrowAtBottom
            ? '-bottom-1 border-r border-b'
            : '-top-1 border-l border-t'
        }`}
        style={{ left: arrowLeft, marginLeft: -6 }}
      />
    </div>
  )
}
