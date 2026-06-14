import { useTranslation } from 'react-i18next'
import { Trash2, Search, MessageSquare, Regex, Clock, X, Download } from 'lucide-react'
import type { Annotation } from '../types'

export type SidebarTab = 'TOC' | 'BOOKMARK' | 'SEARCH' | 'ANNOTATIONS'

export interface TocItem {
  id: string
  label: string
  href?: string
  subitems?: TocItem[]
}

export interface SearchResult {
  id: string
  label: string
  excerpt: string
  location?: string
}

interface ReaderSidebarProps {
  isOpen: boolean
  activeTab: SidebarTab
  isDark: boolean
  toc: TocItem[]
  bookmarks: { id: string; label: string; text: string; location: string; time: number }[]
  searchQuery: string
  searchResults: SearchResult[]
  isSearching: boolean
  annotations: Annotation[]
  useRegex: boolean
  searchHistory: string[]
  onTabChange: (tab: SidebarTab) => void
  onTocClick: (item: TocItem) => void
  onBookmarkClick: (bookmark: { id: string; location: string }) => void
  onRemoveBookmark: (id: string) => void
  onSearchChange: (query: string) => void
  onSearch: () => void
  onSearchResultClick: (result: SearchResult) => void
  onToggleRegex: () => void
  onClearHistory: () => void
  onHistoryClick: (query: string) => void
  onAnnotationClick: (cfi: string) => void
  onRemoveAnnotation: (id: string) => void
  onExportAnnotations: () => void
  onClose: () => void
}

