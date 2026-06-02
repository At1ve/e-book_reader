import { forwardRef, useImperativeHandle, useCallback, useRef, useEffect } from 'react'
import type { RendererProps, RendererRef } from './types'
import type { SearchResult } from '../types'

/** Scroll-based HTML renderer (shared by MD, DOCX, FB2) */
export function createScrollRenderer(
  parseFn: (book: RendererProps['book']) => Promise<{ html: string; toc?: { id: string; text: string; level: number }[] }>,
  contentClass: string,
  extraStyles?: (isDark: boolean, codeBg: string) => string
) {
  return forwardRef<RendererRef, RendererProps>(function ScrollRenderer(props, ref) {
    const containerRef = useRef<HTMLDivElement>(null)
    const savedScrollRef = useRef(0)
    const loadedRef = useRef(false)

    const getScrollPercent = useCallback(() => {
      if (!containerRef.current) return 0
      const { scrollTop, scrollHeight, clientHeight } = containerRef.current
      if (scrollHeight <= clientHeight) return 100
      return Math.max(0, Math.min(100, (scrollTop / (scrollHeight - clientHeight)) * 100))
    }, [])

    const handleScroll = useCallback(() => {
      if (!containerRef.current) return
      const pct = getScrollPercent()
      props.onProgressChange(pct)
      props.onLocationChange(`scroll-${Math.round(pct)}`)
    }, [props, getScrollPercent])

    useEffect(() => {
      if (loadedRef.current) return
      loadedRef.current = true
      const load = async () => {
        try {
          const result = await parseFn(props.book)
          const container = containerRef.current
          if (!container) return

          const wrapper = container.querySelector(`.${contentClass}`)
          if (wrapper) wrapper.innerHTML = result.html

          if (props.onTocReady && result.toc) {
            props.onTocReady(result.toc.map((t) => ({ id: t.id, label: t.text, href: t.id })))
          }

          savedScrollRef.current = props.book.txtProgress?.characterOffset || 0

          requestAnimationFrame(() => {
            if (savedScrollRef.current > 0 && container) {
              container.scrollTop = savedScrollRef.current
              savedScrollRef.current = 0
            }
            // Annotate elements for search
            const contentEl = container.querySelector(`.${contentClass}`)
            if (contentEl) {
              contentEl.querySelectorAll('p, h1, h2, h3, h4, h5, h6, li, td, th').forEach((el, i) => {
                el.setAttribute('data-search-id', `s-${i}`)
              })
            }
          })
        } catch (e) { console.error('Load failed:', e) }
      }
      load()
    }, [props.book.filePath])

    const search = useCallback(async (query: string, useRegex?: boolean): Promise<SearchResult[]> => {
      if (!query.trim() || !containerRef.current) return []
      const results: SearchResult[] = []
      let regex: RegExp | null = null
      if (useRegex) {
        try { regex = new RegExp(query, 'gi') } catch { return [] }
      }
      const q = query.toLowerCase()
      const container = containerRef.current.querySelector(`.${contentClass}`)
      if (!container) return []
      container.querySelectorAll('[data-search-id]').forEach((el) => {
        const text = el.textContent || ''
        const match = regex ? regex.test(text) : text.toLowerCase().includes(q)
        if (match && results.length < 20) {
          const idx = regex ? (text.search(regex) >= 0 ? Math.max(0, text.search(regex)) : 0) : text.toLowerCase().indexOf(q)
          const start = Math.max(0, idx - 30)
          const end = Math.min(text.length, start + 80)
          const id = el.getAttribute('data-search-id')!
          results.push({
            id,
            label: `结果 ${results.length + 1}`,
            excerpt: (start > 0 ? '...' : '') + text.slice(start, end) + (end < text.length ? '...' : ''),
            location: id,
          })
        }
      })
      return results.slice(0, 20)
    }, [])

    useImperativeHandle(ref, () => ({
      search: async (q, useRegex) => search(q, useRegex),
      getCurrentLocation: () => `scroll-${Math.round(getScrollPercent())}`,
      getProgress: () => getScrollPercent(),
      navigateTo: (loc) => {
        if (loc.startsWith('scroll-')) {
          const pct = parseInt(loc.replace('scroll-', '')) || 0
          if (containerRef.current) {
            const { scrollHeight, clientHeight } = containerRef.current
            containerRef.current.scrollTop = (pct / 100) * (scrollHeight - clientHeight)
          }
        } else {
          const el = containerRef.current?.querySelector(`[data-search-id="${loc}"]`)
          el?.scrollIntoView({ behavior: 'smooth' })
        }
      },
      scrollTo: (dir, amount = 120) => {
        containerRef.current?.scrollBy({ top: dir === 'down' ? amount : -amount, behavior: 'smooth' })
      },
      goToPage: () => {},
      getPageInfo: () => ({ current: Math.round(getScrollPercent()), total: 100 }),
      getContentText: () => containerRef.current?.textContent || '',
    }), [search, getScrollPercent])

    return (
      <div ref={containerRef} className="flex-1 overflow-y-auto px-8 py-6" onScroll={handleScroll}>
        <div
          className={`max-w-2xl mx-auto ${contentClass}`}
          style={{
            fontSize: `${props.settings.fontSize}%`,
            lineHeight: props.settings.lineHeight,
            fontFamily: props.settings.fontFamily,
            textAlign: props.settings.textAlign,
            letterSpacing: props.settings.letterSpacing > 0 ? `${props.settings.letterSpacing}px` : undefined,
            wordSpacing: props.settings.letterSpacing > 0 ? `${props.settings.letterSpacing * 0.5}px` : undefined,
          }}
        />
        <style>{extraStyles?.(props.isDark, props.themeColors.codeBg) || ''}</style>
      </div>
    )
  })
}
