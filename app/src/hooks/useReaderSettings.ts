import { useState, useCallback, useEffect } from 'react'

export type Theme = 'light' | 'sepia' | 'dark' | 'gray' | 'night-blue' | 'night-green'
export type PageAnimation = 'none' | 'slide' | 'cover' | 'fade' | 'curl' | 'push' | 'zoom'
export type LayoutMode = 'single' | 'dual' | 'scroll'
export type WritingMode = 'horizontal-tb' | 'vertical-rl' | 'vertical-lr'
export type MarginSize = 'narrow' | 'normal' | 'wide'
export type TextAlign = 'left' | 'justify'

export interface FontOption {
  name: string
  value: string
}

export interface ReaderSettings {
  theme: Theme
  fontSize: number
  lineHeight: number
  fontFamily: string
  pageAnimation: PageAnimation
  layoutMode: LayoutMode
  marginSize: MarginSize
  textAlign: TextAlign
  letterSpacing: number
  writingMode: WritingMode
}

const THEMES: Record<Theme, { bg: string; text: string; codeBg: string }> = {
  light: { bg: '#ffffff', text: '#333333', codeBg: '#f5f5f5' },
  sepia: { bg: '#fdf6e3', text: '#433422', codeBg: '#e8e0d0' },
  dark: { bg: '#1e1e1e', text: '#cccccc', codeBg: '#2d2d2d' },
  gray: { bg: '#f0f0f0', text: '#444444', codeBg: '#e0e0e0' },
  'night-blue': { bg: '#0d1b2a', text: '#b8c7d6', codeBg: '#1b2838' },
  'night-green': { bg: '#0a1a0f', text: '#b8d6c0', codeBg: '#1a2a1f' },
}

const DEFAULT_FONTS: FontOption[] = [
  // === 中文字体 (Chinese Fonts) ===
  { name: '系统默认', value: 'system-ui, sans-serif' },
  { name: '宋体', value: 'SimSun, serif' },
  { name: '黑体', value: 'SimHei, sans-serif' },
  { name: '楷体', value: 'KaiTi, serif' },
  { name: '仿宋', value: 'FangSong, serif' },
  { name: '微软雅黑', value: '"Microsoft YaHei", "MicrosoftYaHei", sans-serif' },
  { name: '思源宋体', value: '"Noto Serif CJK SC", "Source Han Serif SC", "Noto Serif SC", serif' },
  { name: '思源黑体', value: '"Noto Sans CJK SC", "Source Han Sans SC", "Noto Sans SC", sans-serif' },
  { name: '霞鹜文楷', value: '"LXGW WenKai", "霞鹜文楷", "LXGWWenKai", serif' },
  { name: '仓耳今楷', value: '"TsangerJinKai", "仓耳今楷", "TsangerJinKai03", serif' },
  { name: '华文细黑', value: '"STXihei", "华文细黑", sans-serif' },
  { name: '华文楷体', value: '"STKaiti", "华文楷体", serif' },
  { name: '华文宋体', value: '"STSong", "华文宋体", serif' },
  { name: '华文仿宋', value: '"STFangsong", "华文仿宋", serif' },
  { name: '方正书宋', value: '"FZShuSong", "方正书宋", serif' },
  { name: '方正楷体', value: '"FZKaiTi", "方正楷体", serif' },
  // === 英文字体 (English Fonts) ===
  { name: 'Georgia', value: 'Georgia, "Times New Roman", serif' },
  { name: 'Palatino', value: '"Palatino Linotype", "Book Antiqua", Palatino, serif' },
  { name: 'Garamond', value: 'Garamond, "EB Garamond", "Times New Roman", serif' },
  { name: 'Bookerly', value: 'Bookerly, Georgia, "Times New Roman", serif' },
  { name: 'Merriweather', value: 'Merriweather, Georgia, serif' },
  { name: 'Lora', value: 'Lora, Georgia, serif' },
  { name: 'EB Garamond', value: '"EB Garamond", Garamond, serif' },
  { name: 'Source Serif', value: '"Source Serif 4", "Source Serif Pro", Georgia, serif' },
  { name: 'Avenir', value: 'Avenir, "Segoe UI", sans-serif' },
  { name: 'Roboto', value: 'Roboto, "Helvetica Neue", sans-serif' },
  { name: 'Open Sans', value: '"Open Sans", "Helvetica Neue", sans-serif' },
  { name: 'Lato', value: 'Lato, "Helvetica Neue", sans-serif' },
  { name: 'Source Sans', value: '"Source Sans 3", "Source Sans Pro", "Segoe UI", sans-serif' },
  { name: 'Inter', value: 'Inter, "Segoe UI", sans-serif' },
  { name: 'Noto Sans', value: '"Noto Sans", "Segoe UI", sans-serif' },
  { name: 'PT Serif', value: '"PT Serif", Georgia, serif' },
  { name: 'Literata', value: 'Literata, Georgia, serif' },
  { name: 'Atkinson Hyperlegible', value: '"Atkinson Hyperlegible", Arial, sans-serif' },
  // === 等宽字体 (Monospace) ===
  { name: '等宽 (Courier)', value: '"Courier New", Courier, monospace' },
  { name: '等宽 (Consolas)', value: 'Consolas, "Courier New", monospace' },
  { name: '等宽 (JetBrains Mono)', value: '"JetBrains Mono", Consolas, monospace' },
  { name: '等宽 (Fira Code)', value: '"Fira Code", Consolas, monospace' },
  { name: '等宽 (Source Code Pro)', value: '"Source Code Pro", Consolas, monospace' },
]

