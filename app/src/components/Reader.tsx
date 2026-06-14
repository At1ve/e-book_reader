import { useEffect, useRef, useState, useCallback } from 'react'
import ePub, { Book as EPubBook, Rendition } from 'epubjs'
import type { Book, Annotation } from '../types'
import { useBookStore } from '../store/bookStore'
import { useIdle, useReaderSettings, useTts } from '../hooks'
import {
  ReaderHeader,
  ReaderSidebar,
  ReaderSettingsPanel,
  ReaderProgress,
  KeyboardShortcuts,
  type SidebarTab,
  type TocItem,
  type SearchResult,
} from '../components/ReaderComponents'

interface ReaderProps {
  book: Book
  onBack: () => void
}

interface NavItem {
  id: string
  href: string
  label: string
  subitems?: NavItem[]
}

const ANNOTATION_COLORS: Record<string, string> = {
  yellow: 'rgba(255,230,0,0.4)',
  green: 'rgba(0,230,100,0.35)',
  blue: 'rgba(0,150,255,0.35)',
  pink: 'rgba(255,100,150,0.35)',
}

export function Reader({ book: initialBook, onBack }: ReaderProps) {
  const viewerRef = useRef<HTMLDivElement>(null)
  const bookRef = useRef<EPubBook | null>(null)
  const renditionRef = useRef<Rendition | null>(null)
  const progressDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const wheelAccumRef = useRef(0)
  const wheelNavPendingRef = useRef(false)
  const wheelNavTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const wheelCleanupRef = useRef<(() => void) | null>(null)
  const wheelDocRef = useRef<Document | null>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const pageDirRef = useRef<'next' | 'prev'>('next')

  const attachWheel = useCallback((doc: Document) => {
    if (doc === wheelDocRef.current) return
    wheelCleanupRef.current?.()
    wheelDocRef.current = doc

    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      e.stopPropagation()
      if (wheelNavPendingRef.current) return

      wheelAccumRef.current += e.deltaY
      if (wheelAccumRef.current >= 60) {
        wheelNavPendingRef.current = true
        pageDirRef.current = 'next'
        renditionRef.current?.next()
        wheelAccumRef.current = 0
        wheelNavTimeoutRef.current = setTimeout(() => { wheelNavPendingRef.current = false }, 400)
      } else if (wheelAccumRef.current <= -60) {
        wheelNavPendingRef.current = true
        pageDirRef.current = 'prev'
        renditionRef.current?.prev()
        wheelAccumRef.current = 0
        wheelNavTimeoutRef.current = setTimeout(() => { wheelNavPendingRef.current = false }, 400)
      }
    }

    doc.addEventListener('wheel', onWheel, { passive: false, capture: true })
    wheelCleanupRef.current = () => {
      doc.removeEventListener('wheel', onWheel, { capture: true } as any)
      wheelDocRef.current = null
    }
  }, [])

  const setupWheel = useCallback((retries = 5) => {
    const doc = renditionRef.current?.getContents()?.[0]?.document
    if (doc) { attachWheel(doc); return }
    const viewer = viewerRef.current
    if (!viewer || retries <= 0) return
    const observer = new MutationObserver(() => {
      const iframe = viewer.querySelector('iframe')
      if (iframe?.contentDocument) {
        observer.disconnect()
        attachWheel(iframe.contentDocument)
      }
    })
    observer.observe(viewer, { childList: true, subtree: true })
    setTimeout(() => observer.disconnect(), retries * 200)
  }, [attachWheel])

  const store = useBookStore()
  const updateBookProgressStore = store.updateBookProgress
  const addBookmarkStore = store.addBookmark
  const removeBookmarkStore = store.removeBookmark
  const addAnnotationStore = store.addAnnotation
  const removeAnnotationStore = store.removeAnnotation
  const updateReadingStats = store.updateReadingStats
  const currentBook = store.books.find((b) => b.id === initialBook.id) || initialBook

  const { isIdle } = useIdle({ timeout: 3000 })
  const {
    settings, setTheme, setFontSize, setLineHeight, setFontFamily,
    setPageAnimation, setLayoutMode, setMarginSize, setTextAlign,
    setLetterSpacing, setWritingMode,
    getThemeColors, marginValues, fonts,
  } = useReaderSettings()
  const tts = useTts()

  const [toc, setToc] = useState<TocItem[]>([])
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('TOC')
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [progress, setProgress] = useState(0)
  const [isLocationsReady, setIsLocationsReady] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<SearchResult[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [bookmarks, setBookmarks] = useState<{ id: string; label: string; text: string; location: string; time: number }[]>([])
  const [currentLocation, setCurrentLocation] = useState('')
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [selection, setSelection] = useState<{ cfi: string; text: string } | null>(null)
  const [progressBarVisible, setProgressBarVisible] = useState(false)

  const isDark = settings.theme === 'dark'
  const isBookmarked = bookmarks.some((b) => b.location === currentLocation)
  const themeColors = getThemeColors()

  useEffect(() => {
    let isMounted = true

    const initBook = async () => {
      try {
        const fileBuffer = await window.electronAPI.readFile(currentBook.filePath)
        if (!fileBuffer || !isMounted) return

        const arrayBuffer = fileBuffer.buffer.slice(
          fileBuffer.byteOffset, fileBuffer.byteOffset + fileBuffer.byteLength
        )

        const epubBook = ePub(arrayBuffer as ArrayBuffer)
        bookRef.current = epubBook

        epubBook.on('loaderror', (err: any) => { console.error('EPUB section load error:', err) })

        await epubBook.ready

        if (currentBook.bookmarks) {
          setBookmarks(currentBook.bookmarks.map((b) => ({
            id: b.cfi, label: b.label, text: b.text, location: b.cfi, time: b.time,
          })))
        }

        epubBook.locations.generate(1600).then(() => {
          if (isMounted) setIsLocationsReady(true)
        }).catch((err: any) => console.error('Error generating locations:', err))

        if (viewerRef.current) {
          const spread = settings.layoutMode === 'dual' ? 'auto' : 'none'
          const flow = settings.layoutMode === 'scroll' ? 'scrolled' : 'paginated'

          const rendition = epubBook.renderTo(viewerRef.current, {
            width: '100%',
            height: '100%',
            spread: spread as any,
            flow,
            allowScriptedContent: true,
          })
          renditionRef.current = rendition

          rendition.themes.register('light', { body: { background: '#ffffff', color: '#333333' } })
          rendition.themes.register('sepia', { body: { background: '#fdf6e3', color: '#433422' } })
          rendition.themes.register('dark', { body: { background: '#1e1e1e', color: '#cccccc' } })
          rendition.themes.select(settings.theme)
          rendition.themes.fontSize(settings.fontSize + '%')
          rendition.themes.override('line-height', settings.lineHeight.toString())
          rendition.themes.override('font-family', settings.fontFamily)
          rendition.themes.override('text-align', settings.textAlign)
          if (settings.letterSpacing > 0) {
            rendition.themes.override('letter-spacing', settings.letterSpacing + 'px')
          }
          if (settings.writingMode !== 'horizontal-tb') {
            rendition.themes.override('writing-mode', settings.writingMode)
          }

          if (currentBook.lastReadCfi) {
            await rendition.display(currentBook.lastReadCfi)
          } else {
            await rendition.display()
          }

          setupWheel()

          rendition.on('relocated', (location: any) => {
            if (!isMounted) return
            setCurrentLocation(location.start.cfi)
            updateBookProgressStore(currentBook.id, location.start.cfi)

            if (epubBook.locations.length() > 0) {
              const pct = epubBook.locations.percentageFromCfi(location.start.cfi)
              setProgress(pct * 100)
            }

            if (wheelNavTimeoutRef.current) {
              clearTimeout(wheelNavTimeoutRef.current)
              wheelNavTimeoutRef.current = null
            }
            wheelNavPendingRef.current = false

            const doc = renditionRef.current?.getContents()?.[0]?.document
            if (doc) attachWheel(doc)
          })

          rendition.on('selected', (cfi: string, contents: any) => {
            const range = rendition.getRange(cfi)
            const text = range?.toString().trim().slice(0, 200)
            if (text) setSelection({ cfi, text })
          })

          rendition.on('markClicked', (cfi: string) => {
            const book = store.books.find((b) => b.id === initialBook.id) || currentBook
            const annotation = book.annotations?.find((a) => a.cfi === cfi)
            if (annotation && renditionRef.current?.annotations) {
              removeAnnotationStore(book.id, annotation.id)
              try {
                renditionRef.current.annotations.remove(cfi, annotation.type)
              } catch (err) { console.error('Annotation remove error:', err) }
            }
          })

          epubBook.loaded.navigation.then((nav) => {
            if (isMounted) {
              const transformToc = (items: NavItem[]): TocItem[] =>
                items.map((item) => ({
                  id: item.id,
                  label: item.label,
                  href: item.href,
                  subitems: item.subitems ? transformToc(item.subitems) : undefined,
                }))
              setToc(transformToc(nav.toc as NavItem[]))
            }
          })

          // Reading timer
          timerRef.current = setInterval(() => {
            if (isMounted) updateReadingStats(currentBook.id, 1 / 60)
          }, 60000)
        }
      } catch (e) { console.error('Reader init error:', e) }
    }

    initBook()

    return () => {
      isMounted = false
      if (progressDebounceRef.current) clearTimeout(progressDebounceRef.current)
      if (timerRef.current) clearInterval(timerRef.current)
      if (renditionRef.current) renditionRef.current.destroy()
      if (bookRef.current) bookRef.current.destroy()
      wheelCleanupRef.current?.()
      if (wheelNavTimeoutRef.current) clearTimeout(wheelNavTimeoutRef.current)
    }
  }, [currentBook.filePath])

  // Sync settings changes
  useEffect(() => {
    if (renditionRef.current) {
      renditionRef.current.themes.select(settings.theme)
      renditionRef.current.themes.fontSize(settings.fontSize + '%')
      renditionRef.current.themes.override('line-height', settings.lineHeight.toString())
      renditionRef.current.themes.override('font-family', settings.fontFamily)
      renditionRef.current.themes.override('text-align', settings.textAlign)
      if (settings.letterSpacing > 0) {
        renditionRef.current.themes.override('letter-spacing', settings.letterSpacing + 'px')
      } else {
        renditionRef.current.themes.override('letter-spacing', 'normal')
      }
      if (settings.writingMode !== 'horizontal-tb') {
        renditionRef.current.themes.override('writing-mode', settings.writingMode)
      } else {
        renditionRef.current.themes.override('writing-mode', 'horizontal-tb')
      }
    }
  }, [settings])

  useEffect(() => {
    const handleFullscreenChange = () => setIsFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange)
  }, [])

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch((err) => console.error(err))
    } else {
      document.exitFullscreen()
    }
  }, [])

  const handleTocClick = useCallback((item: TocItem) => {
    if (item.href) renditionRef.current?.display(item.href)
  }, [])

  const handleBookmarkClick = useCallback((bookmark: { id: string; location: string }) => {
    renditionRef.current?.display(bookmark.location)
  }, [])

  const handleRemoveBookmark = useCallback((id: string) => {
    const bookmark = bookmarks.find((b) => b.id === id)
    if (bookmark) {
      setBookmarks((prev) => prev.filter((b) => b.id !== id))
      removeBookmarkStore(currentBook.id, bookmark.location)
    }
  }, [bookmarks, currentBook.id, removeBookmarkStore])

  const handleToggleBookmark = useCallback(async () => {
    if (!currentLocation) return
    const existingBookmark = bookmarks.find((b) => b.location === currentLocation)
    if (existingBookmark) {
      setBookmarks((prev) => prev.filter((b) => b.id !== existingBookmark.id))
      removeBookmarkStore(currentBook.id, currentLocation)
    } else {
      let text = '书签 ' + new Date().toLocaleTimeString()
      try {
        if (bookRef.current) {
          const currentRange = await bookRef.current.getRange(currentLocation)
          if (currentRange) text = currentRange.toString().trim().slice(0, 40) + '...'
        }
      } catch (e) { console.error('Failed to extract text for bookmark', e) }
      const newBookmark = {
        id: `${Date.now()}`,
        label: `进度: ${progress.toFixed(1)}%`,
        text, location: currentLocation, time: Date.now(),
      }
      setBookmarks((prev) => [...prev, newBookmark])
      addBookmarkStore(currentBook.id, { cfi: currentLocation, label: newBookmark.label, text, time: newBookmark.time })
    }
  }, [currentLocation, bookmarks, currentBook.id, progress, addBookmarkStore, removeBookmarkStore])

  const handleAddAnnotation = useCallback((type: Annotation['type'], color?: string) => {
    if (!selection || !renditionRef.current) return
    const annot: Annotation = {
      id: `${Date.now()}`,
      cfi: selection.cfi,
      text: selection.text,
      type,
      color: color || 'yellow',
      time: Date.now(),
    }
    addAnnotationStore(currentBook.id, annot)

    try {
      if (!renditionRef.current.annotations) return
      if (type === 'underline') {
        // Underline uses SVG stroke, not fill — otherwise it renders as a filled box
        const underlineColors: Record<string, string> = {
          yellow: '#ffe600',
          green: '#00e664',
          blue: '#0096ff',
          pink: '#ff6496',
        }
        const strokeColor = underlineColors[color || 'yellow'] || '#0096ff'
        renditionRef.current.annotations.underline(selection.cfi, {}, undefined, '', {
          fill: 'none',
          stroke: strokeColor,
          'stroke-opacity': '0.8',
          'stroke-width': '2px',
          'mix-blend-mode': 'multiply',
        })
      } else {
        const styles: any = { background: ANNOTATION_COLORS[color || 'yellow'] }
        renditionRef.current.annotations.highlight(selection.cfi, styles)
      }
    } catch (e) { console.error('Annotation add error:', e) }

    setSelection(null)
  }, [selection, currentBook.id, addAnnotationStore])

  const handleSearch = useCallback(async () => {
    const q = searchQuery.trim()
    if (!q || !bookRef.current) return
    setIsSearching(true)
    setSearchResults([])
    try {
      const book = bookRef.current
      const spineItems = (book.spine as any).spineItems || []
      const searchTasks = spineItems.map((item: any) =>
        item.load(book.load.bind(book)).then(() => item.find(q)).finally(() => item.unload())
      )
      const resultsArray = await Promise.all(searchTasks)
      const flatResults = resultsArray.flat().filter(Boolean)
      setSearchResults(flatResults.map((res: any, idx: number) => ({
        id: `search-${idx}`,
        label: res.cfi || '',
        excerpt: res.excerpt || '',
        location: res.cfi,
      })))
    } catch (e) { console.error('Search failed:', e) }
    finally { setIsSearching(false) }
  }, [searchQuery])

  const handleSearchResultClick = useCallback((result: SearchResult) => {
    if (result.location) renditionRef.current?.display(result.location)
  }, [])

  const handleProgressChange = useCallback((val: number) => {
    setProgress(val)
    if (progressDebounceRef.current) clearTimeout(progressDebounceRef.current)
    progressDebounceRef.current = setTimeout(() => {
      const cfi = bookRef.current?.locations.cfiFromPercentage(val / 100)
      if (cfi) renditionRef.current?.display(cfi)
    }, 150)
  }, [])

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) return

    switch (e.key) {
      case 'ArrowLeft': case 'PageUp':
        pageDirRef.current = 'prev'
        renditionRef.current?.prev(); break
      case 'ArrowRight': case 'PageDown': case ' ':
        e.preventDefault()
        pageDirRef.current = 'next'
        renditionRef.current?.next(); break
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
  }, [onBack, toggleFullscreen, isShortcutsOpen, isSettingsOpen, isSidebarOpen])

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  const toggleTts = useCallback(() => {
    if (tts.isSpeaking) {
      tts.stop()
      setIsSpeaking(false)
    } else {
      const contents = renditionRef.current?.getContents()
      const body = contents?.[0]?.content
      if (body) {
        tts.speak(body.textContent || '')
        setIsSpeaking(true)
      }
    }
  }, [tts])

  useEffect(() => {
    if (!tts.isSpeaking && isSpeaking) setIsSpeaking(false)
  }, [tts.isSpeaking, isSpeaking])

  const containerBg =
    settings.theme === 'light' ? 'bg-white' : settings.theme === 'sepia' ? 'bg-[#FDF6E3]' : 'bg-[#18181A]'

  return (
    <div
      className={`flex flex-col h-screen overflow-hidden transition-colors duration-300 relative ${containerBg} ${
        isDark ? ' text-white' : ' text-black'
      }`}
    >
      <ReaderHeader
        title={currentBook.title}
        isIdle={isIdle}
        isSidebarOpen={isSidebarOpen}
        isSettingsOpen={isSettingsOpen}
        isFullscreen={isFullscreen}
        isDark={isDark}
        isBookmarked={isBookmarked}
        isSpeaking={isSpeaking || tts.isSpeaking}
        onBack={onBack}
        onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
        onToggleSettings={() => setIsSettingsOpen(!isSettingsOpen)}
        onToggleFullscreen={toggleFullscreen}
        onToggleSearch={() => { setSidebarTab('SEARCH'); setIsSidebarOpen(true) }}
        onToggleBookmark={handleToggleBookmark}
        onToggleTts={toggleTts}
        onToggleShortcuts={() => setIsShortcutsOpen((v) => !v)}
        isSearchOpen={sidebarTab === 'SEARCH' && isSidebarOpen}
      />

      <ReaderSettingsPanel
        isOpen={isSettingsOpen}
        isDark={isDark}
        settings={settings}
        fonts={fonts}
        onThemeChange={setTheme}
        onFontSizeChange={setFontSize}
        onLineHeightChange={setLineHeight}
        onFontFamilyChange={setFontFamily}
        onPageAnimationChange={setPageAnimation}
        onLayoutModeChange={setLayoutMode}
        onMarginSizeChange={setMarginSize}
        onTextAlignChange={setTextAlign}
        onLetterSpacingChange={setLetterSpacing}
        onWritingModeChange={setWritingMode}
        onClose={() => setIsSettingsOpen(false)}
      />

      <KeyboardShortcuts isOpen={isShortcutsOpen} isDark={isDark} onClose={() => setIsShortcutsOpen(false)} />

      {/* Selection annotation toolbar */}
      {selection && (
        <div className={`absolute top-14 left-1/2 -translate-x-1/2 z-30 flex gap-1 px-3 py-1.5 rounded-lg shadow-lg border ${
          isDark ? 'bg-gray-700 border-gray-600' : 'bg-white border-gray-200'
        }`}>
          {Object.entries(ANNOTATION_COLORS).map(([name, color]) => (
            <button key={name} onClick={() => handleAddAnnotation('highlight', name)}
              className="w-6 h-6 rounded-full border-2 border-gray-300" style={{ backgroundColor: color }}
              title={`高亮 - ${name}`} />
          ))}
          <span className="border-l mx-1" />
          <button onClick={() => handleAddAnnotation('underline')}
            className="px-2 py-0.5 text-xs border rounded hover:bg-gray-100 dark:hover:bg-gray-600"
            title="下划线">U</button>
          <button onClick={() => setSelection(null)}
            className="px-2 py-0.5 text-xs border rounded hover:bg-gray-100 dark:hover:bg-gray-600"
            title="取消">X</button>
        </div>
      )}

      <div className="flex-1 flex overflow-hidden relative pt-14 pb-12">
        <ReaderSidebar
          isOpen={isSidebarOpen}
          activeTab={sidebarTab}
          isDark={isDark}
          toc={toc}
          bookmarks={bookmarks}
          searchQuery={searchQuery}
          searchResults={searchResults}
          isSearching={isSearching}
          onTabChange={setSidebarTab}
          onTocClick={handleTocClick}
          onBookmarkClick={handleBookmarkClick}
          onRemoveBookmark={handleRemoveBookmark}
          onSearchChange={setSearchQuery}
          onSearch={handleSearch}
          onSearchResultClick={handleSearchResultClick}
          onClose={() => setIsSidebarOpen(false)}
        />

        <div className="flex-1 relative flex items-center justify-center">
          <div className={`absolute ${marginValues[settings.marginSize]}`} ref={viewerRef}></div>
        </div>
      </div>

      {/* Invisible trigger zone at bottom to show the progress bar */}
      <div
        className="absolute bottom-0 left-0 right-0 h-2 z-30"
        onMouseEnter={() => setProgressBarVisible(true)}
      />
      <div onMouseLeave={() => setProgressBarVisible(false)}>
        <ReaderProgress
          progress={progress}
          visible={progressBarVisible}
          isDark={isDark}
          isLocationsReady={isLocationsReady}
          onProgressChange={handleProgressChange}
        />
      </div>
    </div>
  )
}
