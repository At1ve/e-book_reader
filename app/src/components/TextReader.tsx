import { useState, useEffect, useCallback, useRef } from 'react'
import type { Book } from '../types'
import { useBookStore } from '../store/bookStore'
import { useIdle, useReaderSettings, useTts } from '../hooks'
import { parseTxtFile, splitIntoPages } from '../utils/txtParser'
import {
  ReaderHeader,
  ReaderSidebar,
  ReaderSettingsPanel,
  ReaderProgress,
  KeyboardShortcuts,
  type SidebarTab,
  type SearchResult,
} from '../components/ReaderComponents'

interface TextReaderProps {
  book: Book
  onBack: () => void
}

export function TextReader({ book, onBack }: TextReaderProps) {
  const { updateTXTProgress, addBookmark: addBookmarkStore, removeBookmark: removeBookmarkStore, updateReadingStats } = useBookStore()

  const [pages, setPages] = useState<string[]>([])
  const [currentPage, setCurrentPage] = useState(0)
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
  const viewerRef = useRef<HTMLDivElement>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const { isIdle } = useIdle({ timeout: 3000 })
  const {
    settings, setTheme, setFontSize, setLineHeight, setFontFamily,
    setPageAnimation, setTextAlign, setLetterSpacing, setWritingMode,
    getThemeColors, marginValues, fonts,
  } = useReaderSettings()
  const tts = useTts()

  const themeColors = getThemeColors()
  const isDark = settings.theme === 'dark'
  const currentLocation = `page-${currentPage}`
  const isBookmarked = bookmarks.some((b) => b.location === currentLocation)

  useEffect(() => {
    const loadBook = async () => {
      try {
        const fileBuffer = await window.electronAPI.readFile(book.filePath)
        if (!fileBuffer) { alert('无法读取文件'); return }

        const arrayBuffer = fileBuffer.buffer.slice(
          fileBuffer.byteOffset, fileBuffer.byteOffset + fileBuffer.byteLength
        ) as ArrayBuffer
        const uint8Array = new Uint8Array(arrayBuffer)
        const fakeFile = new File([uint8Array], book.title + '.txt', { type: 'text/plain' })
        const txtBook = await parseTxtFile(fakeFile, book.filePath)
        const pageList = splitIntoPages(txtBook.content, Math.round(2000 * (100 / settings.fontSize)))

        setPages(pageList)

        if (book.bookmarks) {
          setBookmarks(book.bookmarks.map((b) => ({
            id: b.cfi, label: b.label, text: b.text, location: b.cfi, time: b.time,
          })))
        }

        const savedProgress = book.txtProgress
        if (savedProgress && savedProgress.currentPage > 0) {
          setCurrentPage(Math.min(savedProgress.currentPage, pageList.length - 1))
        }

        timerRef.current = setInterval(() => {
          updateReadingStats(book.id, 1 / 60)
        }, 60000)
      } catch (e) { console.error('加载失败:', e); alert('加载书籍失败') }
    }

    loadBook()

    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [book.filePath, book.title])

  const pagesRef = useRef(pages)
  pagesRef.current = pages

  const goToPage = useCallback((page: number) => {
    const currentPages = pagesRef.current
    if (currentPages.length === 0 || page < 0 || page >= currentPages.length) return
    setCurrentPage(page)
    const characterOffset = currentPages.slice(0, page).join('\n').length
    updateTXTProgress(book.id, { currentPage: page, characterOffset })
  }, [book.id, updateTXTProgress])

  const handleBookmarkClick = useCallback((bookmark: { id: string; location: string }) => {
    const page = parseInt(bookmark.location.replace('page-', '')) || 0
    goToPage(page)
  }, [goToPage])

  const handleRemoveBookmark = useCallback((id: string) => {
    const bookmark = bookmarks.find((b) => b.id === id)
    if (bookmark) {
      setBookmarks((prev) => prev.filter((b) => b.id !== id))
      removeBookmarkStore(book.id, bookmark.location)
    }
  }, [book.id, bookmarks, removeBookmarkStore])

  const handleToggleBookmark = useCallback(() => {
    const location = `page-${currentPage}`
    const existing = bookmarks.find((b) => b.location === location)
    if (existing) {
      setBookmarks((prev) => prev.filter((b) => b.id !== existing.id))
      removeBookmarkStore(book.id, location)
    } else {
      const text = pages[currentPage]?.slice(0, 50) || ''
      const newBookmark = {
        id: `${Date.now()}`,
        label: `第 ${currentPage + 1} 页`,
        text, location, time: Date.now(),
      }
      setBookmarks((prev) => [...prev, newBookmark])
      addBookmarkStore(book.id, { cfi: location, label: newBookmark.label, text, time: newBookmark.time })
    }
  }, [currentPage, bookmarks, pages, book.id, addBookmarkStore, removeBookmarkStore])

  const handleSearch = useCallback(() => {
    if (!searchQuery.trim()) { setSearchResults([]); return }
    const currentPages = pagesRef.current
    const results: SearchResult[] = []
    const query = searchQuery.toLowerCase()
    currentPages.forEach((page, index) => {
      const lowerPage = page.toLowerCase()
      if (lowerPage.includes(query)) {
        const maxLen = 60
        const start = Math.max(0, lowerPage.indexOf(query) - maxLen / 2)
        const end = Math.min(page.length, start + maxLen)
        const excerpt = (start > 0 ? '...' : '') + page.slice(start, end) + (end < page.length ? '...' : '')
        results.push({ id: `search-${index}`, label: `第 ${index + 1} 页`, excerpt, location: `page-${index}` })
      }
    })
    setSearchResults(results)
  }, [searchQuery])

  useEffect(() => { handleSearch() }, [searchQuery])

  const handleSearchResultClick = useCallback((result: SearchResult) => {
    if (result.location) {
      const page = parseInt(result.location.replace('page-', '')) || 0
      goToPage(page)
    }
  }, [goToPage])

  const handleProgressChange = useCallback((val: number) => {
    const page = Math.round((val / 100) * (pages.length - 1))
    goToPage(page)
  }, [pages.length, goToPage])

  const currentPageRef = useRef(currentPage)
  currentPageRef.current = currentPage
  const goToPageRef = useRef(goToPage)
  goToPageRef.current = goToPage
  const wheelAccumRef = useRef(0)
  const wheelNavPendingRef = useRef(false)
  const wheelNavTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const viewer = viewerRef.current
    if (!viewer) return

    const handleWheel = (e: WheelEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) return
      e.preventDefault()
      if (wheelNavPendingRef.current) return
      wheelAccumRef.current += e.deltaY
      if (wheelAccumRef.current >= 60) {
        wheelNavPendingRef.current = true
        goToPageRef.current(currentPageRef.current + 1)
        wheelAccumRef.current = 0
        wheelNavTimeoutRef.current = setTimeout(() => { wheelNavPendingRef.current = false }, 300)
      } else if (wheelAccumRef.current <= -60) {
        wheelNavPendingRef.current = true
        goToPageRef.current(currentPageRef.current - 1)
        wheelAccumRef.current = 0
        wheelNavTimeoutRef.current = setTimeout(() => { wheelNavPendingRef.current = false }, 300)
      }
    }

    viewer.addEventListener('wheel', handleWheel, { passive: false })
    return () => {
      viewer.removeEventListener('wheel', handleWheel)
      if (wheelNavTimeoutRef.current) clearTimeout(wheelNavTimeoutRef.current)
    }
  }, [])

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) return
    switch (e.key) {
      case 'ArrowLeft': case 'PageUp': goToPage(currentPage - 1); break
      case 'ArrowRight': case 'PageDown': case ' ': e.preventDefault(); goToPage(currentPage + 1); break
      case 'Escape':
        if (document.fullscreenElement) document.exitFullscreen()
        else if (isShortcutsOpen) setIsShortcutsOpen(false)
        else if (isSettingsOpen) setIsSettingsOpen(false)
        else if (isSidebarOpen) setIsSidebarOpen(false)
        else onBack()
        break
      case 'F11': e.preventDefault(); toggleFullscreen(); break
      case '?': e.preventDefault(); setIsShortcutsOpen((v) => !v); break
    }
  }, [currentPage, goToPage, onBack, isShortcutsOpen, isSettingsOpen, isSidebarOpen, toggleFullscreen])

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  const toggleTts = useCallback(() => {
    if (tts.isSpeaking) { tts.stop(); setIsSpeaking(false) }
    else { tts.speak(pages[currentPage] || ''); setIsSpeaking(true) }
  }, [tts, pages, currentPage])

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

  const progress = pages.length > 0 ? ((currentPage + 1) / pages.length) * 100 : 0

  return (
    <div className="fixed inset-0 flex flex-col" style={{ backgroundColor: themeColors.bg, color: themeColors.text }}>
      <ReaderHeader
        title={book.title}
        isIdle={isIdle}
        isSidebarOpen={isSidebarOpen}
        isSettingsOpen={isSettingsOpen}
        isDark={isDark}
        isBookmarked={isBookmarked}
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
        onWritingModeChange={setWritingMode}
        onClose={() => setIsSettingsOpen(false)}
      />

      <KeyboardShortcuts isOpen={isShortcutsOpen} isDark={isDark} onClose={() => setIsShortcutsOpen(false)} />

      <div className="flex-1 flex overflow-hidden pt-14 pb-12">
        <ReaderSidebar
          isOpen={isSidebarOpen} activeTab={sidebarTab} isDark={isDark}
          toc={[]} bookmarks={bookmarks}
          searchQuery={searchQuery} searchResults={searchResults} isSearching={false}
          onTabChange={setSidebarTab} onTocClick={() => {}}
          onBookmarkClick={handleBookmarkClick} onRemoveBookmark={handleRemoveBookmark}
          onSearchChange={setSearchQuery} onSearch={handleSearch}
          onSearchResultClick={handleSearchResultClick}
          onClose={() => setIsSidebarOpen(false)}
        />

        <div
          ref={viewerRef}
          className="flex-1 overflow-y-auto px-8 py-6 cursor-pointer"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect()
            if (e.clientX - rect.left < rect.width / 3) goToPage(currentPage - 1)
            else if (e.clientX - rect.left > (rect.width * 2) / 3) goToPage(currentPage + 1)
          }}
        >
          <div
            className="max-w-2xl mx-auto whitespace-pre-wrap leading-relaxed"
            style={{
              fontSize: `${settings.fontSize}%`,
              lineHeight: settings.lineHeight,
              fontFamily: settings.fontFamily,
              textAlign: settings.textAlign,
              letterSpacing: settings.letterSpacing > 0 ? `${settings.letterSpacing}px` : undefined,
              writingMode: settings.writingMode !== 'horizontal-tb' ? settings.writingMode : undefined,
              direction: settings.writingMode === 'vertical-rl' ? 'rtl' : undefined,
            }}
          >
            {pages[currentPage] || '加载中...'}
          </div>
        </div>
      </div>

      {/* Invisible trigger zone at bottom to show the progress bar */}
      <div
        className="absolute bottom-0 left-0 right-0 h-2 z-30"
        onMouseEnter={() => setProgressBarVisible(true)}
      />
      <div onMouseLeave={() => setProgressBarVisible(false)}>
        <ReaderProgress
          progress={progress} visible={progressBarVisible} isDark={isDark} isLocationsReady={true}
          onProgressChange={handleProgressChange}
        />
      </div>
    </div>
  )
}