const SETTINGS_KEY = 'anx-reader-settings'

function loadSettings(): Partial<ReaderSettings> {
  try {
    const saved = localStorage.getItem(SETTINGS_KEY)
    if (saved) return JSON.parse(saved)
  } catch {}
  return {}
}

const DEFAULT_SETTINGS: ReaderSettings = {
  theme: 'sepia',
  fontSize: 100,
  lineHeight: 1.8,
  fontFamily: DEFAULT_FONTS[0].value,
  pageAnimation: 'none',
  layoutMode: 'single',
  marginSize: 'normal',
  textAlign: 'justify',
  letterSpacing: 0,
  writingMode: 'horizontal-tb',
}

export function useReaderSettings(initialSettings?: Partial<ReaderSettings>) {
  const [settings, setSettings] = useState<ReaderSettings>({
    ...DEFAULT_SETTINGS,
    ...loadSettings(),
    ...initialSettings,
  })

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
    } catch {}
  }, [settings])

  const setTheme = useCallback((theme: Theme) => setSettings((p) => ({ ...p, theme })), [])
  const setFontSize = useCallback((fontSize: number) =>
    setSettings((p) => ({ ...p, fontSize: Math.max(50, Math.min(200, fontSize)) })), [])
  const setLineHeight = useCallback((lineHeight: number) =>
    setSettings((p) => ({ ...p, lineHeight: Math.max(1, Math.min(3, lineHeight)) })), [])
  const setFontFamily = useCallback((fontFamily: string) => setSettings((p) => ({ ...p, fontFamily })), [])
  const setPageAnimation = useCallback((pageAnimation: PageAnimation) => setSettings((p) => ({ ...p, pageAnimation })), [])
  const setLayoutMode = useCallback((layoutMode: LayoutMode) => setSettings((p) => ({ ...p, layoutMode })), [])
  const setMarginSize = useCallback((marginSize: MarginSize) => setSettings((p) => ({ ...p, marginSize })), [])
  const setTextAlign = useCallback((textAlign: TextAlign) => setSettings((p) => ({ ...p, textAlign })), [])
  const setLetterSpacing = useCallback((letterSpacing: number) =>
    setSettings((p) => ({ ...p, letterSpacing: Math.max(0, Math.min(10, letterSpacing)) })), [])
  const setWritingMode = useCallback((writingMode: WritingMode) => setSettings((p) => ({ ...p, writingMode })), [])

  const getThemeColors = useCallback(() => THEMES[settings.theme], [settings.theme])

  const marginValues = {
    narrow: 'py-2 px-6 md:px-12 lg:px-16',
    normal: 'py-4 px-12 md:px-20 lg:px-24',
    wide: 'py-8 px-16 md:px-28 lg:px-32',
  }

  return {
    settings, setTheme, setFontSize, setLineHeight, setFontFamily,
    setPageAnimation, setLayoutMode, setMarginSize, setTextAlign,
    setLetterSpacing, setWritingMode,
    getThemeColors, marginValues,
    fonts: DEFAULT_FONTS,
    themes: Object.keys(THEMES) as Theme[],
  }
}
