import { forwardRef, useImperativeHandle, useCallback, useRef, useEffect, useState } from 'react'
import type { RendererProps, RendererRef } from './types'
import type { SearchResult, PageBoundary } from '../types'
import { getPageBoundaries } from '../utils/txtParser'

const TxtRenderer = forwardRef<RendererRef, RendererProps>(function TxtRenderer(props, ref) {
  const [content, setContent] = useState('')
  const [boundaries, setBoundaries] = useState<PageBoundary[]>([])
  const [currentPage, setCurrentPage] = useState(0)
  const [loading, setLoading] = useState(true)
  const [animDir, setAnimDir] = useState<'next' | 'prev' | null>(null)
  const wheelAccumRef = useRef(0)
  const wheelPendingRef = useRef(false)
  const wheelTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const boundariesRef = useRef(boundaries)
  boundariesRef.current = boundaries
  const currentPageRef = useRef(currentPage)
  currentPageRef.current = currentPage

  const getPage = useCallback((pageIdx: number): string => {
    const b = boundariesRef.current
    if (pageIdx < 0 || pageIdx >= b.length) return ''
    const { start, end } = b[pageIdx]
    return content.slice(start, end).trim()
  }, [content])

  const safeGoTo = useCallback((page: number) => {
    const currentBoundaries = boundariesRef.current
    if (currentBoundaries.length === 0 || page < 0 || page >= currentBoundaries.length) return
    const dir: 'next' | 'prev' = page > currentPageRef.current ? 'next' : 'prev'
    setAnimDir(dir)
    const timeout = props.settings.pageAnimation === 'peel' ? 500 : 300
    setTimeout(() => setAnimDir(null), timeout)
    setCurrentPage(page)
    props.onProgressChange(((page + 1) / currentBoundaries.length) * 100)
    props.onLocationChange(`page-${page}`)
  }, [props])

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true)
        const fileBuffer = await window.electronAPI.readFile(props.book.filePath)
        if (!fileBuffer) return
        const arrayBuffer = fileBuffer.buffer.slice(fileBuffer.byteOffset, fileBuffer.byteOffset + fileBuffer.byteLength) as ArrayBuffer
        const uint8Array = new Uint8Array(arrayBuffer)
        const fakeFile = new File([uint8Array], props.book.title + '.txt', { type: 'text/plain' })
        const { parseTxtFile } = await import('../utils/txtParser')
        const txtBook = await parseTxtFile(fakeFile, props.book.filePath)
        const charsPerPage = Math.round(2000 * (100 / props.settings.fontSize))
        const b = getPageBoundaries(txtBook.content, charsPerPage)
        setContent(txtBook.content)
        setBoundaries(b)
        if (props.onPageCountReady) props.onPageCountReady(b.length)
        const saved = props.book.txtProgress?.currentPage
        if (saved && saved > 0) setCurrentPage(Math.min(saved, b.length - 1))
        setLoading(false)
      } catch (e) {
        console.error('TXT load error:', e)
        setLoading(false)
      }
    }
    load()
  }, [props.book.filePath])

  // Wheel handler
  useEffect(() => {
    const el = document.getElementById('txt-viewer')
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) return
      e.preventDefault()
      if (wheelPendingRef.current) return
      wheelAccumRef.current += e.deltaY
      if (Math.abs(wheelAccumRef.current) >= 60) {
        wheelPendingRef.current = true
        if (wheelAccumRef.current >= 60) safeGoTo(currentPageRef.current + 1)
        else safeGoTo(currentPageRef.current - 1)
        wheelAccumRef.current = 0
        wheelTimeoutRef.current = setTimeout(() => { wheelPendingRef.current = false }, 300)
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      el.removeEventListener('wheel', onWheel)
      if (wheelTimeoutRef.current) clearTimeout(wheelTimeoutRef.current)
    }
  }, [safeGoTo])

  const search = useCallback(async (query: string, useRegex?: boolean): Promise<SearchResult[]> => {
    if (!query.trim()) return []
    const currentBoundaries = boundariesRef.current
    const results: SearchResult[] = []
    let regex: RegExp | null = null
    if (useRegex) {
      try { regex = new RegExp(query, 'gi') } catch { return [] }
    }
    const q = query.toLowerCase()
    // Search through the content in page-sized chunks
    for (let i = 0; i < currentBoundaries.length && results.length < 20; i++) {
      const { start, end } = currentBoundaries[i]
      const pageText = content.slice(start, end)
      const match = regex ? regex.test(pageText) : pageText.toLowerCase().includes(q)
      if (match) {
        const idx = regex ? Math.max(0, pageText.search(regex)) : pageText.toLowerCase().indexOf(q)
        const excerptStart = Math.max(0, idx - 30)
        const excerpt = (excerptStart > 0 ? '...' : '') + pageText.slice(excerptStart, excerptStart + 60) + (excerptStart + 60 < pageText.length ? '...' : '')
        results.push({ id: `s-${i}`, label: `第 ${i + 1} 页`, excerpt, location: `page-${i}` })
      }
    }
    return results
  }, [content])

  useImperativeHandle(ref, () => ({
    search,
    getCurrentLocation: () => `page-${currentPageRef.current}`,
    getProgress: () => boundariesRef.current.length > 0 ? ((currentPageRef.current + 1) / boundariesRef.current.length) * 100 : 0,
    navigateTo: (loc) => {
      const page = parseInt(loc.replace('page-', '')) || 0
      safeGoTo(page)
    },
    scrollTo: () => {},
    goToPage: (dir) => safeGoTo(currentPageRef.current + (dir === 'next' ? 1 : -1)),
    getPageInfo: () => ({ current: currentPageRef.current + 1, total: boundariesRef.current.length }),
    getContentText: () => getPage(currentPageRef.current),
  }), [search, safeGoTo, getPage])

  const PREFIX: Record<string, string> = { slide: '', cover: 'cover-', fade: 'fade-', curl: 'curl-', push: 'push-', zoom: 'zoom-' }
  const prefix = PREFIX[props.settings.pageAnimation] ?? ''
  const animClass = animDir && props.settings.pageAnimation !== 'none'
    ? `page-animate-${prefix}${animDir}`
    : ''

  const currentPageText = loading ? '加载中...' : getPage(currentPage)
  const totalPages = boundaries.length

  return (
    <div
      id="txt-viewer"
      className="flex-1 overflow-y-auto px-8 py-6 cursor-pointer select-none"
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect()
        if (e.clientX - rect.left < rect.width / 3) safeGoTo(currentPage - 1)
        else if (e.clientX - rect.left > (rect.width * 2) / 3) safeGoTo(currentPage + 1)
      }}
    >
      {loading && totalPages === 0 && (
        <div className="flex items-center justify-center h-full opacity-50">
          <div className="text-center">
            <div className="w-8 h-8 border-2 border-current border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-sm">正在加载...</p>
          </div>
        </div>
      )}
      <div
        className={`max-w-2xl mx-auto whitespace-pre-wrap leading-relaxed ${animClass}`}
        style={{
          fontSize: `${props.settings.fontSize}%`,
          lineHeight: props.settings.lineHeight,
          fontFamily: props.settings.fontFamily,
          textAlign: props.settings.textAlign,
          letterSpacing: props.settings.letterSpacing > 0 ? `${props.settings.letterSpacing}px` : undefined,
        }}
      >
        {currentPageText}
      </div>
    </div>
  )
})

export default TxtRenderer
