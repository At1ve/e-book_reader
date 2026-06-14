import { forwardRef, useImperativeHandle, useCallback, useRef, useEffect, useState } from 'react'
import type { RendererProps, RendererRef } from './types'
import type { SearchResult, TocItem } from '../types'
import { parseCbzFile } from '../utils/cbzParser'

const CbzRenderer = forwardRef<RendererRef, RendererProps>(function CbzRenderer(props, ref) {
  const [images, setImages] = useState<{ name: string; url: string }[]>([])
  const [currentPage, setCurrentPage] = useState(0)
  const [fitMode, setFitMode] = useState<'width' | 'height' | 'full'>('width')
  const [animDir, setAnimDir] = useState<'next' | 'prev' | null>(null)
  const animTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const blobUrlsRef = useRef<string[]>([])
  const containerRef = useRef<HTMLDivElement>(null)
  const wheelAccumRef = useRef(0)
  const wheelPendingRef = useRef(false)
  const wheelTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const currentPageRef = useRef(0)
  currentPageRef.current = currentPage

  const safeGoTo = useCallback((page: number) => {
    if (images.length === 0 || page < 0 || page >= images.length) return
    const dir: 'next' | 'prev' = page > currentPageRef.current ? 'next' : 'prev'
    setAnimDir(dir)
    if (animTimeoutRef.current) clearTimeout(animTimeoutRef.current)
    const timeout = props.settings.pageAnimation === 'peel' ? 500 : 300
    animTimeoutRef.current = setTimeout(() => setAnimDir(null), timeout)
    setCurrentPage(page)
    props.onProgressChange(((page + 1) / images.length) * 100)
    props.onLocationChange(`page-${page}`)
  }, [images.length, props])

  useEffect(() => {
    const load = async () => {
      try {
        const fileBuffer = await window.electronAPI.readFile(props.book.filePath)
        if (!fileBuffer) return
        const arrayBuffer = fileBuffer.buffer.slice(fileBuffer.byteOffset, fileBuffer.byteOffset + fileBuffer.byteLength) as ArrayBuffer
        const cbz = await parseCbzFile(arrayBuffer)
        const urls = cbz.images.map((img) => ({ name: img.name, url: URL.createObjectURL(img.blob) }))
        blobUrlsRef.current = urls.map((u) => u.url)
        setImages(urls)
        if (props.onTocReady) {
          const toc: TocItem[] = urls.map((_, i) => ({ id: `p-${i}`, label: `第 ${i + 1} 页`, href: `page-${i}` }))
          props.onTocReady(toc)
        }
        if (props.onPageCountReady) props.onPageCountReady(urls.length)
        const saved = props.book.txtProgress?.currentPage
        if (saved && saved > 0 && saved < urls.length) setCurrentPage(saved)
      } catch (e) { console.error('CBZ load error:', e) }
    }
    load()
    return () => {
      blobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))
      blobUrlsRef.current = []
      if (animTimeoutRef.current) clearTimeout(animTimeoutRef.current)
    }
  }, [props.book.filePath])

  useEffect(() => {
    const c = containerRef.current
    if (!c) return
    const onWheel = (e: WheelEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) return
      e.preventDefault()
      if (wheelPendingRef.current) return
      wheelAccumRef.current += e.deltaY
      if (Math.abs(wheelAccumRef.current) >= 60) {
        wheelPendingRef.current = true
        if (wheelAccumRef.current >= 60) safeGoTo(Math.min(images.length - 1, currentPageRef.current + 1))
        else safeGoTo(Math.max(0, currentPageRef.current - 1))
        wheelAccumRef.current = 0
        wheelTimeoutRef.current = setTimeout(() => { wheelPendingRef.current = false }, 300)
      }
    }
    c.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      c.removeEventListener('wheel', onWheel)
      if (wheelTimeoutRef.current) clearTimeout(wheelTimeoutRef.current)
    }
  }, [safeGoTo, images.length])

  useImperativeHandle(ref, () => ({
    search: async () => [], // CBZ has no text to search
    getCurrentLocation: () => `page-${currentPageRef.current}`,
    getProgress: () => images.length > 0 ? ((currentPageRef.current + 1) / images.length) * 100 : 0,
    navigateTo: (loc) => { const p = parseInt(loc.replace('page-', '')) || 0; safeGoTo(p) },
    scrollTo: () => {},
    goToPage: (dir) => safeGoTo(currentPageRef.current + (dir === 'next' ? 1 : -1)),
    getPageInfo: () => ({ current: currentPageRef.current + 1, total: images.length }),
    getContentText: () => '',
  }), [safeGoTo, images.length])

  const fitClass = fitMode === 'width' ? 'w-full h-auto' : fitMode === 'height' ? 'h-full w-auto' : 'w-full h-full object-contain'
  const PREFIX: Record<string, string> = { slide: '', cover: 'cover-', fade: 'fade-', curl: 'curl-', push: 'push-', zoom: 'zoom-' }
  const prefix = PREFIX[props.settings.pageAnimation] ?? ''
  const animClass = animDir && props.settings.pageAnimation !== 'none'
    ? `page-animate-${prefix}${animDir}`
    : ''

  return (
    <div ref={containerRef} className="flex-1 flex items-center justify-center bg-black p-4"
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect()
        if (e.clientX - rect.left < rect.width / 3) safeGoTo(currentPage - 1)
        else if (e.clientX - rect.left > (rect.width * 2) / 3) safeGoTo(currentPage + 1)
      }}
    >
      {images.length > 0 && images[currentPage] ? (
        <img src={images[currentPage].url} alt={images[currentPage].name}
          className={`select-none ${fitClass} ${animClass}`} draggable={false} />
      ) : (
        <span className="text-white/50">加载中...</span>
      )}
      <div className="absolute bottom-16 left-1/2 -translate-x-1/2 bg-black/60 text-white px-3 py-1 rounded text-sm">
        {currentPage + 1} / {images.length} | 按F切换缩放模式
      </div>
    </div>
  )
})

export default CbzRenderer
