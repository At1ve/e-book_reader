import { useTranslation } from 'react-i18next'
import { X, AlignLeft, AlignCenter, Columns, Columns2, ScrollText } from 'lucide-react'
import type { Theme, FontOption, ReaderSettings, PageAnimation, LayoutMode, MarginSize, TextAlign, WritingMode } from '../hooks/useReaderSettings'

interface ReaderSettingsPanelProps {
  isOpen: boolean
  isDark: boolean
  settings: ReaderSettings
  fonts: FontOption[]
  onThemeChange: (theme: Theme) => void
  onFontSizeChange: (size: number) => void
  onLineHeightChange: (height: number) => void
  onFontFamilyChange: (family: string) => void
  onPageAnimationChange?: (anim: PageAnimation) => void
  onLayoutModeChange?: (mode: LayoutMode) => void
  onMarginSizeChange?: (size: MarginSize) => void
  onTextAlignChange?: (align: TextAlign) => void
  onLetterSpacingChange?: (spacing: number) => void
  onWritingModeChange?: (mode: WritingMode) => void
  onClose: () => void
}

const THEME_OPTIONS: { value: Theme; label: string; bg: string; text: string }[] = [
  { value: 'light', label: '浅色', bg: '#ffffff', text: '#333333' },
  { value: 'sepia', label: '护眼', bg: '#FDF6E3', text: '#433422' },
  { value: 'gray', label: '灰调', bg: '#e8e8e8', text: '#444444' },
  { value: 'dark', label: '夜间', bg: '#1E1E1E', text: '#cccccc' },
  { value: 'night-blue', label: '夜蓝', bg: '#0d1b2a', text: '#b8c7d6' },
  { value: 'night-green', label: '夜绿', bg: '#0a1a0f', text: '#b8d6c0' },
]

