import { useState, useCallback, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useBookStore } from '../store/bookStore'
import { BookFormat } from '../types'
import type { Book, ReadingStatus, SortOption } from '../types'
import { parseTxtFile } from '../utils/txtParser'
import { StatsView } from './StatsView'
import { OpdsBrowser } from './OpdsBrowser'
import {
  PlusCircle, Book as BookIcon, Trash2, FileText, FileCode, FileImage,
  Search, SlidersHorizontal, Grid3X3, List, Tag, BarChart3,
  Download, Upload, ChevronDown, Star, Clock, X, Edit3,
  FolderOpen, Check, FolderPlus, Globe, Library
} from 'lucide-react'

const COLORS = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#f97316']

export function Bookshelf({ onBookClick }: { onBookClick: (book: Book) => void }) {
  const { t, i18n } = useTranslation()
  const {
    books, categories, sortOption, viewMode,
    addBook, removeBook, updateBookStatus, updateBookMetadata,
    addCategory, removeCategory, assignBookToCategory, removeBookFromCategory,
    setSortOption, setViewMode, exportData, importData,
    addRecentFile, recentFiles, getSortedBooks, getFilteredBooks,
  } = useBookStore()

  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<ReadingStatus | 'all'>('all')
  const [categoryFilter, setCategoryFilter] = useState<string | 'all'>('all')
  const [showSortMenu, setShowSortMenu] = useState(false)
  const [showCategoryMenu, setShowCategoryMenu] = useState(false)
  const [showStatsModal, setShowStatsModal] = useState(false)
  const [newCategoryName, setNewCategoryName] = useState('')
  const [showOpdsModal, setShowOpdsModal] = useState(false)
  const [editingBook, setEditingBook] = useState<Book | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editAuthor, setEditAuthor] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const displayBooks = searchQuery || statusFilter !== 'all' || categoryFilter !== 'all'
    ? getFilteredBooks(searchQuery, statusFilter, categoryFilter)
    : getSortedBooks()

  useEffect(() => {
    window.electronAPI.getRecentFiles?.().then((files: string[]) => {
      if (files && files.length > 0) {
        files.forEach((f) => addRecentFile(f))
      }
    })
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'F12') { e.preventDefault(); window.electronAPI.toggleDevTools() }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const handleImportFile = async (filePath: string) => {
    if (books.find((b) => b.filePath === filePath)) {
      alert(t('bookshelf.alreadyImported'))
      return null
    }

    try {
      const fileBuffer = await window.electronAPI.readFile(filePath)
      if (!fileBuffer) { alert(t('bookshelf.cannotRead')); return null }

      const arrayBuffer = fileBuffer.buffer.slice(
        fileBuffer.byteOffset, fileBuffer.byteOffset + fileBuffer.byteLength
      ) as ArrayBuffer

      const lowerPath = filePath.toLowerCase()
      let newBook: Book

      if (lowerPath.endsWith('.docx')) {
        const { parseDocxFile } = await import('../utils/docxParser')
        const docx = await parseDocxFile(arrayBuffer)
        newBook = {
          id: crypto.randomUUID(), title: docx.title, author: docx.author,
          filePath, addedDate: Date.now(), format: BookFormat.DOCX,
          txtProgress: { currentPage: 0, characterOffset: 0 },
        }
      } else if (lowerPath.endsWith('.pdf')) {
        const fileName = filePath.split(/[\\/]/).pop() || 'unknown.pdf'
        newBook = {
          id: crypto.randomUUID(), title: fileName.replace(/\.pdf$/i, ''),
          author: '未知作者', filePath, addedDate: Date.now(), format: BookFormat.PDF,
          txtProgress: { currentPage: 0, characterOffset: 0 },
        }
      } else if (lowerPath.endsWith('.fb2')) {
        const { parseFb2File } = await import('../utils/fb2Parser')
        const fb2 = await parseFb2File(arrayBuffer)
        newBook = {
          id: crypto.randomUUID(), title: fb2.title, author: fb2.author,
          filePath, addedDate: Date.now(), format: BookFormat.FB2,
          txtProgress: { currentPage: 0, characterOffset: 0 },
        }
      } else if (lowerPath.endsWith('.azw3') || lowerPath.endsWith('.azw') || lowerPath.endsWith('.kf8')) {
        const { parseAzw3File } = await import('../utils/azw3Parser')
        const azw3 = await parseAzw3File(arrayBuffer)
        newBook = {
          id: crypto.randomUUID(), title: azw3.title, author: azw3.author,
          filePath, addedDate: Date.now(), format: BookFormat.AZW3,
          txtProgress: { currentPage: 0, characterOffset: 0 },
        }
      } else if (lowerPath.endsWith('.cbz') || lowerPath.endsWith('.cbr')) {
        const { parseCbzFile } = await import('../utils/cbzParser')
        const cbz = await parseCbzFile(arrayBuffer)
        const fileName = filePath.split(/[\\/]/).pop() || 'unknown.cbz'
        newBook = {
          id: crypto.randomUUID(), title: cbz.title || fileName.replace(/\.(cbz|cbr)$/i, ''),
          author: '未知作者', filePath, addedDate: Date.now(),
          format: lowerPath.endsWith('.cbr') ? BookFormat.CBR : BookFormat.CBZ,
          txtProgress: { currentPage: 0, characterOffset: 0 },
        }
      } else if (lowerPath.endsWith('.md')) {
        const { parseMdFile } = await import('../utils/mdParser')
        const uint8Array = new Uint8Array(arrayBuffer)
        const fakeFile = new File([uint8Array], filePath.split(/[\\/]/).pop() || 'book.md', { type: 'text/markdown' })
        const mdBook = await parseMdFile(fakeFile)
        newBook = {
          id: crypto.randomUUID(), title: mdBook.title, author: mdBook.author,
          filePath, addedDate: Date.now(), format: BookFormat.MD,
          txtProgress: { currentPage: 0, characterOffset: 0 },
        }
      } else if (lowerPath.endsWith('.txt')) {
        const uint8Array = new Uint8Array(arrayBuffer)
        const fakeFile = new File([uint8Array], filePath.split(/[\\/]/).pop() || 'book.txt', { type: 'text/plain' })
        const txtBook = await parseTxtFile(fakeFile, filePath)
        newBook = {
          id: txtBook.id, title: txtBook.title, author: txtBook.author,
          filePath, addedDate: Date.now(), format: BookFormat.TXT,
          txtProgress: { currentPage: 0, characterOffset: 0 },
        }
      } else {
        const ePub = (await import('epubjs')).default
        const epubBook = ePub(arrayBuffer as ArrayBuffer)
        await epubBook.ready
        const metadata = await epubBook.loaded.metadata
        const coverUrl = await epubBook.coverUrl()
        let coverImage: string | undefined
        if (coverUrl) {
          if (coverUrl.startsWith('blob:')) {
            const resp = await fetch(coverUrl)
            const blob = await resp.blob()
            coverImage = await new Promise<string>((resolve) => {
              const reader = new FileReader()
              reader.onloadend = () => resolve(reader.result as string)
              reader.readAsDataURL(blob)
            })
          } else { coverImage = coverUrl }
        }
        newBook = {
          id: crypto.randomUUID(),
          title: metadata.title || '未知书名',
          author: metadata.creator || '未知作者',
          filePath, coverImage, addedDate: Date.now(), format: BookFormat.EPUB,
        }
      }

      addBook(newBook)
      addRecentFile(filePath)
      return newBook
    } catch (e) {
      console.error('导入失败:', e)
      alert(t('bookshelf.importFailed'))
      return null
    }
  }

  const handleImport = async () => {
    const filePath = await window.electronAPI.openFileDialog()
    if (filePath) handleImportFile(filePath)
  }

  const handleMultiImport = async () => {
    const filePaths = await window.electronAPI.openMultiFileDialog?.()
    if (filePaths && filePaths.length > 0) {
      for (const fp of filePaths) await handleImportFile(fp)
    }
  }

  const handleDrop = useCallback(async (e: React.DragEvent) => {
    e.preventDefault()
    const files = Array.from(e.dataTransfer.files)
    for (const file of files) {
      const path = (file as any).path
      if (path) await handleImportFile(path)
    }
  }, [books])

  const handleExportData = async () => {
    const data = exportData()
    const ok = await window.electronAPI.exportFile(data, `ebook-backup-${new Date().toISOString().slice(0, 10)}.json`)
    if (ok) alert(t('bookshelf.exportSuccess'))
  }

  const handleImportData = async () => {
    const json = await window.electronAPI.importFile()
    if (json && importData(json)) alert(t('bookshelf.importSuccess'))
    else alert(t('bookshelf.importInvalid'))
  }

  const handleAddCategory = () => {
    if (!newCategoryName.trim()) return
    addCategory({
      id: crypto.randomUUID(),
      name: newCategoryName.trim(),
      color: COLORS[categories.length % COLORS.length],
    })
    setNewCategoryName('')
  }

  const statusLabel = (s?: ReadingStatus): string =>
    s === 'reading' ? t('bookshelf.reading') : s === 'finished' ? t('bookshelf.finished') : t('bookshelf.unread')

  const sortLabels: Record<SortOption['field'], string> = {
    title: t('bookshelf.sortTitle'), author: t('bookshelf.sortAuthor'),
    addedDate: t('bookshelf.sortAdded'), lastReadDate: t('bookshelf.sortRecent'),
  }

  const renderFormatIcon = (book: Book) => {
    const cls = 'mx-auto mb-2'
    switch (book.format) {
      case BookFormat.MD:   return <FileCode size={48} className={`${cls} text-purple-400`} />
      case BookFormat.TXT:  return <FileText size={48} className={`${cls} text-blue-400`} />
      case BookFormat.PDF:  return <FileText size={48} className={`${cls} text-red-400`} />
      case BookFormat.DOCX: return <FileText size={48} className={`${cls} text-blue-500`} />
      case BookFormat.FB2:  return <BookIcon size={48} className={`${cls} text-green-400`} />
      case BookFormat.AZW3: return <BookIcon size={48} className={`${cls} text-amber-500`} />
      case BookFormat.CBZ:
      case BookFormat.CBR:  return <FileImage size={48} className={`${cls} text-orange-400`} />
      default: return null
    }
  }

  const renderBookCard = (book: Book) => (
    <div
      key={book.id}
      className="group relative bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-md transition overflow-hidden cursor-pointer"
      onClick={() => onBookClick(book)}
    >
      <div className="aspect-[3/4] bg-gray-100 flex items-center justify-center relative">
        {book.coverImage ? (
          <img src={book.coverImage} alt={book.title} className="w-full h-full object-cover" />
        ) : renderFormatIcon(book) ? (
          <div className="text-center p-4">
            {renderFormatIcon(book)}
            <div className="text-lg font-semibold text-gray-600">{book.format.toUpperCase()}</div>
          </div>
        ) : (
          <div className="text-center p-4">
            <div className="text-4xl font-bold text-gray-300 mb-2">{book.title.charAt(0)}</div>
          </div>
        )}
        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
          <button className="bg-white text-black px-4 py-1 rounded-full font-medium shadow-lg hover:scale-105 transition">
            {t('bookshelf.readNow')}
          </button>
        </div>
        {book.status && book.status !== 'unread' && (
          <div className={`absolute top-2 left-2 px-2 py-0.5 rounded text-xs text-white ${
            book.status === 'reading' ? 'bg-blue-500' : 'bg-green-500'
          }`}>
            {statusLabel(book.status)}
          </div>
        )}
      </div>
      <div className="p-3">
        <h3 className="font-semibold text-gray-800 truncate" title={book.title}>{book.title}</h3>
        <p className="text-xs text-gray-500 truncate mt-1" title={book.author}>{book.author}</p>
        {(book.lastReadCfi || (book.txtProgress && book.txtProgress.currentPage > 0)) && (
          <div className="text-xs text-blue-500 mt-2">{t('bookshelf.continueReading')}</div>
        )}
        {book.stats && (
          <div className="text-xs text-gray-400 mt-1 flex items-center gap-1">
            <Clock size={10} />
            {Math.round(book.stats.totalReadingTime)}{t('bookshelf.minutes')}
          </div>
        )}
        {book.categoryIds && book.categoryIds.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1">
            {book.categoryIds.map((cid) => {
              const cat = categories.find((c) => c.id === cid)
              return cat ? (
                <span key={cid} className="text-xs px-1.5 py-0.5 rounded" style={{ backgroundColor: cat.color + '20', color: cat.color }}>
                  {cat.name}
                </span>
              ) : null
            })}
          </div>
        )}
      </div>
      <button
        onClick={(e) => { e.stopPropagation(); removeBook(book.id) }}
        className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded hover:bg-red-600 transition shadow-sm z-10"
        title={t('bookshelf.remove')}
      >
        <Trash2 size={14} />
      </button>
      <div className="absolute top-2 right-12 flex gap-1 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          onClick={(e) => { e.stopPropagation(); setEditingBook(book); setEditTitle(book.title); setEditAuthor(book.author) }}
          className="p-1.5 bg-gray-500 text-white rounded hover:bg-gray-600"
          title={t('bookshelf.editMetadata')}
        >
          <Edit3 size={14} />
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation()
            const next = book.status === 'reading' ? 'finished' : book.status === 'finished' ? 'unread' : 'reading'
            updateBookStatus(book.id, next as ReadingStatus)
          }}
          className={`p-1.5 text-white rounded ${book.status === 'finished' ? 'bg-green-500' : book.status === 'reading' ? 'bg-blue-500' : 'bg-gray-400'} hover:opacity-80`}
          title={t('bookshelf.switchStatus')}
        >
          <Check size={14} />
        </button>
        {categoryFilter !== 'all' && (
          <button
            onClick={(e) => { e.stopPropagation(); assignBookToCategory(book.id, categoryFilter) }}
            className="p-1.5 bg-yellow-500 text-white rounded hover:bg-yellow-600"
            title={t('bookshelf.addToCategory')}
          >
            <FolderPlus size={14} />
          </button>
        )}
      </div>
    </div>
  )

  const renderListItem = (book: Book) => (
    <div
      key={book.id}
      className="flex items-center gap-4 bg-white border border-gray-200 rounded-lg p-3 shadow-sm hover:shadow-md transition cursor-pointer"
      onClick={() => onBookClick(book)}
    >
      <div className="w-12 h-16 bg-gray-100 rounded flex items-center justify-center flex-shrink-0 overflow-hidden">
        {book.coverImage ? (
          <img src={book.coverImage} alt="" className="w-full h-full object-cover" />
        ) : (
          <span className="text-lg font-bold text-gray-300">{book.title.charAt(0)}</span>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <h3 className="font-semibold text-gray-800 truncate">{book.title}</h3>
        <p className="text-xs text-gray-500 truncate">{book.author}</p>
      </div>
      <div className="text-xs text-gray-400">{book.format.toUpperCase()}</div>
      <div className="text-xs text-gray-500">{statusLabel(book.status)}</div>
      {(book.lastReadCfi || (book.txtProgress && book.txtProgress.currentPage > 0)) && (
        <span className="text-xs text-blue-500">{t('bookshelf.reading')}</span>
      )}
      <button
        onClick={(e) => { e.stopPropagation(); removeBook(book.id) }}
        className="p-1.5 text-red-500 hover:bg-red-50 rounded"
      >
        <Trash2 size={14} />
      </button>
    </div>
  )

  return (
    <div className="p-8" onDragOver={(e) => e.preventDefault()} onDrop={handleDrop}>
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">{t('bookshelf.title')}</h1>
        <div className="flex items-center gap-2">
          <button onClick={() => {
            const nextLang = i18n.language === 'zh' ? 'en' : 'zh'
            i18n.changeLanguage(nextLang)
          }}
            className="flex items-center gap-1 border rounded-lg px-3 py-2 text-sm bg-white hover:bg-gray-50"
            title="Switch Language">
            <Globe size={16} />{i18n.language === 'zh' ? 'EN' : '中'}
          </button>
          <button onClick={handleImport}
            className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition">
            <PlusCircle size={20} />{t('bookshelf.import')}
          </button>
          <button onClick={handleMultiImport}
            className="flex items-center gap-2 bg-green-600 text-white px-3 py-2 rounded-md hover:bg-green-700 transition text-sm">
            <FolderOpen size={18} />{t('bookshelf.batchImport')}
          </button>
          <button onClick={() => setShowOpdsModal(true)}
            className="flex items-center gap-2 bg-purple-600 text-white px-3 py-2 rounded-md hover:bg-purple-700 transition text-sm">
            <Library size={18} />{t('bookshelf.opds')}
          </button>
        </div>
      </div>

      {/* Toolbar: Search, Filters, Sort, View */}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <div className="flex items-center gap-2 bg-white border rounded-lg px-3 py-2 flex-1 min-w-[200px] max-w-sm">
          <Search size={16} className="text-gray-400" />
          <input
            type="text" placeholder={t('bookshelf.search')}
            value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1 outline-none text-sm bg-transparent"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery('')} className="text-gray-400 hover:text-gray-600">
              <X size={16} />
            </button>
          )}
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as ReadingStatus | 'all')}
          className="border rounded-lg px-3 py-2 text-sm bg-white"
        >
          <option value="all">{t('bookshelf.allStatus')}</option>
          <option value="unread">{t('bookshelf.unread')}</option>
          <option value="reading">{t('bookshelf.reading')}</option>
          <option value="finished">{t('bookshelf.finished')}</option>
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="border rounded-lg px-3 py-2 text-sm bg-white"
        >
          <option value="all">{t('bookshelf.allCategories')}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>

        {categoryFilter !== 'all' && (
          <button onClick={() => { setShowCategoryMenu(true) }}
            className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800">
            <Tag size={14} />{t('bookshelf.manageCategories')}
          </button>
        )}

        <div className="relative">
          <button onClick={() => setShowSortMenu(!showSortMenu)}
            className="flex items-center gap-1 border rounded-lg px-3 py-2 text-sm bg-white hover:bg-gray-50">
            <SlidersHorizontal size={14} />
            {sortLabels[sortOption.field]} {sortOption.direction === 'asc' ? '↑' : '↓'}
          </button>
          {showSortMenu && (
            <div className="absolute right-0 top-full mt-1 bg-white border rounded-lg shadow-lg z-20 py-1 w-44"
              onMouseLeave={() => setShowSortMenu(false)}>
              {(Object.keys(sortLabels) as SortOption['field'][]).map((field) => (
                <div key={field} className="px-3 py-1.5 hover:bg-gray-50 cursor-pointer text-sm flex justify-between items-center"
                  onClick={() => {
                    if (sortOption.field === field) {
                      setSortOption({ field, direction: sortOption.direction === 'asc' ? 'desc' : 'asc' })
                    } else {
                      setSortOption({ field, direction: 'asc' })
                    }
                    setShowSortMenu(false)
                  }}>
                  <span>{sortLabels[field]}</span>
                  {sortOption.field === field && (
                    <span className="text-blue-500">{sortOption.direction === 'asc' ? '↑' : '↓'}</span>
                  )}
                </div>
              ))}
              <hr className="my-1" />
              <div className="px-3 py-1.5 hover:bg-gray-50 cursor-pointer text-sm flex items-center gap-2"
                onClick={() => { setShowSortMenu(false); setShowStatsModal(true) }}>
                <BarChart3 size={14} />{t('bookshelf.readingStats')}
              </div>
            </div>
          )}
        </div>

        <div className="flex border rounded-lg overflow-hidden">
          <button onClick={() => setViewMode('grid')}
            className={`p-2 ${viewMode === 'grid' ? 'bg-blue-500 text-white' : 'bg-white hover:bg-gray-50'}`}>
            <Grid3X3 size={16} />
          </button>
          <button onClick={() => setViewMode('list')}
            className={`p-2 ${viewMode === 'list' ? 'bg-blue-500 text-white' : 'bg-white hover:bg-gray-50'}`}>
            <List size={16} />
          </button>
        </div>

        <button onClick={handleExportData} className="p-2 border rounded-lg bg-white hover:bg-gray-50" title="导出数据">
          <Download size={16} />
        </button>
        <button onClick={handleImportData} className="p-2 border rounded-lg bg-white hover:bg-gray-50" title="导入数据">
          <Upload size={16} />
        </button>
      </div>

      {/* Book Grid / List */}
      {displayBooks.length === 0 ? (
        <div className="text-center text-gray-500 mt-20">
          <BookIcon size={48} className="mx-auto text-gray-300 mb-4" />
          <p>{t('bookshelf.empty')}</p>
          <p className="text-xs mt-2 text-gray-400">{t('bookshelf.supporting')}</p>
          <p className="text-xs mt-1 text-gray-400">{t('bookshelf.dragHint')}</p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
          {displayBooks.map(renderBookCard)}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {displayBooks.map(renderListItem)}
        </div>
      )}

      {/* Category Management Modal */}
      {showCategoryMenu && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50" onClick={() => setShowCategoryMenu(false)}>
          <div className="bg-white rounded-lg p-6 w-80 max-h-96 overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-4">{t('bookshelf.manageCategories')}</h2>
            <div className="flex gap-2 mb-3">
              <input type="text" placeholder={t('bookshelf.newCategory')} value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddCategory()}
                className="flex-1 border rounded px-2 py-1 text-sm" />
              <button onClick={handleAddCategory} className="bg-blue-500 text-white px-3 py-1 rounded text-sm">{t('bookshelf.add')}</button>
            </div>
            <div className="space-y-2">
              {categories.map((cat) => (
                <div key={cat.id} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: cat.color }}></span>
                    <span className="text-sm">{cat.name}</span>
                  </div>
                  <button onClick={() => removeCategory(cat.id)} className="text-red-500 hover:text-red-700">
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
            <button onClick={() => setShowCategoryMenu(false)}
              className="mt-4 w-full bg-gray-200 py-1.5 rounded text-sm hover:bg-gray-300">{t('bookshelf.close')}</button>
          </div>
        </div>
      )}

      {/* Edit Metadata Modal */}
      {editingBook && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50" onClick={() => setEditingBook(null)}>
          <div className="bg-white rounded-lg p-6 w-80" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-4">{t('bookshelf.editMetadata')}</h2>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-gray-500 block mb-1">{t('bookshelf.title2')}</label>
                <input type="text" value={editTitle} onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full border rounded px-2 py-1 text-sm" />
              </div>
              <div>
                <label className="text-xs text-gray-500 block mb-1">{t('bookshelf.author')}</label>
                <input type="text" value={editAuthor} onChange={(e) => setEditAuthor(e.target.value)}
                  className="w-full border rounded px-2 py-1 text-sm" />
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <button onClick={() => { updateBookMetadata(editingBook.id, editTitle, editAuthor); setEditingBook(null) }}
                className="flex-1 bg-blue-500 text-white py-1.5 rounded text-sm hover:bg-blue-600">{t('bookshelf.save')}</button>
              <button onClick={() => setEditingBook(null)}
                className="flex-1 bg-gray-200 py-1.5 rounded text-sm hover:bg-gray-300">{t('bookshelf.cancel')}</button>
            </div>
          </div>
        </div>
      )}

      <OpdsBrowser
        isOpen={showOpdsModal}
        onClose={() => setShowOpdsModal(false)}
        onImportPath={(filePath) => {
          handleImportFile(filePath)
          setShowOpdsModal(false)
        }}
      />
      <StatsView isOpen={showStatsModal} onClose={() => setShowStatsModal(false)} />
    </div>
  )
}
