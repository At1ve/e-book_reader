import { useTranslation } from 'react-i18next'
import { X } from 'lucide-react'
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

export function ReaderSettingsPanel({
  isOpen, isDark, settings, fonts,
  onThemeChange, onFontSizeChange, onLineHeightChange, onFontFamilyChange,
  onPageAnimationChange, onLayoutModeChange, onMarginSizeChange,
  onTextAlignChange, onLetterSpacingChange, onWritingModeChange,
  onClose,
}: ReaderSettingsPanelProps) {
  const { t } = useTranslation()
  if (!isOpen) return null

  const btnBase = (active: boolean) =>
    `flex-1 py-1 rounded border text-xs flex justify-center items-center ${
      active
        ? 'border-blue-500 ring-1 ring-blue-500'
        : isDark ? 'border-gray-600 hover:bg-gray-600' : 'border-gray-200 hover:bg-gray-50'
    }`

  return (
    <div
      className={`absolute top-14 right-0 w-80 rounded-xl shadow-2xl p-5 border z-50 flex flex-col gap-4 text-sm max-h-[80vh] overflow-y-auto ${
        isDark ? 'bg-[#2a2a2a] border-gray-700' : 'bg-white border-gray-200'
      }`}
    >
      <div className="flex justify-between items-center">
        <h3 className="font-medium">{t('reader.settings')}</h3>
        <button onClick={onClose} className="p-1 hover:bg-black/5 rounded-full"><X size={16} /></button>
      </div>

      {/* Theme */}
      <div>
        <p className={`text-xs font-semibold mb-2 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{t('reader.theme')}</p>
        <div className="grid grid-cols-3 gap-2">
          <button onClick={() => onThemeChange('light')}
            className={`${btnBase(settings.theme === 'light')} bg-white text-black`}>{t('reader.light')}</button>
          <button onClick={() => onThemeChange('sepia')}
            className={`${btnBase(settings.theme === 'sepia')} bg-[#FDF6E3] text-[#433422]`}>{t('reader.sepia')}</button>
          <button onClick={() => onThemeChange('gray')}
            className={`${btnBase(settings.theme === 'gray')} bg-[#f0f0f0] text-[#444444]`}>灰调</button>
          <button onClick={() => onThemeChange('dark')}
            className={`${btnBase(settings.theme === 'dark')} bg-[#1E1E1E] text-white`}>{t('reader.dark')}</button>
          <button onClick={() => onThemeChange('night-blue')}
            className={`${btnBase(settings.theme === 'night-blue')} bg-[#0d1b2a] text-[#b8c7d6]`}>夜蓝</button>
          <button onClick={() => onThemeChange('night-green')}
            className={`${btnBase(settings.theme === 'night-green')} bg-[#0a1a0f] text-[#b8d6c0]`}>夜绿</button>
        </div>
      </div>

      {/* Font size & Line height */}
      <div className="flex gap-4">
        <div className="flex-1">
          <p className={`text-xs font-semibold mb-2 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{t('reader.fontSize')} ({settings.fontSize}%)</p>
          <div className="flex items-center gap-2">
            <button onClick={() => onFontSizeChange(settings.fontSize - 10)} className={btnBase(false)}>-</button>
            <button onClick={() => onFontSizeChange(settings.fontSize + 10)} className={btnBase(false)}>+</button>
          </div>
        </div>
        <div className="flex-1">
          <p className={`text-xs font-semibold mb-2 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{t('reader.lineHeight')}</p>
          <div className="flex items-center gap-2">
            <button onClick={() => onLineHeightChange(Math.max(1, settings.lineHeight - 0.2))} className={btnBase(false)}>紧</button>
            <button onClick={() => onLineHeightChange(Math.min(3, settings.lineHeight + 0.2))} className={btnBase(false)}>松</button>
          </div>
        </div>
      </div>

      {/* Font family */}
      <div>
        <p className={`text-xs font-semibold mb-2 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{t('reader.fontFamily')}</p>
        <select value={settings.fontFamily} onChange={(e) => onFontFamilyChange(e.target.value)}
          className={`w-full p-2 rounded border focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs ${
            isDark ? 'bg-[#333] border-gray-600' : 'bg-white border-gray-200'
          }`}>
          {fonts.map((f) => <option key={f.value} value={f.value}>{f.name}</option>)}
        </select>
      </div>

      {/* Page animation */}
      {onPageAnimationChange && (
        <div>
          <p className={`text-xs font-semibold mb-2 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{t('reader.pageAnimation')}</p>
          <div className="flex gap-2">
            <button onClick={() => onPageAnimationChange('none')} className={btnBase(settings.pageAnimation === 'none')}>{t('reader.none')}</button>
            <button onClick={() => onPageAnimationChange('slide')} className={btnBase(settings.pageAnimation === 'slide')}>{t('reader.slide')}</button>
            <button onClick={() => onPageAnimationChange('cover')} className={btnBase(settings.pageAnimation === 'cover')}>{t('reader.cover')}</button>
            <button onClick={() => onPageAnimationChange('fade')} className={btnBase(settings.pageAnimation === 'fade')}>淡入</button>
          </div>
        </div>
      )}

      {/* Layout mode */}
      {onLayoutModeChange && (
        <div>
          <p className={`text-xs font-semibold mb-2 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{t('reader.readingMode')}</p>
          <div className="flex gap-2">
            <button onClick={() => onLayoutModeChange('single')} className={btnBase(settings.layoutMode === 'single')}>{t('reader.single')}</button>
            <button onClick={() => onLayoutModeChange('dual')} className={btnBase(settings.layoutMode === 'dual')}>{t('reader.dual')}</button>
            <button onClick={() => onLayoutModeChange('scroll')} className={btnBase(settings.layoutMode === 'scroll')}>{t('reader.scroll')}</button>
          </div>
        </div>
      )}

      {/* Margin size */}
      {onMarginSizeChange && (
        <div>
          <p className={`text-xs font-semibold mb-2 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{t('reader.margin')}</p>
          <div className="flex gap-2">
            <button onClick={() => onMarginSizeChange('narrow')} className={btnBase(settings.marginSize === 'narrow')}>{t('reader.narrow')}</button>
            <button onClick={() => onMarginSizeChange('normal')} className={btnBase(settings.marginSize === 'normal')}>{t('reader.normal')}</button>
            <button onClick={() => onMarginSizeChange('wide')} className={btnBase(settings.marginSize === 'wide')}>{t('reader.wide')}</button>
          </div>
        </div>
      )}

      {/* Text align */}
      {onTextAlignChange && (
        <div>
          <p className={`text-xs font-semibold mb-2 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{t('reader.align')}</p>
          <div className="flex gap-2">
            <button onClick={() => onTextAlignChange('left')} className={btnBase(settings.textAlign === 'left')}>{t('reader.left2')}</button>
            <button onClick={() => onTextAlignChange('justify')} className={btnBase(settings.textAlign === 'justify')}>{t('reader.justify')}</button>
          </div>
        </div>
      )}

      {/* Letter spacing */}
      {onLetterSpacingChange && (
        <div>
          <p className={`text-xs font-semibold mb-2 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{t('reader.letterSpacing')} ({settings.letterSpacing}px)</p>
          <div className="flex items-center gap-2">
            <button onClick={() => onLetterSpacingChange(Math.max(0, settings.letterSpacing - 1))} className={btnBase(false)}>-</button>
            <input type="range" min={0} max={10} value={settings.letterSpacing}
              onChange={(e) => onLetterSpacingChange(parseInt(e.target.value) || 0)}
              className="flex-1 h-1 accent-blue-500" />
            <button onClick={() => onLetterSpacingChange(Math.min(10, settings.letterSpacing + 1))} className={btnBase(false)}>+</button>
          </div>
        </div>
      )}

      {/* Writing mode */}
      {onWritingModeChange && (
        <div>
          <p className={`text-xs font-semibold mb-2 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{t('reader.writingMode')}</p>
          <div className="flex gap-2">
            <button onClick={() => onWritingModeChange('horizontal-tb')} className={btnBase(settings.writingMode === 'horizontal-tb')}>{t('reader.horizontal')}</button>
            <button onClick={() => onWritingModeChange('vertical-rl')} className={btnBase(settings.writingMode === 'vertical-rl')}>{t('reader.verticalRL')}</button>
            <button onClick={() => onWritingModeChange('vertical-lr')} className={btnBase(settings.writingMode === 'vertical-lr')}>{t('reader.verticalLR')}</button>
          </div>
        </div>
      )}
    </div>
  )
}