export function ReaderSidebar({
  isOpen,
  activeTab,
  isDark,
  toc,
  bookmarks,
  searchQuery,
  searchResults,
  isSearching,
  annotations,
  useRegex,
  searchHistory,
  onTabChange,
  onTocClick,
  onBookmarkClick,
  onRemoveBookmark,
  onSearchChange,
  onSearch,
  onSearchResultClick,
  onToggleRegex,
  onClearHistory,
  onHistoryClick,
  onAnnotationClick,
  onRemoveAnnotation,
  onExportAnnotations,
  onClose,
}: ReaderSidebarProps) {
  const { t } = useTranslation()
  const renderToc = (items: TocItem[], depth = 0) => {
    return items.map((item, index) => (
      <div key={`${item.id}-${index}`}>
        <button
          className={`w-full text-left py-2 px-4 hover:bg-black/5 transition text-sm ${
            depth > 0 ? 'opacity-80' : 'font-medium'
          }`}
          style={{ paddingLeft: `${depth * 1 + 1}rem` }}
          onClick={() => onTocClick(item)}
        >
          {item.label}
        </button>
        {item.subitems && item.subitems.length > 0 && renderToc(item.subitems, depth + 1)}
      </div>
    ))
  }

  // 高亮搜索关键词
  function highlightText(text: string, query: string, dark: boolean): React.ReactNode {
    if (!query || !text) return text
    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const parts = text.split(new RegExp(`(${escaped})`, 'gi'))
    if (parts.length <= 1) return text
    return parts.map((part, i) =>
      part.toLowerCase() === query.toLowerCase()
        ? <span key={i} className={`${dark ? 'bg-yellow-500/40 text-yellow-100' : 'bg-yellow-200 text-yellow-900'} rounded px-0.5 font-medium`}>{part}</span>
        : part
    )
  }

  return (
    <>
      <div
        className={`absolute lg:relative z-40 h-full w-72 lg:w-80 shadow-2xl lg:shadow-none border-r transition-transform duration-300 flex flex-col ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:-translate-x-full lg:hidden'
        } ${isDark ? 'bg-[#222222] border-gray-800' : 'bg-[#FAF9F8] border-gray-200'}`}
      >
        <div className={`flex items-center border-b font-medium ${isDark ? 'border-gray-700' : 'border-gray-200'}`}>
        <button
          onClick={onClose}
          className={`p-3 hover:bg-black/5 transition ${isDark ? 'text-gray-400 hover:text-white' : 'text-gray-500 hover:text-black'}`}
          title="关闭侧栏"
        >
          <X size={18} />
        </button>
        <div className="flex flex-1 text-sm text-center">
          <button
            onClick={() => onTabChange('TOC')}
            className={`flex-1 py-3 transition ${
              activeTab === 'TOC'
                ? isDark
                  ? 'text-white border-b-2 border-white'
                  : 'text-black border-b-2 border-black'
                : 'opacity-50'
            }`}
          >
            {t('reader.toc')}
          </button>
          <button
            onClick={() => onTabChange('BOOKMARK')}
            className={`flex-1 py-3 transition flex justify-center items-center gap-1 ${
              activeTab === 'BOOKMARK'
                ? isDark
                  ? 'text-white border-b-2 border-white'
                  : 'text-black border-b-2 border-black'
                : 'opacity-50'
            }`}
          >
            {t('reader.bookmarks')}({bookmarks.length})
          </button>
          <button
            onClick={() => onTabChange('SEARCH')}
            className={`flex-1 py-3 transition ${
              activeTab === 'SEARCH'
                ? isDark
                  ? 'text-white border-b-2 border-white'
                  : 'text-black border-b-2 border-black'
                : 'opacity-50'
            }`}
          >
            {t('reader.search')}
          </button>
          <button
            onClick={() => onTabChange('ANNOTATIONS')}
            className={`flex-1 py-3 transition flex justify-center items-center gap-1 ${
              activeTab === 'ANNOTATIONS'
                ? isDark
                  ? 'text-white border-b-2 border-white'
                  : 'text-black border-b-2 border-black'
                : 'opacity-50'
            }`}
          >
            {t('reader.annotations')}({annotations.length})
          </button>
        </div>
        </div>

        <div className="flex-1 overflow-y-auto scrollbar-thin scrollbar-thumb-gray-400">
          {activeTab === 'TOC' && (
            <div className="py-2">
              {toc.length > 0 ? (
                renderToc(toc)
              ) : (
                <p className="p-4 text-sm opacity-50 text-center">{t('reader.noToc')}</p>
              )}
            </div>
          )}

          {activeTab === 'BOOKMARK' && (
            <div className="p-4 flex flex-col gap-3">
              {bookmarks.length === 0 ? (
                <p className="text-sm opacity-50 text-center mt-10">{t('reader.noBookmarks')}</p>
              ) : (
                bookmarks
                  .sort((a, b) => b.time - a.time)
                  .map((bm) => (
                    <div
                      key={bm.id}
                      className={`p-3 rounded-lg border group relative ${
                        isDark ? 'bg-[#333] border-gray-700' : 'bg-white border-gray-200 shadow-sm'
                      }`}
                    >
                      <div
                        className="cursor-pointer"
                        onClick={() => onBookmarkClick({ id: bm.id, location: bm.location })}
                      >
                        <p className="text-xs opacity-70 mb-1">
                          {bm.label} • {new Date(bm.time).toLocaleDateString()}
                        </p>
                        <p className="text-sm line-clamp-3">{bm.text}</p>
                      </div>
                      <button
                        onClick={() => onRemoveBookmark(bm.id)}
                        className="absolute top-2 right-2 p-1.5 opacity-0 group-hover:opacity-100 bg-red-100 text-red-600 rounded-full hover:bg-red-200 transition"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))
              )}
            </div>
          )}

          {activeTab === 'SEARCH' && (
            <div className="p-4 flex flex-col h-full">
              <div className="flex gap-2 mb-3">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && onSearch()}
                  placeholder={useRegex ? '输入正则表达式...' : '输入关键词...'}
                  className={`flex-1 w-full p-2 text-sm rounded border focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                    isDark ? 'bg-[#333] border-gray-700' : 'bg-white border-gray-300'
                  }`}
                />
                <button
                  onClick={onToggleRegex}
                  className={`p-2 rounded border transition ${
                    useRegex
                      ? 'bg-blue-500 text-white border-blue-500'
                      : isDark ? 'border-gray-600 hover:bg-gray-600' : 'border-gray-200 hover:bg-gray-50'
                  }`}
                  title="正则表达式"
                >
                  <Regex size={16} />
                </button>
                <button
                  onClick={onSearch}
                  disabled={isSearching || !searchQuery.trim()}
                  className={`px-3 rounded text-white flex items-center justify-center transition ${
                    isSearching ? 'bg-gray-400' : 'bg-blue-500 hover:bg-blue-600'
                  }`}
                >
                  <Search size={16} />
                </button>
              </div>

              {searchHistory.length > 0 && !searchResults.length && !isSearching && (
                <div className="mb-3">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs opacity-50 flex items-center gap-1"><Clock size={12} />{t('reader.searchHistory')}</span>
                    <button onClick={onClearHistory} className="text-xs opacity-40 hover:opacity-80 transition">{t('reader.clear')}</button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {searchHistory.slice(0, 8).map((h, i) => (
                      <button
                        key={i}
                        onClick={() => onHistoryClick(h)}
                        className={`text-xs px-2 py-0.5 rounded-full transition ${
                          isDark ? 'bg-[#333] hover:bg-[#444]' : 'bg-gray-100 hover:bg-gray-200'
                        }`}
                      >
                        {h}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex-1">
                {isSearching ? (
                  <p className="text-sm opacity-60 text-center mt-10">{t('reader.searching')}</p>
                ) : searchResults.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    <p className="text-xs opacity-60 mb-2">{t('reader.foundResults', { count: searchResults.length })}</p>
                    {searchResults.map((res, idx) => (
                      <div
                        key={idx}
                        onClick={() => onSearchResultClick(res)}
                        className={`p-2 rounded cursor-pointer transition ${
                          isDark ? 'hover:bg-[#333]' : 'hover:bg-black/5'
                        }`}
                      >
                        <p className="text-xs opacity-50 mb-0.5">{res.label}</p>
                        <p className="text-sm opacity-90 line-clamp-3">
                          {highlightText(res.excerpt, searchQuery, isDark)}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : searchQuery && !isSearching ? (
                  <p className="text-sm opacity-60 text-center mt-10">{t('reader.noResults')}</p>
                ) : null}
              </div>
            </div>
          )}

          {activeTab === 'ANNOTATIONS' && (
            <div className="p-4 flex flex-col gap-3">
              {annotations.length > 0 && (
                <button
                  onClick={onExportAnnotations}
                  className={`flex items-center justify-center gap-1 text-xs p-1.5 rounded border transition ${
                    isDark ? 'border-gray-600 hover:bg-[#333]' : 'border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  <Download size={14} />{t('reader.exportAnnotations')}
                </button>
              )}
              {annotations.length === 0 ? (
                <p className="text-sm opacity-50 text-center mt-10">{t('reader.noAnnotations')}</p>
              ) : (
                annotations
                  .sort((a, b) => b.time - a.time)
                  .map((a) => (
                    <div
                      key={a.id}
                      className={`p-3 rounded-lg border group relative cursor-pointer ${
                        isDark ? 'bg-[#333] border-gray-700 hover:bg-[#3a3a3a]' : 'bg-white border-gray-200 shadow-sm hover:bg-gray-50'
                      }`}
                      onClick={() => onAnnotationClick(a.cfi)}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        {a.type === 'highlight' && (
                          <div className="w-3 h-3 rounded" style={{ backgroundColor: a.color || '#fef08a' }} />
                        )}
                        {a.type === 'underline' && (
                          <div className="w-3 h-0.5 rounded" style={{ backgroundColor: a.color || '#eab308' }} />
                        )}
                        <span className="text-xs opacity-60">
                          {a.type === 'highlight' ? '高亮' : a.type === 'underline' ? '下划线' : '笔记'}
                        </span>
                        <span className="text-xs opacity-40">
                          {new Date(a.time).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-sm line-clamp-3">{a.text}</p>
                      {a.note && (
                        <div className={`mt-2 p-2 rounded text-xs ${
                          isDark ? 'bg-[#2a2a2a]' : 'bg-gray-50'
                        }`}>
                          <MessageSquare size={12} className="inline mr-1 opacity-50" />
                          {a.note}
                        </div>
                      )}
                      <button
                        onClick={(e) => { e.stopPropagation(); onRemoveAnnotation(a.id) }}
                        className="absolute top-2 right-2 p-1.5 opacity-0 group-hover:opacity-100 bg-red-100 text-red-600 rounded-full hover:bg-red-200 transition"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))
              )}
            </div>
          )}
        </div>
      </div>

      {isOpen && (
        <div
          className="absolute inset-0 bg-black/20 z-30 lg:hidden"
          onClick={onClose}
        />
      )}
    </>
  )
}