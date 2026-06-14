import { useState, useEffect, useCallback, useRef } from 'react'
import type { Book } from '../types'
import { useBookStore } from '../store/bookStore'
import { useIdle, useReaderSettings, useTts } from '../hooks'
import { parseDocxFile } from '../utils/docxParser'
import {
  ReaderHeader,
  ReaderSidebar,
  ReaderSettingsPanel,
  ReaderProgress,
  KeyboardShortcuts,
  type SidebarTab,
  type SearchResult,
} from '../components/ReaderComponents'

interface DocxReaderProps {
  book: Book
  onBack: () => void
}

export function DocxReader({ book, onBack }: DocxReaderProps) {
  const { updateTXTProgress, addBookmark: addBookmarkStore, removeBookmark: removeBookmarkStore, updateReadingStats } = useBookStore()

  const [html, setHtml] = useState('')
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('BOOKMARK')
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<SearchResult[]>([])
  const [bookmarks, setBookmarks] = useState<{ id: string; label: string; text: string; location: string; time: number }[]>([])
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [progressBarVisible, setProgressBarVisible] = useState(false)
  const contentRef = useRef<HTMLDivElement>(null)
  const savedScrollRef = useRef<number>(0)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const { isIdle } = useIdle({ timeout: 3000 })
  const {
    settings, setTheme, setFontSize, setLineHeight, setFontFamily,
    setPageAnimation, setTextAlign, setLetterSpacing,
    getThemeColors, fonts,
  } = useReaderSettings()
  const tts = useTts()

  const themeColors = getThemeColors()
  const isDark = settings.theme === 'dark'

  const getScrollPercent = useCallback(() => {
    if (!contentRef.current) return 0
    const { scrollTop, scrollHeight, clientHeight } = contentRef.current
    if (scrollHeight <= clientHeight) return 100
    return Math.min(100, Math.max(0, (scrollTop / (scrollHeight - clientHeight)) * 100))
  }, [])

  const currentLocation = `scroll-${Math.round(getScrollPercent())}`
  const isBookmarked = bookmarks.some((b) => b.location === currentLocation)

  useEffect(() => {
    const loadBook = async () => {
      try {
        const fileBuffer = await window.electronAPI.readFile(book.filePath)
        if (!fileBuffer) { alert('无法读取文件'); return }

        const arrayBuffer = fileBuffer.buffer.slice(
          fileBuffer.byteOffset,
          fileBuffer.byteOffset + fileBuffer.byteLength
        ) as ArrayBuffer

        const docx = await parseDocxFile(arrayBuffer)
        setHtml(docx.html)

        if (book.bookmarks) {
          setBookmarks(book.bookmarks.map((b) => ({
            id: b.cfi, label: b.label, text: b.text, location: b.cfi, time: b.time,
          })))
        }

        savedScrollRef.current = book.txtProgress?.characterOffset || 0

        timerRef.current = setInterval(() => {
          updateReadingStats(book.id, 1 / 60)
        }, 60000)
      } catch (e) { console.error('加载失败:', e) }
    }

    loadBook()

    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [book.filePath])

  useEffect(() => {
    if (html && contentRef.current) {
      if (savedScrollRef.current > 0) {
        contentRef.current.scrollTop = savedScrollRef.current
        savedScrollRef.current = 0
      }
      const container = contentRef.current.querySelector('.docx-content')
      if (container) {
        container.querySelectorAll('p, h1, h2, h3, h4, h5, h6, li, td, th').forEach((el, i) => {
          el.setAttribute('data-search-id', `s-${i}`)
        })
      }
    }
  }, [html])

  const handleScroll = useCallback(() => {
    if (!contentRef.current) return
    const { scrollTop } = contentRef.current
    updateTXTProgress(book.id, {
      currentPage: Math.round(getScrollPercent()),
      characterOffset: scrollTop,
    })
  }, [book.id, getScrollPercent, updateTXTProgress])

  const handleToggleBookmark = useCallback(() => {
    if (!currentLocation) return
    const existing = bookmarks.find((b) => b.location === currentLocation)
    if (existing) {
      setBookmarks((prev) => prev.filter((b) => b.id !== existing.id))
      removeBookmarkStore(book.id, currentLocation)
    } else {
      const newBm = {
        id: `${Date.now()}`,
        label: `进度: ${getScrollPercent().toFixed(1)}%`,
        text: `滚动位置 ${getScrollPercent().toFixed(1)}%`,
        location: currentLocation,
        time: Date.now(),
      }
      setBookmarks((prev) => [...prev, newBm])
      addBookmarkStore(book.id, { cfi: currentLocation, label: newBm.label, text: newBm.text, time: newBm.time })
    }
  }, [currentLocation, bookmarks, book.id, getScrollPercent, addBookmarkStore, removeBookmarkStore])

  const handleBookmarkClick = useCallback((bookmark: { id: string; location: string }) => {
    const pct = parseInt(bookmark.location.replace('scroll-', '')) || 0
    if (contentRef.current) {
      const { scrollHeight, clientHeight } = contentRef.current
      contentRef.current.scrollTop = (pct / 100) * (scrollHeight - clientHeight)
    }
  }, [])

  const handleRemoveBookmark = useCallback((id: string) => {
    const bm = bookmarks.find((b) => b.id === id)
    if (bm) {
      setBookmarks((prev) => prev.filter((b) => b.id !== id))
      removeBookmarkStore(book.id, bm.location)
    }
  }, [book.id, bookmarks, removeBookmarkStore])

  const handleSearch = useCallback(() => {
    if (!searchQuery.trim() || !contentRef.current) { setSearchResults([]); return }
    const results: SearchResult[] = []
    const query = searchQuery.toLowerCase()
    const container = contentRef.current.querySelector('.docx-content')
    if (!container) { setSearchResults([]); return }
    container.querySelectorAll('[data-search-id]').forEach((el) => {
      const text = el.textContent || ''
      const lowerText = text.toLowerCase()
      if (lowerText.includes(query)) {
        const idx = lowerText.indexOf(query)
        const start = Math.max(0, idx - 30)
        const end = Math.min(text.length, start + 80)
        const id = el.getAttribute('data-search-id')!
        results.push({
          id,
          label: `结果 ${results.length + 1}`,
          excerpt: (start > 0 ? '...' : '') + text.slice(start, end) + (end < text.length ? '...' : ''),
          location: id,
        })
      }
      if (results.length >= 20) return results
    })
    setSearchResults(results.slice(0, 20))
  }, [searchQuery])

  useEffect(() => { handleSearch() }, [searchQuery, handleSearch])

  const toggleTts = useCallback(() => {
    if (tts.isSpeaking) { tts.stop(); setIsSpeaking(false) }
    else { tts.speak(contentRef.current?.textContent?.slice(0, 5000) || ''); setIsSpeaking(true) }
  }, [tts])

  useEffect(() => { if (!tts.isSpeaking && isSpeaking) setIsSpeaking(false) }, [tts.isSpeaking, isSpeaking])

  useEffect(() => {
    const handleFullscreenChange = () => setIsFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange)
  }, [])

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {})
    else document.exitFullscreen()
  }, [])

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) return
    switch (e.key) {
      case 'Escape':
        if (document.fullscreenElement) document.exitFullscreen()
        else if (isShortcutsOpen) setIsShortcutsOpen(false)
        else if (isSettingsOpen) setIsSettingsOpen(false)
        else if (isSidebarOpen) setIsSidebarOpen(false)
        else onBack()
        break
      case 'ArrowUp': if (contentRef.current) contentRef.current.scrollBy({ top: -100, behavior: 'smooth' }); break
      case 'ArrowDown': if (contentRef.current) contentRef.current.scrollBy({ top: 100, behavior: 'smooth' }); break
      case 'F11': e.preventDefault(); toggleFullscreen(); break
      case '?': e.preventDefault(); setIsShortcutsOpen((v) => !v); break
    }
  }, [onBack, isShortcutsOpen, isSettingsOpen, isSidebarOpen, toggleFullscreen])

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  return (
    <div className="fixed inset-0 flex flex-col" style={{ backgroundColor: themeColors.bg, color: themeColors.text }}>
      <ReaderHeader
        title={book.title} isIdle={isIdle}
        isSidebarOpen={isSidebarOpen} isSettingsOpen={isSettingsOpen}
        isDark={isDark} isBookmarked={isBookmarked}
        isSpeaking={isSpeaking || tts.isSpeaking}
        isFullscreen={isFullscreen}
        onBack={onBack}
        onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
        onToggleSettings={() => setIsSettingsOpen(!isSettingsOpen)}
        onToggleSearch={() => { setSidebarTab('SEARCH'); setIsSidebarOpen(true) }}
        onToggleBookmark={handleToggleBookmark}
        onToggleTts={toggleTts}
        onToggleShortcuts={() => setIsShortcutsOpen((v) => !v)}
        onToggleFullscreen={toggleFullscreen}
        isSearchOpen={sidebarTab === 'SEARCH' && isSidebarOpen}
      />
      <ReaderSettingsPanel
        isOpen={isSettingsOpen} isDark={isDark} settings={settings} fonts={fonts}
        onThemeChange={setTheme} onFontSizeChange={setFontSize}
        onLineHeightChange={setLineHeight} onFontFamilyChange={setFontFamily}
        onPageAnimationChange={setPageAnimation}
        onTextAlignChange={setTextAlign}
        onLetterSpacingChange={setLetterSpacing}
        onClose={() => setIsSettingsOpen(false)}
      />
      <KeyboardShortcuts isOpen={isShortcutsOpen} isDark={isDark} onClose={() => setIsShortcutsOpen(false)} />
      <div className="flex-1 flex overflow-hidden pt-14 pb-12">
        <ReaderSidebar
          isOpen={isSidebarOpen} activeTab={sidebarTab} isDark={isDark}
          toc={[]} bookmarks={bookmarks} searchQuery={searchQuery}
          searchResults={searchResults} isSearching={false}
          onTabChange={setSidebarTab} onTocClick={() => {}}
          onBookmarkClick={handleBookmarkClick} onRemoveBookmark={handleRemoveBookmark}
          onSearchChange={setSearchQuery} onSearch={handleSearch}
          onSearchResultClick={(r) => {
            const el = contentRef.current?.querySelector(`[data-search-id="${r.id}"]`)
            el?.scrollIntoView({ behavior: 'smooth' })
          }}
          onClose={() => setIsSidebarOpen(false)}
        />
        <div ref={contentRef} className="flex-1 overflow-y-auto px-8 py-6" onScroll={handleScroll}>
          <div
            className="max-w-2xl mx-auto docx-content"
            style={{ fontSize: `${settings.fontSize}%`, lineHeight: settings.lineHeight, fontFamily: settings.fontFamily, textAlign: settings.textAlign, letterSpacing: settings.letterSpacing > 0 ? `${settings.letterSpacing}px` : undefined }}
            dangerouslySetInnerHTML={{ __html: html || '加载中...' }}
          />
          <style>{`
            .docx-content h1 { font-size: 1.8em; margin: 1em 0 0.5em; font-weight: bold; }
            .docx-content h2 { font-size: 1.5em; margin: 0.8em 0 0.4em; font-weight: bold; }
            .docx-content h3 { font-size: 1.2em; margin: 0.6em 0 0.3em; font-weight: bold; }
            .docx-content p { margin: 0.5em 0; }
            .docx-content ul, .docx-content ol { margin: 0.5em 0; padding-left: 2em; }
            .docx-content li { margin: 0.25em 0; }
            .docx-content table { border-collapse: collapse; width: 100%; margin: 1em 0; }
            .docx-content th, .docx-content td { border: 1px solid ${isDark ? '#444' : '#ddd'}; padding: 0.5em; }
            .docx-content img { max-width: 100%; height: auto; }
          `}</style>
        </div>
      </div>
      {/* Invisible trigger zone at bottom to show the progress bar */}
      <div
        className="absolute bottom-0 left-0 right-0 h-2 z-30"
        onMouseEnter={() => setProgressBarVisible(true)}
      />
      <div onMouseLeave={() => setProgressBarVisible(false)}>
        <ReaderProgress progress={getScrollPercent()} visible={progressBarVisible} isDark={isDark} isLocationsReady={true} />
      </div>
    </div>
  )
}
