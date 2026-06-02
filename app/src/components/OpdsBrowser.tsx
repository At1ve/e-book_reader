import { useState, useCallback, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { fetchOpdsFeed, findAcquisitionEntries, getFeedLink } from '../utils/opds'
import type { OpdsEntry, OpdsFeed, OpdsLink } from '../utils/opds'
import {
  Globe, Server, Download, Loader2, AlertCircle, ChevronLeft,
  Trash2, BookOpen, X, Plus, Wifi,
} from 'lucide-react'

const SERVERS_KEY = 'anx-opds-servers'

interface SavedServer {
  id: string
  name: string
  url: string
}

function loadServers(): SavedServer[] {
  try {
    const raw = localStorage.getItem(SERVERS_KEY)
    if (raw) return JSON.parse(raw)
  } catch {}
  return []
}

function saveServers(servers: SavedServer[]) {
  try {
    localStorage.setItem(SERVERS_KEY, JSON.stringify(servers))
  } catch {}
}

export function OpdsBrowser({
  isOpen,
  onClose,
  onImportPath,
}: {
  isOpen: boolean
  onClose: () => void
  onImportPath: (filePath: string) => void
}) {
  const { t } = useTranslation()
  const [url, setUrl] = useState('')
  const [savedServers, setSavedServers] = useState<SavedServer[]>(loadServers)
  const [feed, setFeed] = useState<OpdsFeed | null>(null)
  const [serverTitle, setServerTitle] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [connectedUrl, setConnectedUrl] = useState('')
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [navigationStack, setNavigationStack] = useState<{ url: string; title: string }[]>([])
  const [newServerName, setNewServerName] = useState('')

  useEffect(() => {
    if (!isOpen) return
    setSavedServers(loadServers())
  }, [isOpen])

  const connect = useCallback(async (feedUrl: string) => {
    setLoading(true)
    setError('')
    setFeed(null)
    try {
      const result = await fetchOpdsFeed(feedUrl)
      setFeed(result)
      setServerTitle(result.title)
      setConnectedUrl(feedUrl)
      setNavigationStack([])
    } catch {
      setError(t('opds.connectError'))
    } finally {
      setLoading(false)
    }
  }, [t])

  const navigate = useCallback(async (linkUrl: string, linkTitle: string) => {
    setLoading(true)
    setError('')
    try {
      const result = await fetchOpdsFeed(linkUrl)
      setFeed(result)
      setServerTitle(linkTitle || result.title)
      setConnectedUrl(linkUrl)
    } catch {
      setError(t('opds.connectError'))
    } finally {
      setLoading(false)
    }
  }, [t])

  const goBack = useCallback(() => {
    if (navigationStack.length === 0) return
    const prev = navigationStack[navigationStack.length - 1]
    setNavigationStack((s) => s.slice(0, -1))
    navigate(prev.url, prev.title)
  }, [navigationStack, navigate])

  const handleNavigateLink = useCallback((link: OpdsLink) => {
    setNavigationStack((s) => [...s, { url: connectedUrl, title: serverTitle }])
    navigate(link.href, link.title || '')
  }, [connectedUrl, serverTitle, navigate])

  const handleDownload = useCallback(async (entry: OpdsEntry) => {
    setDownloadingId(entry.id)
    try {
      const ext = entry.format !== 'unknown' ? entry.format : 'epub'
      const defaultName = `${entry.title || 'book'}.${ext}`
      const savedPath = await window.electronAPI.downloadOpdsBook(entry.downloadUrl, defaultName)
      if (savedPath) {
        onImportPath(savedPath)
      }
    } catch {
      console.error('OPDS download failed')
    } finally {
      setDownloadingId(null)
    }
  }, [onImportPath])

  const handleSaveServer = useCallback(() => {
    const name = newServerName.trim() || connectedUrl || url
    const serverUrl = connectedUrl || url
    if (!serverUrl) return
    const newServer: SavedServer = { id: crypto.randomUUID(), name, url: serverUrl }
    const updated = [...savedServers, newServer]
    setSavedServers(updated)
    saveServers(updated)
    setNewServerName('')
  }, [newServerName, connectedUrl, url, savedServers])

  const handleRemoveServer = useCallback((id: string) => {
    const updated = savedServers.filter((s) => s.id !== id)
    setSavedServers(updated)
    saveServers(updated)
  }, [savedServers])

  const handleConnectSaved = useCallback((server: SavedServer) => {
    setUrl(server.url)
    connect(server.url)
  }, [connect])

  const acquisitionEntries = feed ? findAcquisitionEntries(feed.entries) : []
  const navLinks = feed ? feed.links.filter((l) => {
    const rel = l.rel || ''
    return rel.includes('subsection') || rel.includes('navigation') || rel.includes('facet')
  }) : []

  if (!isOpen) return null

  const formatLabel = (fmt: string) => fmt.toUpperCase()

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50" onClick={onClose}>
      <div
        className="bg-white rounded-lg w-[900px] max-h-[85vh] flex flex-col shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <div className="flex items-center gap-2">
            <Globe size={20} className="text-blue-500" />
            <h2 className="text-lg font-bold">{t('opds.title')}</h2>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded">
            <X size={20} />
          </button>
        </div>

        {/* URL Bar */}
        <div className="px-6 py-3 border-b bg-gray-50">
          <div className="flex gap-2">
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && connect(url)}
              placeholder={t('opds.urlPlaceholder')}
              className="flex-1 border rounded px-3 py-2 text-sm outline-none focus:border-blue-500"
            />
            <button
              onClick={() => connect(url)}
              disabled={loading || !url.trim()}
              className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700 disabled:opacity-50 flex items-center gap-1"
            >
              {loading ? <Loader2 size={14} className="animate-spin" /> : <Wifi size={14} />}
              {t('opds.connect')}
            </button>
            {connectedUrl && (
              <button
                onClick={handleSaveServer}
                className="border px-3 py-2 rounded text-sm hover:bg-gray-100 flex items-center gap-1"
                title={t('opds.saveServer')}
              >
                <Plus size={14} />
              </button>
            )}
          </div>
          {connectedUrl && (
            <div className="text-xs text-gray-400 mt-1.5 flex items-center gap-1">
              <Wifi size={10} className="text-green-500" />
              {connectedUrl}
            </div>
          )}
        </div>

        <div className="flex flex-1 min-h-0">
          {/* Left sidebar: saved servers */}
          {savedServers.length > 0 && (
            <div className="w-56 border-r p-3 overflow-y-auto flex-shrink-0">
              <h3 className="text-xs font-semibold text-gray-400 uppercase mb-2">{t('opds.savedServers')}</h3>
              <div className="space-y-1">
                {savedServers.map((s) => (
                  <div
                    key={s.id}
                    className={`group flex items-center justify-between px-2 py-1.5 rounded text-sm cursor-pointer hover:bg-gray-100 ${
                      s.url === connectedUrl ? 'bg-blue-50 text-blue-700' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0" onClick={() => handleConnectSaved(s)}>
                      <Server size={14} className="flex-shrink-0" />
                      <span className="truncate">{s.name}</span>
                    </div>
                    <button
                      onClick={() => handleRemoveServer(s.id)}
                      className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-red-500 flex-shrink-0"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Main content */}
          <div className="flex-1 overflow-y-auto">
            {/* Error state */}
            {error && (
              <div className="flex items-center gap-2 m-4 p-3 bg-red-50 border border-red-200 rounded text-red-700 text-sm">
                <AlertCircle size={16} />
                {error}
              </div>
            )}

            {/* Loading state */}
            {loading && (
              <div className="flex items-center justify-center py-20 text-gray-400">
                <Loader2 size={32} className="animate-spin mr-3" />
                {t('opds.loading')}
              </div>
            )}

            {/* Feed content */}
            {!loading && feed && (
              <div className="p-4">
                {/* Breadcrumb + navigation bar */}
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    {navigationStack.length > 0 && (
                      <button onClick={goBack} className="p-1 hover:bg-gray-100 rounded">
                        <ChevronLeft size={18} />
                      </button>
                    )}
                    <h3 className="font-semibold text-gray-800">{serverTitle}</h3>
                    {feed.entries.length > 0 && (
                      <span className="text-xs text-gray-400">({feed.entries.length})</span>
                    )}
                  </div>
                </div>

                {/* Navigation links (sub-catalogs) */}
                {navLinks.length > 0 && (
                  <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 mb-6">
                    {navLinks.map((link, i) => (
                      <button
                        key={i}
                        onClick={() => handleNavigateLink(link)}
                        className="flex flex-col items-center gap-2 p-4 border rounded-lg hover:bg-gray-50 transition text-center"
                      >
                        <BookOpen size={28} className="text-blue-400" />
                        <span className="text-xs text-gray-700 line-clamp-2">{link.title || t('opds.catalog')}</span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Acquisition entries grid */}
                {acquisitionEntries.length > 0 && navLinks.length > 0 && (
                  <h4 className="text-sm font-semibold text-gray-500 mb-3">{t('opds.books')}</h4>
                )}
                {acquisitionEntries.length > 0 ? (
                  <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                    {acquisitionEntries.map((entry) => (
                      <div
                        key={entry.id}
                        className="border rounded-lg overflow-hidden hover:shadow-md transition group"
                      >
                        {/* Cover */}
                        <div className="aspect-[3/4] bg-gray-100 flex items-center justify-center relative">
                          {entry.thumbnailUrl || entry.coverUrl ? (
                            <img
                              src={entry.thumbnailUrl || entry.coverUrl}
                              alt={entry.title}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                (e.target as HTMLImageElement).style.display = 'none'
                              }}
                            />
                          ) : (
                            <BookOpen size={36} className="text-gray-300" />
                          )}
                          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center">
                            <button
                              onClick={() => handleDownload(entry)}
                              disabled={downloadingId === entry.id}
                              className="opacity-0 group-hover:opacity-100 bg-white text-black px-3 py-1.5 rounded-full text-sm font-medium hover:scale-105 transition flex items-center gap-1"
                            >
                              {downloadingId === entry.id ? (
                                <Loader2 size={14} className="animate-spin" />
                              ) : (
                                <Download size={14} />
                              )}
                              {t('opds.download')}
                            </button>
                          </div>
                          <span className="absolute top-2 right-2 px-1.5 py-0.5 bg-black/60 text-white text-xs rounded">
                            {formatLabel(entry.format)}
                          </span>
                        </div>
                        {/* Info */}
                        <div className="p-2">
                          <div className="text-sm font-medium text-gray-800 truncate" title={entry.title}>
                            {entry.title}
                          </div>
                          <div className="text-xs text-gray-500 truncate" title={entry.author}>
                            {entry.author}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  !loading && feed.entries.length === 0 && (
                    <div className="text-center text-gray-400 py-12">
                      <BookOpen size={48} className="mx-auto mb-3 text-gray-200" />
                      <p>{t('opds.emptyFeed')}</p>
                    </div>
                  )
                )}
              </div>
            )}

            {/* Empty state */}
            {!loading && !feed && !error && (
              <div className="text-center text-gray-400 py-16 px-8">
                <Globe size={48} className="mx-auto mb-4 text-gray-200" />
                <p className="font-medium mb-1">{t('opds.emptyTitle')}</p>
                <p className="text-sm">{t('opds.emptyHint')}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
