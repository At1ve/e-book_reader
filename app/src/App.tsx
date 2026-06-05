import { useState, useEffect } from 'react'
import { Bookshelf } from './components/Bookshelf'
import { UnifiedReader } from './components/UnifiedReader'
import type { Book } from './types'
import { useBookStore } from './store/bookStore'

function getBookIdFromUrl(): string | null {
  const params = new URLSearchParams(window.location.search)
  return params.get('bookId')
}

function App() {
  const [currentBook, setCurrentBook] = useState<Book | null>(null)
  const [loadingWindowBook, setLoadingWindowBook] = useState(false)
  const { books } = useBookStore()
  const urlBookId = getBookIdFromUrl()

  // If URL has ?bookId=xxx, show reader directly (opened in separate window)
  useEffect(() => {
    if (urlBookId) {
      const book = books.find((b) => b.id === urlBookId)
      if (book) {
        setCurrentBook(book)
        document.title = book.title
      }
    }
  }, [urlBookId, books])

  const handleOpenBook = async (book: Book) => {
    setLoadingWindowBook(true)
    try {
      await window.electronAPI.openBookInWindow(book.id, book.title)
      useBookStore.getState().setLastOpenedBookId(book.id)
    } catch {
      // Fallback: open in same window if IPC fails
      setCurrentBook(book)
      useBookStore.getState().setLastOpenedBookId(book.id)
    }
    setLoadingWindowBook(false)
  }

  const handleBack = () => {
    setCurrentBook(null)
    setLastOpenedBookId(null)
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      {currentBook ? (
        <UnifiedReader key={currentBook.id} book={currentBook} onBack={handleBack} />
      ) : (
        <Bookshelf onBookClick={handleOpenBook} />
      )}
    </div>
  )
}

export default App
