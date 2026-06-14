import { useState, useEffect, useCallback, useRef } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import pdfjsWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import type { Book } from '../types'
import { useBookStore } from '../store/bookStore'
import { useIdle, useReaderSettings } from '../hooks'
import {
  ReaderHeader,
  ReaderSidebar,
  ReaderSettingsPanel,
  ReaderProgress,
  type SidebarTab,
  type SearchResult,
} from '../components/ReaderComponents'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl

interface PdfReaderProps {
  book: Book
  onBack: () => void
}

export function PdfReader({ book, onBack }: PdfReaderProps) {
  const { updateTXTProgress, addBookmark: addBookmarkStore, removeBookmark: removeBookmarkStore } = useBookStore()

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null)
  const [pageCount, setPageCount] = useState(0)
  const [currentPage, setCurrentPage] = useState(1)
  const [scale, setScale] = useState(1.5)
  const [actualScale, setActualScale] = useState(1.5)
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('BOOKMARK')
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<SearchResult[]>([])
  const [bookmarks, setBookmarks] = useState<{ id: string; label: string; text: string; location: string; time: number }[]>([])
  const [progressBarVisible, setProgressBarVisible] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null)

  const { isIdle } = useIdle({ timeout: 3000 })
  const { settings, setTheme, setFontSize, setLineHeight, setFontFamily, getThemeColors, fonts } = useReaderSettings()
  const themeColors = getThemeColors()
  const isDark = settings.theme === 'dark'

  const currentLocation = `page-${currentPage}`
  const isBookmarked = bookmarks.some((b) => b.location === currentLocation)

  useEffect(() => {
    const loadPdf = async () => {
      try {
        const fileBuffer = await window.electronAPI.readFile(book.filePath)
        if (!fileBuffer) { alert('无法读取文件'); return }

        const arrayBuffer = fileBuffer.buffer.slice(
          fileBuffer.byteOffset,
          fileBuffer.byteOffset + fileBuffer.byteLength
        ) as ArrayBuffer

        const doc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
        setPdfDoc(doc)
        setPageCount(doc.numPages)

        if (book.bookmarks) {
          setBookmarks(book.bookmarks.map((b) => ({
            id: b.cfi, label: b.label, text: b.text, location: b.cfi, time: b.time,
          })))
        }

        const savedPage = book.txtProgress?.currentPage
        if (savedPage && savedPage > 0 && savedPage <= doc.numPages) {
          setCurrentPage(savedPage)
        }
      } catch (e) { console.error('PDF加载失败:', e) }
    }

    loadPdf()

    return () => { renderTaskRef.current?.cancel() }
  }, [book.filePath])

  const renderPage = useCallback(async (pageNum: number) => {
    if (!pdfDoc || !canvasRef.current) return
    renderTaskRef.current?.cancel()

    try {
      const page = await pdfDoc.getPage(pageNum)
      const canvas = canvasRef.current
      const container = containerRef.current
      if (!container) return

      const containerWidth = container.clientWidth
      const viewport = page.getViewport({ scale: 1 })
      const fitScale = (containerWidth - 32) / viewport.width
      const finalScale = Math.max(0.5, Math.min(3, scale * fitScale))
      setActualScale(finalScale)
      const renderViewport = page.getViewport({ scale: finalScale })

      canvas.width = renderViewport.width
      canvas.height = renderViewport.height
      canvas.style.width = renderViewport.width + 'px'
      canvas.style.height = renderViewport.height + 'px'

      const ctx = canvas.getContext('2d')!
      const renderTask = page.render({ canvasContext: ctx, viewport: renderViewport })
      renderTaskRef.current = renderTask
      await renderTask.promise
    } catch (e) {
      if ((e as any)?.name !== 'RenderingCancelledException') console.error('PDF render error:', e)
    }
  }, [pdfDoc, scale])

  useEffect(() => {
    renderPage(currentPage)
  }, [currentPage, renderPage])

  const goToPage = useCallback((page: number) => {
    if (page < 1 || page > pageCount) return
    setCurrentPage(page)
    updateTXTProgress(book.id, { currentPage: page, characterOffset: 0 })
  }, [pageCount, book.id, updateTXTProgress])

  const handleWheel = useCallback((e: WheelEvent) => {
    if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) return
    if (e.ctrlKey) {
      e.preventDefault()
      setScale((s) => Math.max(0.5, Math.min(3, s + (e.deltaY > 0 ? -0.1 : 0.1))))
      return
    }
  }, [])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    container.addEventListener('wheel', handleWheel, { passive: false })
    return () => container.removeEventListener('wheel', handleWheel)
  }, [handleWheel])

  const handleToggleBookmark = useCallback(() => {
    const existing = bookmarks.find((b) => b.location === currentLocation)
    if (existing) {
      setBookmarks((prev) => prev.filter((b) => b.id !== existing.id))
      removeBookmarkStore(book.id, currentLocation)
    } else {
      const newBm = {
        id: `${Date.now()}`,
        label: `第 ${currentPage} 页`,
        text: `PDF 页码 ${currentPage}`,
        location: currentLocation,
        time: Date.now(),
      }
      setBookmarks((prev) => [...prev, newBm])
      addBookmarkStore(book.id, { cfi: currentLocation, label: newBm.label, text: newBm.text, time: newBm.time })
    }
  }, [currentPage, bookmarks, book.id, currentLocation, addBookmarkStore, removeBookmarkStore])

  const handleBookmarkClick = useCallback((bookmark: { id: string; location: string }) => {
    const page = parseInt(bookmark.location.replace('page-', '')) || 1
    goToPage(page)
  }, [goToPage])

  const handleRemoveBookmark = useCallback((id: string) => {
    const bm = bookmarks.find((b) => b.id === id)
    if (bm) {
      setBookmarks((prev) => prev.filter((b) => b.id !== id))
      removeBookmarkStore(book.id, bm.location)
    }
  }, [book.id, bookmarks, removeBookmarkStore])

  const handleSearch = useCallback(async () => {
    if (!searchQuery.trim() || !pdfDoc) { setSearchResults([]); return }
    const results: SearchResult[] = []
    try {
      for (let i = 1; i <= Math.min(pageCount, 50); i++) {
        const page = await pdfDoc.getPage(i)
        const textContent = await page.getTextContent()
        const text = textContent.items.map((item: any) => item.str).join(' ')
        if (text.toLowerCase().includes(searchQuery.toLowerCase())) {
          results.push({
            id: `p-${i}`,
            label: `第 ${i} 页`,
            excerpt: text.slice(0, 100),
            location: `page-${i}`,
          })
        }
        if (results.length >= 20) break
      }
    } catch (e) { console.error('PDF search error:', e) }
    setSearchResults(results)
  }, [searchQuery, pdfDoc, pageCount])

  useEffect(() => { handleSearch() }, [searchQuery, handleSearch])

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) return
    switch (e.key) {
      case 'ArrowRight': case 'PageDown': case ' ': e.preventDefault(); goToPage(currentPage + 1); break
      case 'ArrowLeft': case 'PageUp': goToPage(currentPage - 1); break
      case 'Escape':
        if (document.fullscreenElement) document.exitFullscreen()
        else if (isSettingsOpen) setIsSettingsOpen(false)
        else if (isSidebarOpen) setIsSidebarOpen(false)
        else onBack()
        break
      case '+': case '=': setScale((s) => Math.min(3, s + 0.1)); break
      case '-': setScale((s) => Math.max(0.5, s - 0.1)); break
    }
  }, [onBack, goToPage, currentPage, isSettingsOpen, isSidebarOpen])

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  const progress = pageCount > 0 ? (currentPage / pageCount) * 100 : 0

  return (
    <div className="fixed inset-0 flex flex-col" style={{ backgroundColor: themeColors.bg, color: themeColors.text }}>
      <ReaderHeader
        title={book.title} isIdle={isIdle}
        isSidebarOpen={isSidebarOpen} isSettingsOpen={isSettingsOpen}
        isDark={isDark} isBookmarked={isBookmarked}
        onBack={onBack}
        onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
        onToggleSettings={() => setIsSettingsOpen(!isSettingsOpen)}
        onToggleSearch={() => { setSidebarTab('SEARCH'); setIsSidebarOpen(true) }}
        onToggleBookmark={handleToggleBookmark}
        isSearchOpen={sidebarTab === 'SEARCH' && isSidebarOpen}
      />
      <ReaderSettingsPanel
        isOpen={isSettingsOpen} isDark={isDark} settings={settings} fonts={fonts}
        onThemeChange={setTheme} onFontSizeChange={setFontSize}
        onLineHeightChange={setLineHeight} onFontFamilyChange={setFontFamily}
        onClose={() => setIsSettingsOpen(false)}
      />
      <div className="flex-1 flex overflow-hidden pt-14 pb-12">
        <ReaderSidebar
          isOpen={isSidebarOpen} activeTab={sidebarTab} isDark={isDark}
          toc={Array.from({ length: pageCount }, (_, i) => ({ id: `p-${i + 1}`, label: `第 ${i + 1} 页`, href: `page-${i + 1}` }))}
          bookmarks={bookmarks} searchQuery={searchQuery}
          searchResults={searchResults} isSearching={false}
          onTabChange={setSidebarTab} onTocClick={(item) => {
            const p = parseInt(item.href?.replace('page-', '') || '1')
            goToPage(p)
          }}
          onBookmarkClick={handleBookmarkClick} onRemoveBookmark={handleRemoveBookmark}
          onSearchChange={setSearchQuery} onSearch={handleSearch}
          onSearchResultClick={(r) => {
            const p = parseInt(r.location?.replace('page-', '') || '1')
            goToPage(p)
          }}
          onClose={() => setIsSidebarOpen(false)}
        />
        <div ref={containerRef} className="flex-1 overflow-auto flex flex-col items-center py-4">
          <div className="mb-4 flex items-center gap-3 text-sm opacity-70">
            <button onClick={() => goToPage(currentPage - 1)} className="px-3 py-1 border rounded hover:opacity-100">上一页</button>
            <span>{currentPage} / {pageCount}</span>
            <button onClick={() => goToPage(currentPage + 1)} className="px-3 py-1 border rounded hover:opacity-100">下一页</button>
            <span>缩放: {(actualScale * 100).toFixed(0)}%</span>
          </div>
          <div className="flex-1 flex items-start justify-center">
            <canvas ref={canvasRef} className="shadow-lg" />
          </div>
        </div>
      </div>
      {/* Invisible trigger zone at bottom to show the progress bar */}
      <div
        className="absolute bottom-0 left-0 right-0 h-2 z-30"
        onMouseEnter={() => setProgressBarVisible(true)}
      />
      <div onMouseLeave={() => setProgressBarVisible(false)}>
        <ReaderProgress progress={progress} visible={progressBarVisible} isDark={isDark} isLocationsReady={true}
          onProgressChange={(v) => goToPage(Math.round((v / 100) * pageCount) || 1)} />
      </div>
    </div>
  )
}
