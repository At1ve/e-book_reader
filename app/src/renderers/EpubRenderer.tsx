import { forwardRef, useImperativeHandle, useCallback, useRef, useEffect, useState } from 'react'
import ePub from 'epubjs'
import type { Book as EPubBook, Rendition } from 'epubjs'
import type { RendererProps, RendererRef } from './types'
import type { SearchResult, TocItem } from '../types'

const EpubRenderer = forwardRef<RendererRef, RendererProps>(function EpubRenderer(props, ref) {
  const viewerRef = useRef<HTMLDivElement>(null)
  const bookRef = useRef<EPubBook | null>(null)
  const renditionRef = useRef<Rendition | null>(null)
  const wheelAccumRef = useRef(0)
  const wheelPendingRef = useRef(false)
  const wheelTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const wheelDocRef = useRef<Document | null>(null)
  const wheelCleanupRef = useRef<(() => void) | null>(null)
  const [isReady, setIsReady] = useState(false)
  const [animDir, setAnimDir] = useState<'next' | 'prev' | null>(null)
  const animTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const attachWheel = useCallback((doc: Document) => {
    if (doc === wheelDocRef.current) return
    wheelCleanupRef.current?.()
    wheelDocRef.current = doc
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      e.stopPropagation()
      if (wheelPendingRef.current) return
      wheelAccumRef.current += e.deltaY
      if (Math.abs(wheelAccumRef.current) >= 60) {
        wheelPendingRef.current = true
        if (wheelAccumRef.current >= 60) {
          renditionRef.current?.next()
        } else {
          renditionRef.current?.prev()
        }
        wheelAccumRef.current = 0
        wheelTimeoutRef.current = setTimeout(() => { wheelPendingRef.current = false }, 400)
      }
    }
    doc.addEventListener('wheel', onWheel, { passive: false, capture: true })
    wheelCleanupRef.current = () => {
      doc.removeEventListener('wheel', onWheel, { capture: true } as any)
      wheelDocRef.current = null
    }
  }, [])

  useEffect(() => {
    let isMounted = true
    const init = async () => {
      try {
        const fileBuffer = await window.electronAPI.readFile(props.book.filePath)
        if (!fileBuffer || !isMounted) return
        const arrayBuffer = fileBuffer.buffer.slice(fileBuffer.byteOffset, fileBuffer.byteOffset + fileBuffer.byteLength) as ArrayBuffer
        const epubBook = ePub(arrayBuffer)
        bookRef.current = epubBook
        await epubBook.ready

        // Defer locations generation to avoid blocking initial render
        setTimeout(() => {
          epubBook.locations.generate(1600).then(() => {
            if (isMounted) setIsReady(true)
          }).catch(() => {})
        }, 0)

        if (!viewerRef.current || !isMounted) return

        const rendition = epubBook.renderTo(viewerRef.current, {
          width: '100%',
          height: '100%',
          spread: props.settings.layoutMode === 'dual' ? 'auto' : 'none' as any,
          flow: props.settings.layoutMode === 'scroll' ? 'scrolled' : 'paginated',
          allowScriptedContent: true,
        })
        renditionRef.current = rendition

        rendition.themes.register('light', { body: { background: '#ffffff', color: '#333333' } })
        rendition.themes.register('sepia', { body: { background: '#fdf6e3', color: '#433422' } })
        rendition.themes.register('dark', { body: { background: '#1e1e1e', color: '#cccccc' } })
        rendition.themes.register('gray', { body: { background: '#f0f0f0', color: '#444444' } })
        rendition.themes.register('night-blue', { body: { background: '#0d1b2a', color: '#b8c7d6' } })
        rendition.themes.register('night-green', { body: { background: '#0a1a0f', color: '#b8d6c0' } })
        rendition.themes.select(props.settings.theme)
        rendition.themes.fontSize(props.settings.fontSize + '%')

        if (props.book.lastReadCfi) {
          await rendition.display(props.book.lastReadCfi)
        } else {
          await rendition.display()
        }

        rendition.on('relocated', (location: any) => {
          if (!isMounted) return
          props.onLocationChange(location.start.cfi)
          if (epubBook.locations.length() > 0) {
            const pct = epubBook.locations.percentageFromCfi(location.start.cfi)
            props.onProgressChange(pct * 100)
          }
          const doc = renditionRef.current?.getContents()?.[0]?.document
          if (doc) attachWheel(doc)
        })

        rendition.on('selected', (cfi: string, _contents: any) => {
          const range = rendition.getRange(cfi)
          const text = range?.toString().trim().slice(0, 200)
          if (text) props.onSelection({ cfi, text })
        })

        epubBook.loaded.navigation.then((nav) => {
          if (isMounted && props.onTocReady) {
            const transform = (items: any[]): TocItem[] =>
              items.map((item) => ({
                id: item.id,
                label: item.label,
                href: item.href,
                subitems: item.subitems ? transform(item.subitems) : undefined,
              }))
            props.onTocReady(transform(nav.toc as any[]))
          }
        })

        const observer = new MutationObserver(() => {
          const iframe = viewerRef.current?.querySelector('iframe')
          if (iframe?.contentDocument) {
            observer.disconnect()
            attachWheel(iframe.contentDocument)
          }
        })
        if (viewerRef.current) observer.observe(viewerRef.current, { childList: true, subtree: true })
        setTimeout(() => observer.disconnect(), 1000)
      } catch (e) { console.error('EPUB init error:', e) }
    }

    init()
    return () => {
      isMounted = false
      if (wheelTimeoutRef.current) clearTimeout(wheelTimeoutRef.current)
      if (animTimeoutRef.current) clearTimeout(animTimeoutRef.current)
      if (renditionRef.current) renditionRef.current.destroy()
      if (bookRef.current) bookRef.current.destroy()
      wheelCleanupRef.current?.()
    }
  }, [props.book.filePath])

  // Sync settings
  useEffect(() => {
    if (!renditionRef.current) return
    const r = renditionRef.current
    r.themes.select(props.settings.theme)
    r.themes.fontSize(props.settings.fontSize + '%')
    r.themes.override('line-height', props.settings.lineHeight.toString())
    r.themes.override('font-family', props.settings.fontFamily)
    r.themes.override('text-align', props.settings.textAlign)
    r.themes.override('letter-spacing', props.settings.letterSpacing > 0 ? `${props.settings.letterSpacing}px` : 'normal')
    if (props.settings.writingMode !== 'horizontal-tb') {
      r.themes.override('writing-mode', props.settings.writingMode)
    } else {
      r.themes.override('writing-mode', 'horizontal-tb')
    }

    // Handle layout mode changes
    const newSpread = props.settings.layoutMode === 'dual' ? 'auto' : 'none'
    const newFlow = props.settings.layoutMode === 'scroll' ? 'scrolled' : 'paginated'

    // Only re-display if spread/flow actually changed
    if (r.settings?.spread !== newSpread || r.settings?.flow !== newFlow) {
      // Save current location before changing layout
      const loc = r.currentLocation?.()?.start?.cfi
      r.spread(newSpread)
      r.flow(newFlow)
      // Re-display at the current location
      if (loc) {
        r.display(loc)
      } else {
        r.display()
      }
    }
  }, [props.settings])

  const search = useCallback(async (query: string, useRegex?: boolean): Promise<SearchResult[]> => {
    if (!query.trim() || !bookRef.current) return []
    if (useRegex) {
      try { new RegExp(query) } catch { return [] }
    }
    try {
      const book = bookRef.current
      const spineItems = (book.spine as any).spineItems || []
      const tasks = spineItems.map((item: any) =>
        item.load(book.load.bind(book)).then(() => {
          // epub.js find() uses plain text search; pass the original query in both cases
          return item.find(query)
        }).finally(() => item.unload())
      )
      const results = await Promise.all(tasks)
      return results.flat().filter(Boolean).map((res: any, idx: number) => ({
        id: `search-${idx}`,
        label: res.cfi || '',
        excerpt: res.excerpt || '',
        location: res.cfi,
      }))
    } catch { return [] }
  }, [])

  useImperativeHandle(ref, () => ({
    search,
    getCurrentLocation: () => renditionRef.current?.currentLocation?.()?.start?.cfi || '',
    getProgress: () => {
      if (!bookRef.current) return 0
      const loc = renditionRef.current?.currentLocation?.()?.start?.cfi
      if (!loc || bookRef.current.locations.length() === 0) return 0
      return bookRef.current.locations.percentageFromCfi(loc) * 100
    },
    navigateTo: (loc: string) => { renditionRef.current?.display(loc) },
    scrollTo: () => {},
    goToPage: (dir: 'prev' | 'next') => {
      setAnimDir(dir)
      if (animTimeoutRef.current) clearTimeout(animTimeoutRef.current)
      animTimeoutRef.current = setTimeout(() => setAnimDir(null), 350)
      if (dir === 'prev') renditionRef.current?.prev()
      else renditionRef.current?.next()
    },
    getPageInfo: () => {
      const book = bookRef.current
      const loc = renditionRef.current?.currentLocation?.()?.start?.cfi
      if (!book || !loc) return { current: 0, total: 0 }
      const pct = book.locations.percentageFromCfi(loc)
      return { current: Math.round(pct * 100), total: 100 }
    },
    getContentText: () => {
      return renditionRef.current?.getContents()?.[0]?.content?.textContent || ''
    },
  }), [search])

  const animClass = animDir && props.settings.pageAnimation !== 'none'
    ? `page-animate-${props.settings.pageAnimation === 'cover' ? 'cover-' : props.settings.pageAnimation === 'fade' ? 'fade-' : ''}${animDir}`
    : ''

  return (
    <div
      className={`flex-1 relative ${props.marginClass} ${animClass}`}
      ref={viewerRef}
      style={{ opacity: isReady ? 1 : 0.5, transition: 'opacity 0.3s' }}
    />
  )
})

export default EpubRenderer
