export interface Bookmark {
  cfi: string
  text: string
  label: string
  time: number
}

export const BookFormat = {
  EPUB: 'epub',
  TXT: 'txt',
  MD: 'md',
  DOCX: 'docx',
  PDF: 'pdf',
  AZW3: 'azw3',
  FB2: 'fb2',
  CBZ: 'cbz',
  CBR: 'cbr',
} as const

export type BookFormat = (typeof BookFormat)[keyof typeof BookFormat]

export interface TXTProgress {
  currentPage: number
  /** For TXT: actual character offset. For scroll-based readers (MD/DOCX/FB2): scrollTop pixel position. */
  characterOffset: number
}

export type ReadingStatus = 'unread' | 'reading' | 'finished'

export type AnnotationType = 'highlight' | 'underline' | 'note'

export interface Annotation {
  id: string
  cfi: string
  text: string
  note?: string
  type: AnnotationType
  color?: string
  time: number
}

export interface Category {
  id: string
  name: string
  color: string
}

export interface ReadingStats {
  totalReadingTime: number
  readingDays: number
  lastReadingDate: number | null
  dailyMinutes: Record<string, number>
}

export interface Book {
  id: string
  title: string
  author: string
  coverImage?: string
  lastReadCfi?: string
  addedDate: number
  filePath: string
  bookmarks?: Bookmark[]
  format: BookFormat
  txtProgress?: TXTProgress
  annotations?: Annotation[]
  status?: ReadingStatus
  categoryIds?: string[]
  stats?: ReadingStats
}

export interface TXTBook {
  id: string
  title: string
  author: string
  content: string
  pageCount: number
  encoding: string
  filePath: string
}

export interface WindowState {
  x?: number
  y?: number
  width: number
  height: number
  isMaximized: boolean
}

export interface SortOption {
  field: 'title' | 'author' | 'addedDate' | 'lastReadDate'
  direction: 'asc' | 'desc'
}

export interface TocItem {
  id: string
  label: string
  href?: string
  subitems?: TocItem[]
}

export interface PageBoundary {
  start: number
  end: number
}

export interface SearchResult {
  id: string
  label: string
  excerpt: string
  location?: string
}

export interface ReaderSettings {
  theme: 'light' | 'sepia' | 'dark' | 'gray' | 'night-blue' | 'night-green'
  fontSize: number
  lineHeight: number
  fontFamily: string
  pageAnimation: 'none' | 'slide' | 'cover' | 'fade' | 'curl' | 'push' | 'zoom'
  layoutMode: 'single' | 'dual' | 'scroll'
  marginSize: 'narrow' | 'normal' | 'wide'
  textAlign: 'left' | 'justify'
  letterSpacing: number
  paragraphSpacing: number
  textIndent: number
  customCss: string
  readingRuler: boolean
}

declare global {
  interface Window {
    electronAPI: {
      openFileDialog: () => Promise<string | null>
      readFile: (path: string) => Promise<Uint8Array | null>
      openMultiFileDialog: () => Promise<string[] | null>
      getRecentFiles: () => Promise<string[]>
      addRecentFile: (path: string) => Promise<void>
      exportFile: (data: string, defaultName: string) => Promise<boolean>
      importFile: () => Promise<string | null>
      downloadOpdsBook: (url: string, defaultName: string) => Promise<string | null>
      openBookInWindow: (bookId: string, title: string) => Promise<boolean>
      getWindowState: () => Promise<WindowState>
      saveWindowState: (state: WindowState) => Promise<void>
      setTray: (enabled: boolean) => Promise<void>
      toggleDevTools: () => Promise<void>
    }
  }
}
