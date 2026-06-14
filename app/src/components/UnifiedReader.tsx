import { useState, useCallback, useRef, useEffect, useMemo, lazy, Suspense } from 'react'
import { useShallow } from 'zustand/react/shallow'
import type { Book, TocItem, SearchResult, Annotation } from '../types'
import { BookFormat } from '../types'
import { useReaderSettings, useTts, useBookmark } from '../hooks'
import { useBookStore } from '../store/bookStore'
import { ReaderHeader } from './ReaderHeader'
import { ReaderSidebar } from './ReaderSidebar'
import type { SidebarTab } from './ReaderSidebar'
import { ReaderSettingsPanel } from './ReaderSettingsPanel'
import { ReaderProgress } from './ReaderProgress'
import { KeyboardShortcuts } from './KeyboardShortcuts'
import { SelectionPopover } from './SelectionPopover'
import type { SelectionData } from './SelectionPopover'
import { AiChatPanel } from './AiChatPanel'
import { TtsPanel } from './TtsPanel'
import type { RendererRef } from '../renderers/types'

const EpubRenderer = lazy(() => import('../renderers/EpubRenderer'))
const TxtRenderer = lazy(() => import('../renderers/TxtRenderer'))
const MdRenderer = lazy(() => import('../renderers/MdRenderer'))
const DocxRenderer = lazy(() => import('../renderers/DocxRenderer'))
const PdfRenderer = lazy(() => import('../renderers/PdfRenderer'))
const Fb2Renderer = lazy(() => import('../renderers/Fb2Renderer'))
const CbzRenderer = lazy(() => import('../renderers/CbzRenderer'))
const Azw3Renderer = lazy(() => import('../renderers/Azw3Renderer'))

interface UnifiedReaderProps {
  book: Book
  onBack: () => void
}

function isBookInSeparateWindow(): boolean {
  return !!new URLSearchParams(window.location.search).get('bookId')
}

const RENDERER_MAP: Record<string, React.ComponentType<any>> = {
  [BookFormat.EPUB]: EpubRenderer,
  [BookFormat.TXT]: TxtRenderer,
  [BookFormat.MD]: MdRenderer,
  [BookFormat.DOCX]: DocxRenderer,
  [BookFormat.PDF]: PdfRenderer,
  [BookFormat.FB2]: Fb2Renderer,
  [BookFormat.CBZ]: CbzRenderer,
  [BookFormat.CBR]: CbzRenderer,
  [BookFormat.AZW3]: Azw3Renderer,
}

