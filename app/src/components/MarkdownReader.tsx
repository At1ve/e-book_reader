import { useState, useEffect, useCallback, useRef } from 'react'
import type { Book } from '../types'
import { useBookStore } from '../store/bookStore'
import { useIdle, useReaderSettings, useTts } from '../hooks'
import { parseMdFile, calculateProgress, type MdTocItem } from '../utils/mdParser'
import {
  ReaderHeader,
  ReaderSidebar,
  ReaderSettingsPanel,
  ReaderProgress,
  KeyboardShortcuts,
  type SidebarTab,
  type SearchResult,
} from '../components/ReaderComponents'

interface MarkdownReaderProps {
  book: Book
  onBack: () => void
}

export function MarkdownReader({ book, onBack }: MarkdownReaderProps) {
  const { updateTXTProgress, addBookmark: addBookmarkStore, removeBookmark: removeBookmarkStore, updateReadingStats } = useBookStore()

  const [html, setHtml] = useState('')
  const [toc, setToc] = useState<MdTocItem[]>([])
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('TOC')
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<SearchResult[]>([])
  const [activeHeadingId, setActiveHeadingId] = useState<string>('')
  const [bookmarks, setBookmarks] = useState<{ id: string; label: string; text: string; location: string; time: number }[]>([])
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [progressBarVisible, setProgressBarVisible] = useState(false)
  const contentRef = useRef<HTMLDivElement>(null)
  const headingOffsetsRef = useRef<Map<string, number>>(new Map())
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
  const currentLocation = activeHeadingId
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
        const fakeFile = new File([uint8Array], book.title + '.md', { type: 'text/markdown' })
        const mdBook = await parseMdFile(fakeFile)

        setHtml(mdBook.html)
        setToc(mdBook.toc)

        if (book.bookmarks) {
          setBookmarks(book.bookmarks.map((b) => ({
            id: b.cfi, label: b.label, text: b.text, location: b.cfi, time: b.time,
          })))
        }

        savedScrollRef.current = book.txtProgress?.characterOffset || 0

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

  useEffect(() => {
    if (!html || !contentRef.current) return

    const calculateOffsets = () => {
      if (!contentRef.current) return
      const offsets = new Map<string, number>()
      const container = contentRef.current
      const containerTop = container.getBoundingClientRect().top
      const headings = container.querySelectorAll('h1, h2, h3, h4, h5, h6')
      headings.forEach((heading) => {
        const id = heading.id
        if (id) offsets.set(id, heading.getBoundingClientRect().top - containerTop + container.scrollTop)
      })
      headingOffsetsRef.current = offsets
    }

    requestAnimationFrame(() => {
      calculateOffsets()
      if (savedScrollRef.current > 0 && contentRef.current) {
        contentRef.current.scrollTop = savedScrollRef.current
        savedScrollRef.current = 0
      }
    })
  }, [html, settings.fontSize, settings.lineHeight, settings.fontFamily])

  const saveProgress = useCallback((progress: number) => {
    if (!contentRef.current) return
    updateTXTProgress(book.id, {
      currentPage: Math.round(progress),
      characterOffset: contentRef.current.scrollTop,
    })
  }, [book.id, updateTXTProgress])

  const handleScroll = useCallback(() => {
    if (!contentRef.current) return
    const { scrollTop, scrollHeight, clientHeight } = contentRef.current
    const progress = calculateProgress(scrollTop, scrollHeight, clientHeight)
    saveProgress(progress)

    const offsets = headingOffsetsRef.current
    let currentId = ''
    for (const [id, offset] of offsets) {
      if (scrollTop >= offset - 100) currentId = id
    }
    if (currentId && currentId !== activeHeadingId) setActiveHeadingId(currentId)
  }, [saveProgress, activeHeadingId])

  const scrollToHeading = useCallback((id: string) => {
    const element = document.getElementById(id)
    if (element && contentRef.current) {
      const offset = element.getBoundingClientRect().top + contentRef.current.scrollTop - 20
      contentRef.current.scrollTo({ top: offset, behavior: 'smooth' })
    }
  }, [])

  const handleTocClick = useCallback((item: { id: string }) => scrollToHeading(item.id), [scrollToHeading])
  const handleBookmarkClick = useCallback((bookmark: { id: string; location: string }) => scrollToHeading(bookmark.location), [scrollToHeading])

  const handleRemoveBookmark = useCallback((id: string) => {
    const bookmark = bookmarks.find((b) => b.id === id)
    if (bookmark) {
      setBookmarks((prev) => prev.filter((b) => b.id !== id))
      removeBookmarkStore(book.id, bookmark.location)
    }
  }, [book.id, bookmarks, removeBookmarkStore])

  const handleToggleBookmark = useCallback(() => {
    if (!currentLocation) return
    const existing = bookmarks.find((b) => b.location === currentLocation)
    if (existing) {
      setBookmarks((prev) => prev.filter((b) => b.id !== existing.id))
      removeBookmarkStore(book.id, currentLocation)
    } else {
      const heading = document.getElementById(currentLocation)
      const text = heading?.textContent?.slice(0, 50) || currentLocation
      const newBookmark = {
        id: `${Date.now()}`, label: text, text, location: currentLocation, time: Date.now(),
      }
      setBookmarks((prev) => [...prev, newBookmark])
      addBookmarkStore(book.id, { cfi: currentLocation, label: text, text, time: newBookmark.time })
    }
  }, [currentLocation, bookmarks, book.id, addBookmarkStore, removeBookmarkStore])

  const handleSearch = useCallback(() => {
    if (!searchQuery.trim() || !contentRef.current) { setSearchResults([]); return }
    const results: SearchResult[] = []
    const query = searchQuery.toLowerCase()
    const walker = document.createTreeWalker(contentRef.current, NodeFilter.SHOW_TEXT)
    const textNodes: Text[] = []
    let node: Text | null
    while ((node = walker.nextNode() as Text | null)) {
      if (node.textContent?.toLowerCase().includes(query)) textNodes.push(node)
    }
    const seenHeadings = new Set<string>()
    textNodes.forEach((textNode) => {
      let parent = textNode.parentElement
      let headingId = ''
      let headingText = ''
      while (parent && parent !== contentRef.current) {
        if (/^h[1-6]$/i.test(parent.tagName)) { headingId = parent.id; headingText = parent.textContent || ''; break }
        parent = parent.parentElement
      }
      if (headingId && !seenHeadings.has(headingId)) {
        seenHeadings.add(headingId)
        const textContent = textNode.textContent || ''
        const lowerContent = textContent.toLowerCase()
        const index = lowerContent.indexOf(query)
        const maxLen = 60
        const start = Math.max(0, index - maxLen / 2)
        const end = Math.min(textContent.length, start + maxLen)
        results.push({
          id: `search-${headingId}`,
          label: headingText.slice(0, 50),
          excerpt: (start > 0 ? '...' : '') + textContent.slice(start, end) + (end < textContent.length ? '...' : ''),
          location: headingId,
        })
      }
    })
    setSearchResults(results.slice(0, 20))
  }, [searchQuery])

  useEffect(() => { handleSearch() }, [searchQuery, handleSearch])

  const handleSearchResultClick = useCallback((result: SearchResult) => {
    if (result.location) scrollToHeading(result.location)
  }, [scrollToHeading])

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

  const toggleTts = useCallback(() => {
    if (tts.isSpeaking) { tts.stop(); setIsSpeaking(false) }
    else {
      const text = contentRef.current?.textContent || ''
      tts.speak(text.slice(0, 5000))
      setIsSpeaking(true)
    }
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

  const getCurrentProgress = () => {
    if (!contentRef.current) return 0
    const { scrollTop, scrollHeight, clientHeight } = contentRef.current
    return calculateProgress(scrollTop, scrollHeight, clientHeight)
  }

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
          toc={toc.map((item) => ({ id: item.id, label: item.text, href: item.id }))}
          bookmarks={bookmarks} searchQuery={searchQuery} searchResults={searchResults} isSearching={false}
          onTabChange={setSidebarTab} onTocClick={handleTocClick}
          onBookmarkClick={handleBookmarkClick} onRemoveBookmark={handleRemoveBookmark}
          onSearchChange={setSearchQuery} onSearch={handleSearch} onSearchResultClick={handleSearchResultClick}
          onClose={() => setIsSidebarOpen(false)}
        />

        <div ref={contentRef} className="flex-1 overflow-y-auto px-8 py-6" onScroll={handleScroll}>
          <div
            className="max-w-2xl mx-auto markdown-content"
            style={{
              fontSize: `${settings.fontSize}%`,
              lineHeight: settings.lineHeight,
              fontFamily: settings.fontFamily,
              textAlign: settings.textAlign,
              letterSpacing: settings.letterSpacing > 0 ? `${settings.letterSpacing}px` : undefined,
            }}
            dangerouslySetInnerHTML={{ __html: html || '加载中...' }}
          />
          <style>{`
            .markdown-content h1 { font-size: 1.8em; margin: 1em 0 0.5em; font-weight: bold; border-bottom: 1px solid ${isDark ? '#444' : '#ddd'}; padding-bottom: 0.3em; }
            .markdown-content h2 { font-size: 1.5em; margin: 0.8em 0 0.4em; font-weight: bold; border-bottom: 1px solid ${isDark ? '#444' : '#ddd'}; padding-bottom: 0.2em; }
            .markdown-content h3 { font-size: 1.2em; margin: 0.6em 0 0.3em; font-weight: bold; }
            .markdown-content h4, .markdown-content h5, .markdown-content h6 { font-size: 1em; margin: 0.5em 0; font-weight: bold; }
            .markdown-content p { margin: 0.5em 0; }
            .markdown-content code { background: ${themeColors.codeBg}; padding: 0.2em 0.4em; border-radius: 3px; font-family: Consolas, monospace; font-size: 0.9em; }
            .markdown-content pre { background: ${themeColors.codeBg}; padding: 1em; border-radius: 6px; overflow-x: auto; margin: 1em 0; }
            .markdown-content pre code { background: none; padding: 0; }
            .markdown-content blockquote { border-left: 3px solid ${isDark ? '#555' : '#ccc'}; padding-left: 1em; margin: 1em 0; color: ${isDark ? '#999' : '#666'}; }
            .markdown-content ul, .markdown-content ol { margin: 0.5em 0; padding-left: 2em; }
            .markdown-content li { margin: 0.25em 0; }
            .markdown-content a { color: #3b82f6; text-decoration: none; }
            .markdown-content a:hover { text-decoration: underline; }
            .markdown-content img { max-width: 100%; height: auto; }
            .markdown-content hr { border: none; border-top: 1px solid ${isDark ? '#444' : '#ddd'}; margin: 1em 0; }
            .markdown-content table { border-collapse: collapse; width: 100%; margin: 1em 0; }
            .markdown-content th, .markdown-content td { border: 1px solid ${isDark ? '#444' : '#ddd'}; padding: 0.5em; }
            .markdown-content th { background: ${themeColors.codeBg}; }
          `}</style>
        </div>
      </div>

      {/* Invisible trigger zone at bottom to show the progress bar */}
      <div
        className="absolute bottom-0 left-0 right-0 h-2 z-30"
        onMouseEnter={() => setProgressBarVisible(true)}
      />
      <div onMouseLeave={() => setProgressBarVisible(false)}>
        <ReaderProgress progress={getCurrentProgress()} visible={progressBarVisible} isDark={isDark} isLocationsReady={true} />
      </div>
    </div>
  )
}
