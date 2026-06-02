import { useState, useEffect } from 'react'
import { Bookshelf } from './components/Bookshelf'
import { UnifiedReader } from './components/UnifiedReader'
import type { Book } from './types'
import { useBookStore } from './store/bookStore'

function App() {
  const [currentBook, setCurrentBook] = useState<Book | null>(null)
  const { lastOpenedBookId, books } = useBookStore()

  useEffect(() => {
    if (lastOpenedBookId && !currentBook) {
      const book = books.find((b) => b.id === lastOpenedBookId)
      if (book) setCurrentBook(book)
    }
  }, [lastOpenedBookId, books, currentBook])

  const handleOpenBook = (book: Book) => {
    setCurrentBook(book)
    useBookStore.getState().setLastOpenedBookId(book.id)
  }

  const handleBack = () => {
    setCurrentBook(null)
    useBookStore.getState().setLastOpenedBookId(null)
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