export function ReaderSettingsPanel({
  isOpen, isDark, settings, fonts,
  onThemeChange, onFontSizeChange, onLineHeightChange, onFontFamilyChange,
  onPageAnimationChange, onLayoutModeChange, onMarginSizeChange,
  onTextAlignChange, onLetterSpacingChange, onWritingModeChange,
  onClose,
}: ReaderSettingsPanelProps) {
  const { t } = useTranslation()
  if (!isOpen) return null

  const panelBg = isDark ? 'bg-gray-800' : 'bg-white'
  const panelText = isDark ? 'text-gray-100' : 'text-gray-800'
  const inputBg = isDark ? 'bg-gray-700 border-gray-600' : 'bg-gray-100 border-gray-200'
  const btnBase = `text-xs font-medium rounded-lg transition-all flex items-center justify-center gap-1.5`
  const btnActive = 'bg-blue-500 text-white shadow-sm'
  const btnInactive = isDark
    ? 'bg-gray-700 text-gray-300 hover:bg-gray-600 border border-gray-600'
    : 'bg-gray-100 text-gray-600 hover:bg-gray-200 border border-gray-200'
  const btnSm = `${btnBase} px-3 py-2`
  const sectionClass = isDark ? 'border-gray-700' : 'border-gray-100'

  const btn = (active: boolean) => `${btnSm} ${active ? btnActive : btnInactive}`

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 backdrop-blur-sm" onClick={onClose}>
      <div
        className={`rounded-2xl shadow-2xl w-[440px] max-h-[88vh] flex flex-col ${panelBg} ${panelText}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className={`flex items-center justify-between px-5 py-4 border-b ${sectionClass}`}>
          <h2 className="text-base font-semibold">{t('reader.settings', '阅读设置')}</h2>
          <button onClick={onClose} className={`p-1.5 rounded-lg ${isDark ? 'hover:bg-gray-700' : 'hover:bg-gray-100'} transition`}>
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className={`flex-1 overflow-y-auto px-5 py-5 space-y-6 ${panelText}`}>

          {/* Theme */}
          <section>
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-3">
              {t('reader.theme', '背景主题')}
            </h4>
            <div className="grid grid-cols-3 gap-2">
              {THEME_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => onThemeChange(opt.value)}
                  className={`py-3 px-2 rounded-xl text-xs font-medium border-2 transition-all ${
                    settings.theme === opt.value
                      ? 'border-blue-500 ring-2 ring-blue-500/20 shadow-md'
                      : 'border-transparent hover:border-gray-300 dark:hover:border-gray-500'
                  }`}
                  style={{ backgroundColor: opt.bg, color: opt.text }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </section>

          {/* Font */}
          <section className={`pt-5 border-t ${sectionClass}`}>
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-3">
              {t('reader.font', '字体与排版')}
            </h4>
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <span className="text-xs font-medium w-12 flex-shrink-0 opacity-70">
                  {t('reader.fontFamily', '字体')}
                </span>
                <select
                  value={settings.fontFamily}
                  onChange={(e) => onFontFamilyChange(e.target.value)}
                  className={`flex-1 text-xs rounded-lg px-3 py-2 border ${inputBg} focus:outline-none focus:ring-2 focus:ring-blue-500`}
                >
                  {fonts.map((f) => (
                    <option key={f.value} value={f.value}>{f.name}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs font-medium w-12 flex-shrink-0 opacity-70">
                  {t('reader.fontSize', '字号')}
                </span>
                <div className="flex items-center gap-2 flex-1">
                  <button onClick={() => onFontSizeChange(settings.fontSize - 10)}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm ${isDark ? 'bg-gray-700 hover:bg-gray-600' : 'bg-gray-100 hover:bg-gray-200'}`}>−</button>
                  <span className="text-xs font-mono w-12 text-center tabular-nums">{settings.fontSize}%</span>
                  <button onClick={() => onFontSizeChange(settings.fontSize + 10)}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm ${isDark ? 'bg-gray-700 hover:bg-gray-600' : 'bg-gray-100 hover:bg-gray-200'}`}>+</button>
                  <input
                    type="range" min={60} max={200} value={settings.fontSize}
                    onChange={(e) => onFontSizeChange(parseInt(e.target.value) || 100)}
                    className="flex-1 h-1 accent-blue-500"
                  />
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs font-medium w-12 flex-shrink-0 opacity-70">
                  {t('reader.lineHeight', '行距')}
                </span>
                <div className="flex items-center gap-2 flex-1">
                  <button onClick={() => onLineHeightChange(Math.max(1, settings.lineHeight - 0.2))}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm ${isDark ? 'bg-gray-700 hover:bg-gray-600' : 'bg-gray-100 hover:bg-gray-200'}`}>−</button>
                  <span className="text-xs font-mono w-10 text-center tabular-nums">{settings.lineHeight.toFixed(1)}</span>
                  <button onClick={() => onLineHeightChange(Math.min(3, settings.lineHeight + 0.2))}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm ${isDark ? 'bg-gray-700 hover:bg-gray-600' : 'bg-gray-100 hover:bg-gray-200'}`}>+</button>
                  <input
                    type="range" min={1} max={3} step={0.1} value={settings.lineHeight}
                    onChange={(e) => onLineHeightChange(parseFloat(e.target.value) || 1.4)}
                    className="flex-1 h-1 accent-blue-500"
                  />
                </div>
              </div>

              {onLetterSpacingChange && (
                <div className="flex items-center gap-3">
                  <span className="text-xs font-medium w-12 flex-shrink-0 opacity-70">
                    {t('reader.letterSpacing', '字间距')}
                  </span>
                  <input
                    type="range" min={0} max={10} value={settings.letterSpacing}
                    onChange={(e) => onLetterSpacingChange(parseInt(e.target.value) || 0)}
                    className="flex-1 h-1 accent-blue-500"
                  />
                </div>
              )}
            </div>
          </section>

          {/* Layout */}
          {(onLayoutModeChange || onPageAnimationChange || onWritingModeChange) && (
            <section className={`pt-5 border-t ${sectionClass}`}>
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-3">
                {t('reader.layout', '阅读模式')}
              </h4>
              <div className="space-y-3">
                {onLayoutModeChange && (
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-medium w-12 flex-shrink-0 opacity-70">
                      {t('reader.layoutMode', '布局')}
                    </span>
                    <div className="flex gap-1.5 flex-1">
                      <button onClick={() => onLayoutModeChange('single')}
                        className={btn(settings.layoutMode === 'single')}>
                        <Columns size={14} />单页
                      </button>
                      <button onClick={() => onLayoutModeChange('dual')}
                        className={btn(settings.layoutMode === 'dual')}>
                        <Columns2 size={14} />双页
                      </button>
                      <button onClick={() => onLayoutModeChange('scroll')}
                        className={btn(settings.layoutMode === 'scroll')}>
                        <ScrollText size={14} />滚动
                      </button>
                    </div>
                  </div>
                )}

                {onPageAnimationChange && (
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-medium w-12 flex-shrink-0 opacity-70">
                      {t('reader.animation', '翻页')}
                    </span>
                    <div className="flex gap-1.5 flex-1 flex-wrap">
                      <button onClick={() => onPageAnimationChange('none')}
                        className={btn(settings.pageAnimation === 'none')}>无</button>
                      <button onClick={() => onPageAnimationChange('slide')}
                        className={btn(settings.pageAnimation === 'slide')}>滑动</button>
                      <button onClick={() => onPageAnimationChange('cover')}
                        className={btn(settings.pageAnimation === 'cover')}>覆盖</button>
                      <button onClick={() => onPageAnimationChange('fade')}
                        className={btn(settings.pageAnimation === 'fade')}>淡入</button>
                      <button onClick={() => onPageAnimationChange('curl')}
                        className={btn(settings.pageAnimation === 'curl')}>{t('reader.curl', '翻页')}</button>
                      <button onClick={() => onPageAnimationChange('push')}
                        className={btn(settings.pageAnimation === 'push')}>{t('reader.push', '平移')}</button>
                      <button onClick={() => onPageAnimationChange('zoom')}
                        className={btn(settings.pageAnimation === 'zoom')}>{t('reader.zoom', '缩放')}</button>
                    </div>
                  </div>
                )}

                {onWritingModeChange && (
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-medium w-12 flex-shrink-0 opacity-70">
                      {t('reader.direction', '方向')}
                    </span>
                    <div className="flex gap-1.5 flex-1">
                      <button onClick={() => onWritingModeChange('horizontal-tb')}
                        className={btn(settings.writingMode === 'horizontal-tb')}>横排</button>
                      <button onClick={() => onWritingModeChange('vertical-rl')}
                        className={btn(settings.writingMode === 'vertical-rl')}>竖排RL</button>
                      <button onClick={() => onWritingModeChange('vertical-lr')}
                        className={btn(settings.writingMode === 'vertical-lr')}>竖排LR</button>
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Margins & Alignment */}
          {(onMarginSizeChange || onTextAlignChange) && (
            <section className={`pt-5 border-t ${sectionClass}`}>
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-3">
                {t('reader.margins', '边距与对齐')}
              </h4>
              <div className="space-y-3">
                {onMarginSizeChange && (
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-medium w-12 flex-shrink-0 opacity-70">
                      {t('reader.marginSize', '页边距')}
                    </span>
                    <div className="flex gap-1.5 flex-1">
                      <button onClick={() => onMarginSizeChange('narrow')}
                        className={btn(settings.marginSize === 'narrow')}>窄</button>
                      <button onClick={() => onMarginSizeChange('normal')}
                        className={btn(settings.marginSize === 'normal')}>正常</button>
                      <button onClick={() => onMarginSizeChange('wide')}
                        className={btn(settings.marginSize === 'wide')}>宽</button>
                    </div>
                  </div>
                )}

                {onTextAlignChange && (
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-medium w-12 flex-shrink-0 opacity-70">
                      {t('reader.alignment', '对齐')}
                    </span>
                    <div className="flex gap-1.5 flex-1">
                      <button onClick={() => onTextAlignChange('left')}
                        className={btn(settings.textAlign === 'left')}>
                        <AlignLeft size={14} />左对齐
                      </button>
                      <button onClick={() => onTextAlignChange('justify')}
                        className={btn(settings.textAlign === 'justify')}>
                        <AlignCenter size={14} />两端
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
