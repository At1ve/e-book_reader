import { forwardRef, useImperativeHandle, useCallback, useRef, useEffect, useState } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import pdfjsWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import type { RendererProps, RendererRef } from './types'
import type { SearchResult } from '../types'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl

const PdfRenderer = forwardRef<RendererRef, RendererProps>(function PdfRenderer(props, ref) {
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null)
  const [pageCount, setPageCount] = useState(0)
  const [currentPage, setCurrentPage] = useState(1)
  const [scale, setScale] = useState(1.0)
  const [actualScale, setActualScale] = useState(1.0)
  const [containerWidth, setContainerWidth] = useState(600) // default fallback width
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null)
  const loadedRef = useRef(false)

  // Track container width via ResizeObserver
  useEffect(() => {
    const c = containerRef.current
    if (!c) return
    // Set initial width immediately
    setContainerWidth(c.clientWidth || 600)
    const observer = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width
      if (w && w > 0) setContainerWidth(w)
    })
    observer.observe(c)
    return () => observer.disconnect()
  }, [])

  // Load PDF
  useEffect(() => {
    if (loadedRef.current) return
    loadedRef.current = true
    const load = async () => {
      try {
        const fileBuffer = await window.electronAPI.readFile(props.book.filePath)
        if (!fileBuffer) return
        const arrayBuffer = fileBuffer.buffer.slice(
          fileBuffer.byteOffset, fileBuffer.byteOffset + fileBuffer.byteLength
        ) as ArrayBuffer
        const doc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
        setPdfDoc(doc)
        setPageCount(doc.numPages)
        if (props.onPageCountReady) props.onPageCountReady(doc.numPages)
        const savedPage = props.book.txtProgress?.currentPage
        if (savedPage && savedPage > 0 && savedPage <= doc.numPages) setCurrentPage(savedPage)
      } catch (e) { console.error('PDF load error:', e) }
    }
    load()
    return () => { renderTaskRef.current?.cancel() }
  }, [props.book.filePath, props.onPageCountReady])

  const renderPage = useCallback(async (pageNum: number, currentPdfDoc: pdfjsLib.PDFDocumentProxy | null, currentScale: number, width: number) => {
    if (!currentPdfDoc || !canvasRef.current || width <= 0) return
    renderTaskRef.current?.cancel()
    try {
      const page = await currentPdfDoc.getPage(pageNum)
      const canvas = canvasRef.current
      const viewport = page.getViewport({ scale: 1 })
      const fitScale = (width - 32) / viewport.width
      const finalScale = Math.max(0.5, Math.min(3, currentScale * fitScale))
      setActualScale(finalScale)
      const renderViewport = page.getViewport({ scale: finalScale })

      const dpr = window.devicePixelRatio || 1
      canvas.width = renderViewport.width * dpr
      canvas.height = renderViewport.height * dpr
      canvas.style.width = renderViewport.width + 'px'
      canvas.style.height = renderViewport.height + 'px'

      const ctx = canvas.getContext('2d')!
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const task = page.render({ canvasContext: ctx, viewport: renderViewport })
      renderTaskRef.current = task
      await task.promise
    } catch (e) {
      if ((e as any)?.name !== 'RenderingCancelledException') console.error('PDF render error:', e)
    }
  }, [])

  // Render page when pdfDoc, currentPage, scale, or containerWidth changes
  useEffect(() => {
    if (!pdfDoc || containerWidth <= 0) return
    renderPage(currentPage, pdfDoc, scale, containerWidth)
  }, [pdfDoc, currentPage, scale, containerWidth, renderPage])

  const safeGoTo = useCallback((page: number) => {
    if (page < 1 || page > pageCount) return
    setCurrentPage(page)
    props.onProgressChange((page / pageCount) * 100)
    props.onLocationChange(`page-${page}`)
  }, [pageCount, props])

  // Ctrl+Wheel zoom
  const handleWheel = useCallback((e: WheelEvent) => {
    if (e.ctrlKey) {
      e.preventDefault()
      setScale((s) => parseFloat(Math.max(0.3, Math.min(4, s + (e.deltaY > 0 ? -0.1 : 0.1))).toFixed(2)))
    }
  }, [])

  useEffect(() => {
    const c = containerRef.current
    if (!c) return
    c.addEventListener('wheel', handleWheel, { passive: false })
    return () => c.removeEventListener('wheel', handleWheel)
  }, [handleWheel])

  const search = useCallback(async (query: string, useRegex?: boolean): Promise<SearchResult[]> => {
    if (!query.trim() || !pdfDoc) return []
    const results: SearchResult[] = []
    let regex: RegExp | null = null
    if (useRegex) {
      try { regex = new RegExp(query, 'i') } catch { return [] }
    }
    const limit = Math.min(pageCount, 50)
    try {
      for (let i = 1; i <= limit; i++) {
        const page = await pdfDoc.getPage(i)
        const textContent = await page.getTextContent()
        const text = textContent.items.map((item: any) => item.str).join(' ')
        const match = regex ? regex.test(text) : text.toLowerCase().includes(query.toLowerCase())
        if (match) {
          results.push({ id: `p-${i}`, label: `第 ${i} 页`, excerpt: text.slice(0, 100), location: `page-${i}` })
          if (results.length >= 20) break
        }
      }
    } catch (e) { console.error('PDF search error:', e) }
    return results
  }, [pdfDoc, pageCount])

  useImperativeHandle(ref, () => ({
    search,
    getCurrentLocation: () => `page-${currentPage}`,
    getProgress: () => pageCount > 0 ? (currentPage / pageCount) * 100 : 0,
    navigateTo: (loc) => { const p = parseInt(loc.replace('page-', '')) || 1; safeGoTo(p) },
    scrollTo: () => {},
    goToPage: (dir) => safeGoTo(currentPage + (dir === 'next' ? 1 : -1)),
    getPageInfo: () => ({ current: currentPage, total: pageCount }),
    getContentText: () => '',
  }), [search, safeGoTo, currentPage, pageCount])

  return (
    <div ref={containerRef} className="flex-1 overflow-auto flex flex-col items-center py-4">
      {/* Controls */}
      <div className="mb-3 flex items-center gap-3 text-sm opacity-70 flex-shrink-0">
        <button onClick={() => safeGoTo(currentPage - 1)} className="px-3 py-1 border rounded hover:opacity-100">上一页</button>
        <span>{currentPage} / {pageCount}</span>
        <button onClick={() => safeGoTo(currentPage + 1)} className="px-3 py-1 border rounded hover:opacity-100">下一页</button>
        <span>缩放: {(actualScale * 100).toFixed(0)}%</span>
        <button onClick={() => setScale((s) => parseFloat(Math.max(0.3, s - 0.1).toFixed(2)))} className="px-2 border rounded">-</button>
        <button onClick={() => setScale((s) => parseFloat(Math.min(4, s + 0.1).toFixed(2)))} className="px-2 border rounded">+</button>
      </div>
      {/* Canvas wrapper */}
      <div className="flex-1 flex items-start justify-center min-h-0">
        <canvas ref={canvasRef} className="shadow-lg" style={{ minWidth: '100px', minHeight: '100px' }} />
      </div>
    </div>
  )
})

export default PdfRenderer