export function UnifiedReader({ book, onBack }: UnifiedReaderProps) {
  const rendererRef = useRef<RendererRef>(null)
  const {
    settings, setTheme, setFontSize, setLineHeight, setFontFamily,
    setPageAnimation, setLayoutMode, setMarginSize, setTextAlign,
    setLetterSpacing, setWritingMode, getThemeColors, marginValues, fonts,
  } = useReaderSettings()
  const tts = useTts()
  const storeBookmarks = useBookStore(useShallow((s) => s.books.find((b) => b.id === book.id)?.bookmarks || []))
  const initialBookmarks = storeBookmarks.map((b) => ({
    id: b.cfi,
    label: b.label,
    text: b.text,
    location: b.cfi,
    time: b.time,
  }))
  const { bookmarks, isBookmarked, toggleBookmark, removeBookmark, setLocation } = useBookmark({
    bookId: book.id,
    initialBookmarks,
  })
  const [headerVisible, setHeaderVisible] = useState(false)
  const [progressBarVisible, setProgressBarVisible] = useState(false)
  const addAnnotationStore = useBookStore((s) => s.addAnnotation)
  const removeAnnotationStore = useBookStore((s) => s.removeAnnotation)

  const [isSidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('TOC')
  const [isSettingsOpen, setSettingsOpen] = useState(false)
  const [isFullscreen, setFullscreen] = useState(false)
  const [isShortcutsOpen, setShortcutsOpen] = useState(false)
  const [isTtsOpen, setTtsOpen] = useState(false)
  const [isAiChatOpen, setAiChatOpen] = useState(false)
  const [aiPendingText, setAiPendingText] = useState('')
  const [aiSessionKey, setAiSessionKey] = useState(0)
  const [aiAutoTranslate, setAiAutoTranslate] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<SearchResult[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [useRegex, setUseRegex] = useState(false)
  const [searchHistory, setSearchHistory] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('reader-search-history') || '[]') }
    catch { return [] }
  })
  const [toc, setToc] = useState<TocItem[]>([])
  const [pageCount, setPageCount] = useState(0)
  const [progress, setProgress] = useState(0)
  const [selection, setSelection] = useState<SelectionData | null>(null)

  // Read annotations reactively from the store (book prop is a stale snapshot)
  const annotations = useBookStore(useShallow((s) => s.books.find((b) => b.id === book.id)?.annotations || []))
  const themeColors = getThemeColors()
  const isDark = settings.theme === 'dark' || settings.theme === 'night-blue' || settings.theme === 'night-green'
  const marginClass = marginValues[settings.marginSize]

  const chapters = useMemo(() => {
    const flat = (items: TocItem[]): TocItem[] =>
      items.flatMap((t) => [t, ...flat(t.subitems || [])])
    const all = flat(toc)
    if (all.length === 0) return []
    return all.map((t, i) => ({ label: t.label, progress: ((i + 1) / all.length) * 100 }))
  }, [toc])

  const estimatedMinutes = useMemo(() => {
    const remaining = 100 - progress
    if (remaining <= 0) return 0
    if (pageCount > 0) {
      const pagesLeft = Math.round((remaining / 100) * pageCount)
      return Math.max(1, Math.round(pagesLeft * 0.8))
    }
    const contentLen = rendererRef.current?.getContentText()?.length || 0
    if (contentLen > 0) {
      const charsLeft = Math.round((remaining / 100) * contentLen)
      return Math.max(1, Math.round(charsLeft / 600))
    }
    return 0
  }, [progress, pageCount])

  const getSelectionRect = useCallback(() => {
    // For EPUB, the selection is inside an iframe — get it from there
    if (book.format === BookFormat.EPUB) {
      const iframe = document.querySelector('iframe')
      const iframeWin = iframe?.contentWindow
      if (iframeWin) {
        const sel = iframeWin.getSelection()
        if (sel && sel.rangeCount > 0) {
          const range = sel.getRangeAt(0)
          if (!range.collapsed) {
            const rect = range.getBoundingClientRect()
            return { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
          }
        }
      }
      return { left: 0, top: 0, width: 0, height: 0 }
    }
    const sel = window.getSelection()
    if (!sel || sel.rangeCount === 0) return { left: 0, top: 0, width: 0, height: 0 }
    const range = sel.getRangeAt(0)
    if (range.collapsed) return { left: 0, top: 0, width: 0, height: 0 }
    const rect = range.getBoundingClientRect()
    return { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
  }, [book.format])

  const handleSelection = useCallback((sel: { text: string; cfi: string } | null) => {
    if (!sel || !sel.text.trim()) { setSelection(null); setAiPendingText(''); return }
    setAiPendingText(sel.text)
    const rect = getSelectionRect()
    if (rect.width === 0 && rect.height === 0) { setSelection(null); return }
    setSelection({ text: sel.text, cfi: sel.cfi, rect })
  }, [getSelectionRect])

  const handleClearSelection = useCallback(() => {
    setSelection(null)
    window.getSelection()?.removeAllRanges()
  }, [])

  const handleAddAnnotation = useCallback((type: Annotation['type'], color?: string) => {
    if (!selection) return
    const annotation: Annotation = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      cfi: selection.cfi,
      text: selection.text.slice(0, 200),
      type,
      color,
      time: Date.now(),
    }
    addAnnotationStore(book.id, annotation)
    setSelection(null)
    window.getSelection()?.removeAllRanges()
  }, [selection, book.id, addAnnotationStore])

  const handleAddNote = useCallback(() => {
    if (!selection) return
    const note = prompt('输入笔记内容:', '')
    if (note === null) return
    const annotation: Annotation = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      cfi: selection.cfi,
      text: selection.text.slice(0, 200),
      type: 'note',
      note: note || undefined,
      time: Date.now(),
    }
    addAnnotationStore(book.id, annotation)
    setSelection(null)
    window.getSelection()?.removeAllRanges()
  }, [selection, book.id, addAnnotationStore])

  const handleCopySelection = useCallback(() => {
    if (!selection) return
    navigator.clipboard.writeText(selection.text).catch(() => {})
    handleClearSelection()
  }, [selection, handleClearSelection])

  const handleSearchSelection = useCallback(() => {
    if (!selection) return
    setSearchQuery(selection.text.slice(0, 50))
    setSidebarTab('SEARCH')
    setSidebarOpen(true)
    handleClearSelection()
  }, [selection, handleClearSelection])

  const handleSpeakSelection = useCallback(() => {
    if (!selection) return
    tts.speak(selection.text)
    setTtsOpen(true)
    handleClearSelection()
  }, [selection, tts, handleClearSelection])

  const handleAiSelection = useCallback(() => {
    if (!aiPendingText) return
    setAiSessionKey(k => k + 1)
    setAiAutoTranslate(false)
    setAiChatOpen(true)
  }, [aiPendingText])

  const handleTranslateSelection = useCallback(() => {
    if (!aiPendingText) return
    setAiSessionKey(k => k + 1)
    setAiAutoTranslate(true)
    setAiChatOpen(true)
  }, [aiPendingText])

  const handleRemoveAnnotation = useCallback((id: string) => {
    removeAnnotationStore(book.id, id)
  }, [book.id, removeAnnotationStore])

  const existingAnnotation = useMemo(() => {
    if (!selection) return null
    return annotations.find((a) => a.cfi === selection.cfi) || null
  }, [selection, annotations])

  const onProgressChange = useCallback((pct: number) => setProgress(pct), [])
  const onLocationChange = useCallback((loc: string) => setLocation(loc), [setLocation])
  const onTocReady = useCallback((t: TocItem[]) => setToc(t), [])

  const handleSearch = useCallback(async () => {
    if (!searchQuery.trim() || !rendererRef.current) return
    setIsSearching(true)
    try {
      let query = searchQuery
      if (useRegex) {
        try { new RegExp(query) } catch { setIsSearching(false); return }
      }
      // 新搜索清除旧的原文高亮
      searchHlIdsRef.current.forEach(id => { try { removeAnnotationStore(book.id, id) } catch {} })
      searchHlIdsRef.current.clear()
      const results = await rendererRef.current.search(query, useRegex)
      setSearchResults(results)
      setSearchHistory((prev) => {
        const next = [query, ...prev.filter((h) => h !== query)].slice(0, 20)
        try { localStorage.setItem('reader-search-history', JSON.stringify(next)) } catch {}
        return next
      })
    } finally { setIsSearching(false) }
  }, [searchQuery, useRegex])

  // 选中文本搜索时自动触发搜索
  useEffect(() => {
    if (searchQuery && isSidebarOpen && sidebarTab === 'SEARCH' && !isSearching) {
      handleSearch()
    }
  }, [searchQuery, sidebarTab, isSidebarOpen])

  const handleClearHistory = useCallback(() => {
    setSearchHistory([])
    try { localStorage.removeItem('reader-search-history') } catch {}
  }, [])

  const handleHistoryClick = useCallback((q: string) => {
    setSearchQuery(q)
    setSearchResults([])
  }, [])

  const handleToggleBookmark = useCallback(() => {
    const loc = rendererRef.current?.getCurrentLocation() || ''
    const text = rendererRef.current?.getContentText()?.slice(0, 100) || ''
    toggleBookmark(`位置 ${loc}`, text)
  }, [toggleBookmark])

  const handleBookmarkClick = useCallback((bm: { id: string; location: string }) => {
    rendererRef.current?.navigateTo(bm.location)
  }, [])

  const handleTocClick = useCallback((item: TocItem) => {
    if (item.href) rendererRef.current?.navigateTo(item.href)
  }, [])

  // 跟踪搜索高亮 id 以便退出搜索时统一清除
  const searchHlIdsRef = useRef<Set<string>>(new Set())

  const handleSearchResultClick = useCallback((result: SearchResult) => {
    if (!result.location) return
    rendererRef.current?.navigateTo(result.location)
    // 为 EPUB 在原文添加搜索高亮（直到退出搜索才清除）
    if (book.format === BookFormat.EPUB) {
      const tempId = `search-hl-${Date.now()}`
      const annotation: Annotation = {
        id: tempId, type: 'highlight', color: '#fef08a',
        cfi: result.location, text: result.excerpt, time: Date.now(),
      }
      // 先移除同一位置的旧高亮避免重复
      searchHlIdsRef.current.forEach(id => {
        try { removeAnnotationStore(book.id, id) } catch {}
      })
      searchHlIdsRef.current.clear()
      addAnnotationStore(book.id, annotation)
      searchHlIdsRef.current.add(tempId)
    }
  }, [book.id, book.format])

  // 退出搜索时清除所有搜索高亮
  useEffect(() => {
    if (!isSidebarOpen || sidebarTab !== 'SEARCH') {
      searchHlIdsRef.current.forEach(id => {
        try { removeAnnotationStore(book.id, id) } catch {}
      })
      searchHlIdsRef.current.clear()
    }
  }, [isSidebarOpen, sidebarTab, book.id])

  const handleAnnotationClick = useCallback((cfi: string) => {
    rendererRef.current?.navigateTo(cfi)
  }, [])

  const handleExportAnnotations = useCallback(() => {
    if (annotations.length === 0) return
    const lines: string[] = [
      `# ${book.title} - 标注导出`,
      `> 导出时间: ${new Date().toLocaleString()}`,
      '',
    ]
    annotations
      .sort((a, b) => a.time - b.time)
      .forEach((a) => {
        const typeLabel = a.type === 'highlight' ? '高亮' : a.type === 'underline' ? '下划线' : '笔记'
        lines.push(`## ${typeLabel}`)
        lines.push(`> ${a.text}`)
        if (a.note) lines.push(`\n备注: ${a.note}`)
        lines.push('')
      })
    window.electronAPI.exportFile(lines.join('\n'), `${book.title}-标注.md`)
  }, [annotations, book.title])

  const handleToggleSidebar = useCallback(() => {
    setSidebarOpen((v) => !v)
    setSettingsOpen(false)
  }, [])

  const handleToggleSettings = useCallback(() => {
    setSettingsOpen((v) => !v)
    setSidebarOpen(false)
  }, [])

  const handleToggleSearch = useCallback(() => {
    if (sidebarTab === 'SEARCH' && isSidebarOpen) {
      setSidebarOpen(false)
    } else {
      setSidebarTab('SEARCH')
      setSidebarOpen(true)
    }
    setSettingsOpen(false)
  }, [sidebarTab, isSidebarOpen])

  const handleToggleFullscreen = useCallback(() => {
    setFullscreen((v) => {
      if (!v) document.documentElement.requestFullscreen?.()
      else document.fullscreenElement && document.exitFullscreen?.()
      return !v
    })
  }, [])

  const isScrollFormat = [BookFormat.MD, BookFormat.DOCX, BookFormat.FB2, BookFormat.AZW3].includes(book.format as any)
  const handleProgressDrag = useCallback((pct: number) => {
    // Update progress immediately so the slider responds to user drag
    setProgress(pct)
    if (isScrollFormat) {
      rendererRef.current?.navigateTo(`scroll-${Math.round(pct)}`)
    } else if (book.format === BookFormat.EPUB) {
      // EPUB uses CFI-based navigation; pass percentage so the renderer
      // can convert to CFI via book.locations.cfiFromPercentage()
      rendererRef.current?.navigateTo(`percent-${pct}`)
    } else if (pageCount > 0) {
      const page = Math.max(0, Math.floor((pct / 100) * pageCount))
      rendererRef.current?.navigateTo(`page-${page}`)
    }
  }, [isScrollFormat, pageCount, book.format])

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) return
      if (e.key === 'Escape') {
        if (selection) { handleClearSelection(); return }
        if (isShortcutsOpen) { setShortcutsOpen(false); return }
        if (isSettingsOpen) { setSettingsOpen(false); return }
        if (isSidebarOpen) { setSidebarOpen(false); return }
        if (document.fullscreenElement) { document.exitFullscreen?.(); return }
        if (isBookInSeparateWindow()) { window.close(); return }
        onBack()
        return
      }
      if (e.key === 'F11') { e.preventDefault(); handleToggleFullscreen(); return }
      if (e.key === 'F12') { e.preventDefault(); window.electronAPI.toggleDevTools(); return }
      // ArrowLeft / PageUp: scroll up (scroll mode) or prev page (paginated)
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        if (settings.layoutMode === 'scroll' && book.format === BookFormat.EPUB) {
          rendererRef.current?.scrollTo('up')
        } else {
          rendererRef.current?.goToPage('prev')
        }
        return
      }
      // ArrowRight / PageDown / Space: scroll down or next page
      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault()
        if (settings.layoutMode === 'scroll' && book.format === BookFormat.EPUB) {
          rendererRef.current?.scrollTo('down')
        } else {
          rendererRef.current?.goToPage('next')
        }
        return
      }
      // ArrowUp / ArrowDown: navigate chapters (all modes)
      if (e.key === 'ArrowUp') { rendererRef.current?.goToPage('prev'); return }
      if (e.key === 'ArrowDown') { e.preventDefault(); rendererRef.current?.goToPage('next'); return }
      if (e.key === 'f' || e.key === 'F') {
        if (book.format === BookFormat.CBZ || book.format === BookFormat.CBR) {
          rendererRef.current?.navigateTo('toggle-fit')
        }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onBack, isShortcutsOpen, isSettingsOpen, isSidebarOpen, selection, handleClearSelection, handleToggleFullscreen, book.format, settings.layoutMode])

  // Sync fullscreen state with browser
  useEffect(() => {
    const onFs = () => { if (!document.fullscreenElement) setFullscreen(false) }
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])

  // Notify epub.js when sidebar or settings panel changes.
  // epub.js's stage only listens for window.resize, which does NOT fire
  // when flex/display changes alter the container width (sidebar: lg:hidden
  // removes the sidebar from layout instantly). Dispatching a resize event
  // triggers epub.js's built-in resize → updateLayout → re-render chain.
  useEffect(() => {
    if (book.format !== BookFormat.EPUB) return
    const t = setTimeout(() => window.dispatchEvent(new Event('resize')), 100)
    return () => clearTimeout(t)
  }, [isSidebarOpen, isSettingsOpen, book.format])


  // Listen for mouseup to detect selections in non-EPUB renderers
  // EPUB has its own selection handling via epub.js rendition.on('selected')
  useEffect(() => {
    if (book.format === BookFormat.EPUB) return
    const onMouseUp = () => {
      setTimeout(() => {
        const sel = window.getSelection()
        if (!sel || sel.isCollapsed || !sel.toString().trim()) return
        const range = sel.getRangeAt(0)
        const rect = range.getBoundingClientRect()
        if (rect.width === 0 && rect.height === 0) return
        const text = sel.toString().trim().slice(0, 200)
        const cfi = `sel-${Date.now()}`
        setSelection({ text, cfi, rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height } })
        setAiPendingText(text)
      }, 100)
    }
    document.addEventListener('mouseup', onMouseUp)
    return () => document.removeEventListener('mouseup', onMouseUp)
  }, [book.format])

  const rendererProps = {
    book,
    settings,
    themeColors,
    isDark,
    onProgressChange,
    onLocationChange,
    onSelection: handleSelection,
    bookmarks,
    annotations,
    onAnnotationAdd: (a: Annotation) => addAnnotationStore(book.id, a),
    onAnnotationRemove: (id: string) => removeAnnotationStore(book.id, id),
    onTocReady,
    onPageCountReady: setPageCount,
    searchQuery,
    onSearchResults: (r: SearchResult[]) => setSearchResults(r),
    marginClass,
  }

  const RendererComponent = RENDERER_MAP[book.format]
  if (!RendererComponent) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <p className="opacity-50">不支持的格式: {book.format}</p>
      </div>
    )
  }

  return (
    <div
      className="flex flex-col h-screen overflow-hidden relative select-none"
      style={{ backgroundColor: themeColors.bg, color: themeColors.text }}
    >
      {/* Invisible trigger zone — 8px at top to show the header */}
      <div
        className="absolute top-0 left-0 right-0 h-2 z-30"
        onMouseEnter={() => setHeaderVisible(true)}
      />
      <div onMouseLeave={() => setHeaderVisible(false)}>
        <ReaderHeader
          title={book.title}
          visible={headerVisible}
          isSidebarOpen={isSidebarOpen}
        isSettingsOpen={isSettingsOpen}
        isFullscreen={isFullscreen}
        isDark={isDark}
        isBookmarked={isBookmarked}
        isSpeaking={tts.isSpeaking}
        onBack={() => {
          if (isSidebarOpen) setSidebarOpen(false)
          else if (isSettingsOpen) setSettingsOpen(false)
          else if (isBookInSeparateWindow()) window.close()
          else onBack()
        }}
        onToggleSidebar={handleToggleSidebar}
        onToggleSettings={handleToggleSettings}
        onToggleFullscreen={handleToggleFullscreen}
        onToggleSearch={handleToggleSearch}
        onToggleBookmark={handleToggleBookmark}
        onToggleTts={() => {
          if (tts.isSpeaking) { tts.stop(); setTtsOpen(false); return }
          setTtsOpen((v) => !v)
        }}
        onToggleAi={() => {
          // 无选中文本时取当前章节全文作为 selectedText
          if (!aiPendingText) {
            const full = rendererRef.current?.getContentText()?.slice(0, 8000) ?? ''
            setAiPendingText(full)
          }
          setAiSessionKey(k => k + 1)
          setAiChatOpen(true)
        }}
        onToggleShortcuts={() => setShortcutsOpen((v) => !v)}
        isSearchOpen={sidebarTab === 'SEARCH' && isSidebarOpen}
      />
      </div>

      <div className="flex flex-1 overflow-hidden">
        <ReaderSidebar
          isOpen={isSidebarOpen}
          activeTab={sidebarTab}
          isDark={isDark}
          toc={toc}
          bookmarks={bookmarks.map((b) => ({ ...b, location: b.location }))}
          searchQuery={searchQuery}
          searchResults={searchResults}
          isSearching={isSearching}
          annotations={annotations}
          useRegex={useRegex}
          searchHistory={searchHistory}
          onTabChange={setSidebarTab}
          onTocClick={handleTocClick}
          onBookmarkClick={handleBookmarkClick}
          onRemoveBookmark={removeBookmark}
          onSearchChange={setSearchQuery}
          onSearch={handleSearch}
          onSearchResultClick={handleSearchResultClick}
          onToggleRegex={() => setUseRegex((v) => !v)}
          onClearHistory={handleClearHistory}
          onHistoryClick={handleHistoryClick}
          onAnnotationClick={handleAnnotationClick}
          onRemoveAnnotation={handleRemoveAnnotation}
          onExportAnnotations={handleExportAnnotations}
          onClose={() => setSidebarOpen(false)}
        />

        <div className="flex-1 flex flex-col overflow-hidden relative">
          <Suspense fallback={
            <div className="flex-1 flex items-center justify-center opacity-50">
              <div className="text-center">
                <div className="w-8 h-8 border-2 border-current border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                <p className="text-sm">加载阅读器...</p>
              </div>
            </div>
          }>
            <RendererComponent ref={rendererRef} {...rendererProps} />
          </Suspense>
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
          onProgressChange={handleProgressDrag}
          chapters={chapters}
          estimatedMinutes={estimatedMinutes}
        />
      </div>

      <ReaderSettingsPanel
        isOpen={isSettingsOpen}
        isDark={isDark}
        settings={settings}
        fonts={fonts}
        onThemeChange={setTheme}
        onFontSizeChange={setFontSize}
        onLineHeightChange={setLineHeight}
        onFontFamilyChange={setFontFamily}
        onPageAnimationChange={book.format === BookFormat.EPUB ? setPageAnimation : undefined}
        onLayoutModeChange={book.format === BookFormat.EPUB ? setLayoutMode : undefined}
        onWritingModeChange={book.format === BookFormat.EPUB ? setWritingMode : undefined}
        onMarginSizeChange={setMarginSize}
        onTextAlignChange={setTextAlign}
        onLetterSpacingChange={setLetterSpacing}
        onClose={() => setSettingsOpen(false)}
      />

      <KeyboardShortcuts
        isOpen={isShortcutsOpen}
        isDark={isDark}
        onClose={() => setShortcutsOpen(false)}
      />

      <AiChatPanel
        key={aiSessionKey}
        isOpen={isAiChatOpen}
        selectedText={aiPendingText}
        chapterText={rendererRef.current?.getContentText()?.slice(0, 8000) ?? ''}
        autoTranslate={aiAutoTranslate}
        isDark={isDark}
        onClose={() => { setAiChatOpen(false); setAiAutoTranslate(false) }}
      />

      <SelectionPopover
        selection={selection}
        isDark={isDark}
        onClear={handleClearSelection}
        onHighlight={(color) => handleAddAnnotation('highlight', color)}
        onUnderline={(color) => handleAddAnnotation('underline', color)}
        onNote={handleAddNote}
        onCopy={handleCopySelection}
        onSearch={handleSearchSelection}
        onSpeak={handleSpeakSelection}
        onTranslate={handleTranslateSelection}
        onAi={handleAiSelection}
        existingAnnotation={existingAnnotation}
        onRemoveAnnotation={() => {
          if (existingAnnotation) handleRemoveAnnotation(existingAnnotation.id)
          handleClearSelection()
        }}
      />

      <TtsPanel
        isOpen={isTtsOpen}
        isDark={isDark}
        isSpeaking={tts.isSpeaking}
        isPaused={tts.isPaused}
        rate={tts.rate}
        pitch={tts.pitch}
        voiceName={tts.voice?.name || ''}
        voices={tts.voices}
        sleepMinutes={tts.sleepMinutes}
        currentSentence={tts.currentSentence}
        onPlay={() => {
          const text = rendererRef.current?.getContentText() || ''
          if (text) tts.speak(text.slice(0, 10000))
        }}
        onPause={tts.pause}
        onResume={tts.resume}
        onStop={tts.stop}
        onRateChange={tts.setSpeechRate}
        onPitchChange={tts.setSpeechPitch}
        onVoiceChange={tts.setVoice}
        onSleepTimer={tts.setSleepTimer}
        onClose={() => { tts.stop(); setTtsOpen(false) }}
      />
    </div>
  )
}
