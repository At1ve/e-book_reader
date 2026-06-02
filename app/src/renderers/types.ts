import type { Book, ReaderSettings, Bookmark, Annotation, SearchResult as SearchResultType, TocItem } from '../types'

export interface RendererRef {
  search: (query: string, useRegex?: boolean) => Promise<SearchResultType[]>
  getCurrentLocation: () => string
  getProgress: () => number
  navigateTo: (location: string) => void
  scrollTo: (direction: 'up' | 'down', amount?: number) => void
  goToPage: (direction: 'prev' | 'next') => void
  getPageInfo: () => { current: number; total: number }
  getContentText: () => string
}

export interface RendererProps {
  book: Book
  settings: ReaderSettings
  themeColors: { bg: string; text: string; codeBg: string }
  isDark: boolean
  onProgressChange: (progress: number) => void
  onLocationChange: (location: string) => void
  onSelection: (sel: { text: string; cfi: string } | null) => void
  bookmarks: { id: string; label: string; text: string; location: string; time: number }[]
  annotations: Annotation[]
  onAnnotationAdd: (annotation: Annotation) => void
  onAnnotationRemove: (id: string, cfi: string, type: Annotation['type']) => void
  onTocReady?: (toc: TocItem[]) => void
  onPageCountReady?: (count: number) => void
  searchQuery: string
  onSearchResults: (results: SearchResultType[]) => void
  marginClass: string
}
