import { useState, useEffect, useCallback, useRef } from 'react'
import type { Book } from '../types'
import { useBookStore } from '../store/bookStore'
import { useIdle, useReaderSettings } from '../hooks'
import { parseCbzFile } from '../utils/cbzParser'
import {
  ReaderHeader,
  ReaderSidebar,
  ReaderSettingsPanel,
  ReaderProgress,
  type SidebarTab,
} from '../components/ReaderComponents'

interface CbzReaderProps {
  book: Book
  onBack: () => void
}

export function CbzReader({ book, onBack }: CbzReaderProps) {
  const { updateTXTProgress, addBookmark: addBookmarkStore, removeBookmark: removeBookmarkStore } = useBookStore()

  const [images, setImages] = useState<{ name: string; url: string }[]>([])
  const [currentPage, setCurrentPage] = useState(0)
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('TOC')
  const [fitMode, setFitMode] = useState<'width' | 'height' | 'full'>('width')
  const [bookmarks, setBookmarks] = useState<{ id: string; label: string; text: string; location: string; time: number }[]>([])
  const [progressBarVisible, setProgressBarVisible] = useState(false)
  const blobUrlsRef = useRef<string[]>([])
  const containerRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)

  const { isIdle } = useIdle({ timeout: 3000 })
  const { settings, setTheme, setFontSize, setLineHeight, setFontFamily, getThemeColors, fonts } = useReaderSettings()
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
          fileBuffer.byteOffset,
          fileBuffer.byteOffset + fileBuffer.byteLength
        ) as ArrayBuffer

        const cbz = await parseCbzFile(arrayBuffer)
        const urls = cbz.images.map((img) => ({
          name: img.name,
          url: URL.createObjectURL(img.blob),
        }))
        blobUrlsRef.current = urls.map((u) => u.url)
        setImages(urls)

        if (book.bookmarks) {
          setBookmarks(book.bookmarks.map((b) => ({
            id: b.cfi, label: b.label, text: b.text, location: b.cfi, time: b.time,
          })))
        }

        const savedPage = book.txtProgress?.currentPage
        if (savedPage && savedPage > 0 && savedPage < urls.length) {
          setCurrentPage(savedPage)
        }
      } catch (e) { console.error('CBZ加载失败:', e) }
    }

    loadBook()

    return () => {
      blobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))
      blobUrlsRef.current = []
    }
  }, [book.filePath])

  const goToPage = useCallback((page: number) => {
    if (page < 0 || page >= images.length || images.length === 0) return
    setCurrentPage(page)
    updateTXTProgress(book.id, { currentPage: page, characterOffset: 0 })
  }, [images.length, book.id, updateTXTProgress])

  const handleToggleBookmark = useCallback(() => {
    const existing = bookmarks.find((b) => b.location === currentLocation)
    if (existing) {
      setBookmarks((prev) => prev.filter((b) => b.id !== existing.id))
      removeBookmarkStore(book.id, currentLocation)
    } else {
      const newBm = {
        id: `${Date.now()}`,
        label: `第 ${currentPage + 1} 页`,
        text: `CBZ 第 ${currentPage + 1} 页`,
        location: currentLocation,
        time: Date.now(),
      }
      setBookmarks((prev) => [...prev, newBm])
      addBookmarkStore(book.id, { cfi: currentLocation, label: newBm.label, text: newBm.text, time: newBm.time })
    }
  }, [currentPage, bookmarks, book.id, currentLocation, addBookmarkStore, removeBookmarkStore])

  const handleBookmarkClick = useCallback((bookmark: { id: string; location: string }) => {
    const page = parseInt(bookmark.location.replace('page-', '')) || 0
    goToPage(page)
  }, [goToPage])

  const handleRemoveBookmark = useCallback((id: string) => {
    const bm = bookmarks.find((b) => b.id === id)
    if (bm) {
      setBookmarks((prev) => prev.filter((b) => b.id !== id))
      removeBookmarkStore(book.id, bm.location)
    }
  }, [book.id, bookmarks, removeBookmarkStore])

  const wheelAccumRef = useRef(0)
  const wheelNavPendingRef = useRef(false)
  const wheelNavTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const onWheel = (e: WheelEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) return
      e.preventDefault()
      if (wheelNavPendingRef.current) return

      wheelAccumRef.current += e.deltaY
      if (wheelAccumRef.current >= 60) {
        wheelNavPendingRef.current = true
        goToPage(Math.min(images.length - 1, currentPage + 1))
        wheelAccumRef.current = 0
        wheelNavTimeoutRef.current = setTimeout(() => { wheelNavPendingRef.current = false }, 300)
      } else if (wheelAccumRef.current <= -60) {
        wheelNavPendingRef.current = true
        goToPage(Math.max(0, currentPage - 1))
        wheelAccumRef.current = 0
        wheelNavTimeoutRef.current = setTimeout(() => { wheelNavPendingRef.current = false }, 300)
      }
    }

    container.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      container.removeEventListener('wheel', onWheel)
      if (wheelNavTimeoutRef.current) clearTimeout(wheelNavTimeoutRef.current)
    }
  }, [currentPage, images.length, goToPage])

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) return
    switch (e.key) {
      case 'ArrowRight': case 'PageDown': case ' ': e.preventDefault(); goToPage(currentPage + 1); break
      case 'ArrowLeft': case 'PageUp': goToPage(currentPage - 1); break
      case 'Escape': onBack(); break
      case 'f': case 'F': setFitMode((m) => m === 'width' ? 'height' : m === 'height' ? 'full' : 'width'); break
    }
  }, [onBack, goToPage, currentPage])

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  const progress = images.length > 0 ? ((currentPage + 1) / images.length) * 100 : 0

  const fitClass = fitMode === 'width' ? 'w-full h-auto' : fitMode === 'height' ? 'h-full w-auto' : 'w-full h-full object-contain'

  return (
    <div className="fixed inset-0 flex flex-col" style={{ backgroundColor: themeColors.bg, color: themeColors.text }}>
      <ReaderHeader
        title={book.title} isIdle={isIdle}
        isSidebarOpen={isSidebarOpen} isSettingsOpen={isSettingsOpen}
        isDark={isDark} isBookmarked={isBookmarked}
        onBack={onBack}
        onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
        onToggleSettings={() => setIsSettingsOpen(!isSettingsOpen)}
        onToggleSearch={() => { setSidebarTab('BOOKMARK'); setIsSidebarOpen(true) }}
        onToggleBookmark={handleToggleBookmark}
        isSearchOpen={false}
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
          toc={images.map((img, i) => ({ id: `p-${i}`, label: img.name || `第 ${i + 1} 页`, href: `page-${i}` }))}
          bookmarks={bookmarks} searchQuery="" searchResults={[]} isSearching={false}
          onTabChange={setSidebarTab} onTocClick={(item) => {
            const p = parseInt(item.href?.replace('page-', '') || '0')
            goToPage(p)
          }}
          onBookmarkClick={handleBookmarkClick} onRemoveBookmark={handleRemoveBookmark}
          onSearchChange={() => {}} onSearch={() => {}} onSearchResultClick={() => {}}
          onClose={() => setIsSidebarOpen(false)}
        />
        <div ref={containerRef} className="flex-1 flex items-center justify-center bg-black p-4" onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect()
          if (e.clientX - rect.left < rect.width / 3) goToPage(currentPage - 1)
          else if (e.clientX - rect.left > (rect.width * 2) / 3) goToPage(currentPage + 1)
        }}>
          {images.length > 0 && images[currentPage] ? (
            <img
              ref={imgRef}
              src={images[currentPage].url}
              alt={images[currentPage].name}
              className={`select-none ${fitClass}`}
              draggable={false}
            />
          ) : (
            <span className="text-white/50">加载中...</span>
          )}
          <div className="absolute bottom-16 left-1/2 -translate-x-1/2 bg-black/60 text-white px-3 py-1 rounded text-sm">
            {currentPage + 1} / {images.length} | 按F切换缩放模式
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
          onProgressChange={(v) => goToPage(Math.round((v / 100) * (images.length - 1)))} />
      </div>
    </div>
  )
}
