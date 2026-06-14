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
  const isScrollModeRef = useRef(props.settings.layoutMode === 'scroll')
  isScrollModeRef.current = props.settings.layoutMode === 'scroll'
  const [isReady, setIsReady] = useState(false)
  const [animDir, setAnimDir] = useState<'next' | 'prev' | null>(null)
  const animTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const attachWheel = useCallback((doc: Document) => {
    // Always detach any existing handler first — this is critical when
    // switching between paginated ↔ scroll mode so we don't leak stale
    // listeners or skip re-attachment due to doc identity caching.
    wheelCleanupRef.current?.()
    wheelCleanupRef.current = null
    wheelDocRef.current = null

    // In scroll layout mode, let the browser handle wheel events natively.
    // epub.js sets the stage container to overflow:auto and sizes the
    // iframe to content height, so the page scrolls without our help.
    if (isScrollModeRef.current) return

    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      e.stopPropagation()
      if (wheelPendingRef.current) return
      wheelAccumRef.current += e.deltaY
      if (Math.abs(wheelAccumRef.current) >= 60) {
        wheelPendingRef.current = true
        const dir: 'next' | 'prev' = wheelAccumRef.current >= 60 ? 'next' : 'prev'
        setAnimDir(dir)
        if (animTimeoutRef.current) clearTimeout(animTimeoutRef.current)
        animTimeoutRef.current = setTimeout(() => setAnimDir(null), 400)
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
    wheelDocRef.current = doc
    wheelCleanupRef.current = () => {
      doc.removeEventListener('wheel', onWheel, { capture: true } as any)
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

        // Mark ready AFTER display completes so annotations land on a rendered view
        if (isMounted) setIsReady(true)

        // Defer locations generation (non-blocking, used for progress display)
        setTimeout(() => {
          epubBook.locations.generate(1600).catch(() => {})
        }, 0)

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

        // Attach wheel handler to the iframe document once rendered
        const iframeDoc = (viewerRef.current?.querySelector('iframe') as HTMLIFrameElement | null)?.contentDocument
        if (iframeDoc) attachWheel(iframeDoc)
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

  // Sync annotations — epub.js uses SVG attributes (fill/stroke), not CSS
  const appliedAnnotationKeys = useRef<Set<string>>(new Set())
  useEffect(() => {
    const r = renditionRef.current
    if (!r) return
    const makeKey = (a: { cfi: string; type: string }) => `${a.cfi}|||${a.type}`
    const currentKeys = new Set(props.annotations.map(makeKey))
    // Remove annotations that no longer exist
    appliedAnnotationKeys.current.forEach((key) => {
      if (!currentKeys.has(key)) {
        const idx = key.lastIndexOf('|||')
        const cfi = key.slice(0, idx)
        const type = key.slice(idx + 3)
        try { r.annotations.remove(cfi, type) } catch {}
      }
    })
    // Add new annotations
    props.annotations.forEach((a) => {
      const key = makeKey(a)
      if (!appliedAnnotationKeys.current.has(key)) {
        try {
          // Highlight uses fill (rendered as full-height SVG <rect>).
          // Underline uses stroke (rendered as SVG <line>) — stroke is set on
          // the parent <g> and inherited via CSS because marks-pane hardcodes
          // stroke="black" on the <line>.
          const styles = a.type === 'underline'
            ? { stroke: a.color || '#3b82f6', 'stroke-opacity': '0.9', 'mix-blend-mode': 'multiply' }
            : { fill: a.color || '#fef08a', 'fill-opacity': '0.35', 'mix-blend-mode': 'multiply' }
          // epub.js Annotations.add() does NOT detach existing annotations
          // with the same hash — it just overwrites the JS reference, leaking
          // SVG DOM nodes. Explicitly remove first to prevent duplicate marks.
          try { r.annotations.remove(a.cfi, a.type) } catch {}
          const clazz = a.type === 'underline' ? 'epubjs-ul' : 'epubjs-hl'
          r.annotations.add(a.type, a.cfi, {}, undefined, clazz, styles)
        } catch {}
      }
    })
    appliedAnnotationKeys.current = currentKeys
  }, [props.annotations, isReady])

  // Helper: force re-render annotation panes after layout settles
  const refreshAnnotations = useCallback(() => {
    const r = renditionRef.current
    if (!r) return
    const views = r.views()
    if (!views) return
    const viewList = Array.isArray(views) ? views : (views as any).all?.() || []
    viewList.forEach((view: any) => {
      if (view.pane) view.pane.render()
    })
  }, [])

  // Force re-render annotations after epub.js rendered event
  useEffect(() => {
    const r = renditionRef.current
    if (!r) return
    const onRendered = () => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => refreshAnnotations())
      })
    }
    r.on('rendered', onRendered)
    return () => { r.off('rendered', onRendered) }
  }, [isReady, refreshAnnotations])

  // Sync settings
  useEffect(() => {
    if (!renditionRef.current) return
    const r = renditionRef.current

    // Get theme colors for explicit override (prevent CSS accumulation bugs)
    const themeColors: Record<string, { bg: string; text: string }> = {
      light: { bg: '#ffffff', text: '#333333' },
      sepia: { bg: '#fdf6e3', text: '#433422' },
      dark: { bg: '#1e1e1e', text: '#cccccc' },
      gray: { bg: '#f0f0f0', text: '#444444' },
      'night-blue': { bg: '#0d1b2a', text: '#b8c7d6' },
      'night-green': { bg: '#0a1a0f', text: '#b8d6c0' },
    }
    const tc = themeColors[props.settings.theme]

    r.themes.select(props.settings.theme)
    // Explicitly set colors to prevent stale overrides from previous theme switches
    r.themes.override('background-color', tc.bg)
    r.themes.override('color', tc.text)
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

    // In scroll mode, our viewerRef div handles overflow-y. Override
    // epub.js's stage container to overflow:visible so we don't get
    // nested scrollbars.
    if (newFlow === 'scrolled') {
      requestAnimationFrame(() => {
        const stageEl = viewerRef.current?.firstElementChild as HTMLElement | null
        if (stageEl) stageEl.style.overflow = 'visible'
      })
    }

    // Force re-render annotations after layout settles from settings change
    const timer = setTimeout(() => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => refreshAnnotations())
      })
    }, 150)
    return () => clearTimeout(timer)
  }, [props.settings, refreshAnnotations])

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
    navigateTo: (loc: string) => {
      // Force epub.js to re-read container dimensions before jumping.
      // DefaultViewManager.display() does NOT call updateLayout() (unlike
      // prev()/next()), so _stageSize is stale when the sidebar has resized
      // the reader container. This caused: left-edge text clipping and
      // next-page content bleeding into the current view.
      (renditionRef.current as any)?.manager?.updateLayout?.()
      if (loc.startsWith('percent-')) {
        // epub.js display() accepts a decimal percentage (0–1)
        const pct = parseFloat(loc.slice(8)) / 100
        renditionRef.current?.display(pct)
      } else {
        renditionRef.current?.display(loc)
      }
    },
    scrollTo: (dir: 'up' | 'down', amount?: number) => {
      const el = viewerRef.current
      if (!el) return
      const step = amount ?? el.clientHeight * 0.85
      el.scrollBy({
        top: dir === 'down' ? step : -step,
        behavior: 'smooth',
      })
    },
    goToPage: (dir: 'prev' | 'next') => {
      // In scroll layout mode, "page" = spine section (chapter).
      // ArrowUp/Down navigate chapters; ArrowLeft/Right scroll via scrollTo.
      if (isScrollModeRef.current) {
        if (dir === 'prev') renditionRef.current?.prev()
        else renditionRef.current?.next()
        return
      }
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

  const PREFIX: Record<string, string> = { slide: '', cover: 'cover-', fade: 'fade-', curl: 'curl-', push: 'push-', zoom: 'zoom-' }
  const prefix = PREFIX[props.settings.pageAnimation] ?? ''
  const animClass = animDir && props.settings.pageAnimation !== 'none'
    ? `page-animate-${prefix}${animDir}`
    : ''

  return (
    <div
      className={`flex-1 relative ${props.marginClass} ${animClass} ${isScrollModeRef.current ? 'overflow-y-auto' : ''}`}
      ref={viewerRef}
      style={{ opacity: isReady ? 1 : 0.5, transition: 'opacity 0.3s' }}
    >
    </div>
  )
})

export default EpubRenderer
