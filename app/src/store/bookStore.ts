import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import localforage from 'localforage'
import type { Book, Bookmark, TXTProgress, Annotation, Category, ReadingStatus, SortOption, WindowState } from '../types'

interface BookStoreState {
  books: Book[]
  categories: Category[]
  recentFiles: string[]
  sortOption: SortOption
  viewMode: 'grid' | 'list'
  lastOpenedBookId: string | null
  windowState: WindowState | null

  addBook: (book: Book) => void
  removeBook: (id: string) => void
  updateBookProgress: (id: string, cfi: string) => void
  updateTXTProgress: (id: string, progress: TXTProgress) => void
  addBookmark: (bookId: string, bookmark: Bookmark) => void
  removeBookmark: (bookId: string, cfi: string) => void
  updateBookStatus: (id: string, status: ReadingStatus) => void
  updateBookMetadata: (id: string, title: string, author: string) => void

  addAnnotation: (bookId: string, annotation: Annotation) => void
  removeAnnotation: (bookId: string, annotationId: string) => void
  updateAnnotation: (bookId: string, annotationId: string, updates: Partial<Annotation>) => void

  addCategory: (category: Category) => void
  removeCategory: (id: string) => void
  updateCategory: (id: string, updates: Partial<Category>) => void
  assignBookToCategory: (bookId: string, categoryId: string) => void
  removeBookFromCategory: (bookId: string, categoryId: string) => void

  updateReadingStats: (bookId: string, minutes: number) => void

  setSortOption: (option: SortOption) => void
  setViewMode: (mode: 'grid' | 'list') => void
  setLastOpenedBookId: (id: string | null) => void
  setWindowState: (state: WindowState) => void
  addRecentFile: (path: string) => void
  removeRecentFile: (path: string) => void

  getFilteredBooks: (query: string, statusFilter: ReadingStatus | 'all', categoryFilter: string | 'all') => Book[]
  getSortedBooks: () => Book[]
  exportData: () => string
  importData: (json: string) => boolean
}

export const useBookStore = create<BookStoreState>()(
  persist(
    (set, get) => ({
      books: [],
      categories: [],
      recentFiles: [],
      sortOption: { field: 'addedDate', direction: 'desc' },
      viewMode: 'grid',
      lastOpenedBookId: null,
      windowState: null,

      addBook: (book) =>
        set((state) => {
          if (state.books.find((b) => b.id === book.id)) return state
          return { books: [...state.books, book] }
        }),

      removeBook: (id) =>
        set((state) => ({
          books: state.books.filter((b) => b.id !== id),
        })),

      updateBookProgress: (id, cfi) =>
        set((state) => ({
          books: state.books.map((b) =>
            b.id === id ? { ...b, lastReadCfi: cfi, status: 'reading' as ReadingStatus } : b
          ),
        })),

      updateTXTProgress: (id, progress) =>
        set((state) => ({
          books: state.books.map((b) =>
            b.id === id ? { ...b, txtProgress: progress, status: 'reading' as ReadingStatus } : b
          ),
        })),

      addBookmark: (bookId, bookmark) =>
        set((state) => ({
          books: state.books.map((b) => {
            if (b.id === bookId) {
              const bookmarks = b.bookmarks || []
              if (bookmarks.find((bm) => bm.cfi === bookmark.cfi)) return b
              return { ...b, bookmarks: [...bookmarks, bookmark] }
            }
            return b
          }),
        })),

      removeBookmark: (bookId, cfi) =>
        set((state) => ({
          books: state.books.map((b) => {
            if (b.id === bookId && b.bookmarks) {
              return { ...b, bookmarks: b.bookmarks.filter((bm) => bm.cfi !== cfi) }
            }
            return b
          }),
        })),

      updateBookStatus: (id, status) =>
        set((state) => ({
          books: state.books.map((b) => (b.id === id ? { ...b, status } : b)),
        })),

      updateBookMetadata: (id, title, author) =>
        set((state) => ({
          books: state.books.map((b) => (b.id === id ? { ...b, title, author } : b)),
        })),

      addAnnotation: (bookId, annotation) =>
        set((state) => ({
          books: state.books.map((b) => {
            if (b.id === bookId) {
              const annotations = b.annotations || []
              return { ...b, annotations: [...annotations, annotation] }
            }
            return b
          }),
        })),

      removeAnnotation: (bookId, annotationId) =>
        set((state) => ({
          books: state.books.map((b) => {
            if (b.id === bookId && b.annotations) {
              return { ...b, annotations: b.annotations.filter((a) => a.id !== annotationId) }
            }
            return b
          }),
        })),

      updateAnnotation: (bookId, annotationId, updates) =>
        set((state) => ({
          books: state.books.map((b) => {
            if (b.id === bookId && b.annotations) {
              return {
                ...b,
                annotations: b.annotations.map((a) =>
                  a.id === annotationId ? { ...a, ...updates } : a
                ),
              }
            }
            return b
          }),
        })),

      addCategory: (category) =>
        set((state) => ({
          categories: [...state.categories, category],
        })),

      removeCategory: (id) =>
        set((state) => ({
          categories: state.categories.filter((c) => c.id !== id),
          books: state.books.map((b) => ({
            ...b,
            categoryIds: b.categoryIds?.filter((cid) => cid !== id),
          })),
        })),

      updateCategory: (id, updates) =>
        set((state) => ({
          categories: state.categories.map((c) =>
            c.id === id ? { ...c, ...updates } : c
          ),
        })),

      assignBookToCategory: (bookId, categoryId) =>
        set((state) => ({
          books: state.books.map((b) => {
            if (b.id === bookId) {
              const ids = b.categoryIds || []
              if (ids.includes(categoryId)) return b
              return { ...b, categoryIds: [...ids, categoryId] }
            }
            return b
          }),
        })),

      removeBookFromCategory: (bookId, categoryId) =>
        set((state) => ({
          books: state.books.map((b) => {
            if (b.id === bookId && b.categoryIds) {
              return { ...b, categoryIds: b.categoryIds.filter((cid) => cid !== categoryId) }
            }
            return b
          }),
        })),

      updateReadingStats: (bookId, minutes) =>
        set((state) => ({
          books: state.books.map((b) => {
            if (b.id === bookId) {
              const today = new Date().toISOString().slice(0, 10)
              const stats = b.stats || { totalReadingTime: 0, readingDays: 0, lastReadingDate: null, dailyMinutes: {} }
              const prev = stats.dailyMinutes[today] || 0
              return {
                ...b,
                stats: {
                  totalReadingTime: stats.totalReadingTime + minutes,
                  readingDays: prev === 0 ? stats.readingDays + 1 : stats.readingDays,
                  lastReadingDate: Date.now(),
                  dailyMinutes: { ...stats.dailyMinutes, [today]: prev + minutes },
                },
              }
            }
            return b
          }),
        })),

      setSortOption: (option) => set({ sortOption: option }),
      setViewMode: (mode) => set({ viewMode: mode }),
      setLastOpenedBookId: (id) => set({ lastOpenedBookId: id }),
      setWindowState: (state) => set({ windowState: state }),

      addRecentFile: (path) =>
        set((state) => {
          const files = [path, ...state.recentFiles.filter((f) => f !== path)].slice(0, 10)
          return { recentFiles: files }
        }),

      removeRecentFile: (path) =>
        set((state) => ({
          recentFiles: state.recentFiles.filter((f) => f !== path),
        })),

      getFilteredBooks: (query, statusFilter, categoryFilter) => {
        const { books } = get()
        const q = query.toLowerCase()
        return books.filter((b) => {
          if (q && !b.title.toLowerCase().includes(q) && !b.author.toLowerCase().includes(q)) return false
          if (statusFilter !== 'all' && (b.status || 'unread') !== statusFilter) return false
          if (categoryFilter !== 'all' && !b.categoryIds?.includes(categoryFilter)) return false
          return true
        })
      },

      getSortedBooks: () => {
        const { books, sortOption } = get()
        return [...books].sort((a, b) => {
          const { field, direction } = sortOption
          let cmp = 0
          if (field === 'title') cmp = a.title.localeCompare(b.title, 'zh')
          else if (field === 'author') cmp = a.author.localeCompare(b.author, 'zh')
          else if (field === 'addedDate') cmp = a.addedDate - b.addedDate
          else if (field === 'lastReadDate') {
            const aDate = a.stats?.lastReadingDate || 0
            const bDate = b.stats?.lastReadingDate || 0
            cmp = aDate - bDate
          }
          return direction === 'desc' ? -cmp : cmp
        })
      },

      exportData: () => {
        const { books, categories } = get()
        return JSON.stringify({ books, categories, exportedAt: Date.now() }, null, 2)
      },

      importData: (json) => {
        try {
          const data = JSON.parse(json)
          if (!data.books || !Array.isArray(data.books)) return false
          set({
            books: data.books,
            categories: data.categories || [],
          })
          return true
        } catch {
          return false
        }
      },
    }),
    {
      name: 'anx-book-storage',
      storage: createJSONStorage(() => localforage),
    }
  )
)
