import { useState, useRef, useEffect, useCallback } from 'react'
import {
  X, Send, Bot, User, Settings, Loader2, Sparkles,
  Languages, BookOpen, PenLine, MessageSquare, Trash2, Plus,
  ChevronDown, SlidersHorizontal, PanelLeftOpen, PanelLeftClose,
} from 'lucide-react'
import {
  ensureDefaultProvider, loadAiConfig, streamAiResponse,
  buildMessagesForAction, getActionLabel, getTranslateTargetLang,
  setTranslateTargetLang, saveChatHistory,
  type AiProvider, type AiAction,
} from '../utils/aiClient'
import { AiSettingsPanel } from './AiSettingsPanel'

interface AiChatPanelProps {
  isOpen: boolean
  selectedText: string
  chapterText?: string
  surroundingContext?: string
  autoTranslate?: boolean
  isDark: boolean
  onClose: () => void
}

interface Message {
  role: 'user' | 'assistant'
  content: string
  action?: AiAction
}

interface Session {
  id: string
  title: string
  messages: Message[]
  sourceText: string    // 该会话关联的选中文本/章节
  timestamp: number
}

const ACTIONS: { id: AiAction; icon: React.ElementType; color: string }[] = [
  { id: 'translate', icon: Languages, color: 'text-green-500' },
  { id: 'explain', icon: BookOpen, color: 'text-blue-500' },
  { id: 'summarize', icon: PenLine, color: 'text-purple-500' },
  { id: 'continue', icon: Sparkles, color: 'text-orange-500' },
  { id: 'chat', icon: MessageSquare, color: 'text-pink-500' },
]

const SIZE_KEY = 'anx-ai-panel-size'
const SESSIONS_KEY = 'anx-ai-sessions'
const MIN_W = 600
const MIN_H = 400
const MAX_W = 2000
const MAX_H = 1600

function loadSize(): { w: number; h: number } {
  try {
    const raw = localStorage.getItem(SIZE_KEY)
    if (raw) return JSON.parse(raw)
  } catch {}
  return { w: 960, h: 720 }
}
function saveSize(w: number, h: number) {
  localStorage.setItem(SIZE_KEY, JSON.stringify({ w, h }))
}

function loadSessions(): Session[] {
  try {
    const raw = localStorage.getItem(SESSIONS_KEY)
    return raw ? JSON.parse(raw) : []
  } catch { return [] }
}
function saveSessions(sessions: Session[]) {
  localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions.slice(-50)))
}

export function AiChatPanel({ isOpen, selectedText, chapterText, surroundingContext, autoTranslate, isDark, onClose }: AiChatPanelProps) {
  const [sessions, setSessions] = useState<Session[]>(loadSessions)
  const [activeSessionId, setActiveSessionId] = useState<string>('')
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [streamingText, setStreamingText] = useState('')
  const [showAiSettings, setShowAiSettings] = useState(false)
  const [provider, setProvider] = useState<AiProvider | null>(null)
  const [allProviders, setAllProviders] = useState<AiProvider[]>([])
  const [targetLang, setTargetLang] = useState(getTranslateTargetLang)
  const [size, setSize] = useState(loadSize)
  const [resizing, setResizing] = useState(false)
  const [showParams, setShowParams] = useState(false)
  const [showModelPicker, setShowModelPicker] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const abortRef = useRef<AbortController | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const initializedRef = useRef(false)
  const sizeRef = useRef(size)
  const resizeStartRef = useRef({ x: 0, y: 0, w: 0, h: 0 })
  const autoTranslateRef = useRef(autoTranslate)
  autoTranslateRef.current = autoTranslate
  sizeRef.current = size

  // 当前会话的消息
  const activeSession = sessions.find(s => s.id === activeSessionId)
  const messages = activeSession?.messages ?? []

  // 自动滚动
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, streamingText])

  // 持久化会话
  useEffect(() => { saveSessions(sessions) }, [sessions])

  // 初始化（每次打开都新建会话，key 变化强制重新挂载）
  useEffect(() => {
    if (!isOpen || initializedRef.current) return
    initializedRef.current = true
    ensureDefaultProvider()
    const providers = loadAiConfig()
    setAllProviders(providers)
    const p = providers.find(pr => pr.enabled) ?? providers[0] ?? null
    setProvider(p)
    if (!p) { setShowAiSettings(true); return }
    // 创建新会话，携带当前选中文本/章节
    const srcText = selectedText || chapterText || ''
    createNewSession(srcText)
  }, [isOpen])

  // 创建新会话的工具函数
  const createNewSession = useCallback((src?: string) => {
    const id = `sess-${Date.now()}`
    const s = src ?? ''
    setSessions(prev => [{ id, title: s ? s.slice(0, 30) : '新对话', messages: [], sourceText: s, timestamp: Date.now() }, ...prev])
    setActiveSessionId(id)
    setStreamingText('')
  }, [])

  // 新建会话（不携带前一个会话的选中文本）
  const newSession = useCallback(() => {
    createNewSession('')
  }, [createNewSession])

  // 自动翻译：面板打开后自动执行翻译

  // 自动翻译：面板打开后自动执行翻译
  useEffect(() => {
    if (!isOpen || !selectedText || !provider || !autoTranslateRef.current) return
    const id = setTimeout(() => executeAction('translate'), 100)
    return () => clearTimeout(id)
  }, [isOpen, selectedText, provider])

  // 重置
  const resetUi = useCallback(() => {
    abortRef.current?.abort()
    setStreamingText('')
    setLoading(false)
    setShowAiSettings(false)
  }, [])

  useEffect(() => {
    if (!isOpen) resetUi()
  }, [isOpen, resetUi])

  // 切换模型
  const switchProvider = useCallback((id: string) => {
    const p = allProviders.find(pr => pr.id === id)
    if (p) {
      setProvider(p)
      const updated = allProviders.map(pr => ({ ...pr, enabled: pr.id === id }))
      setAllProviders(updated)
      try { localStorage.setItem('anx-ai-config', JSON.stringify(updated)) } catch {}
    }
  }, [allProviders])

  // 更新消息
  const updateMessages = useCallback((updater: (prev: Message[]) => Message[]) => {
    setSessions(prev => prev.map(s => s.id === activeSessionId ? { ...s, messages: updater(s.messages) } : s))
  }, [activeSessionId])

  // 执行 AI
  const executeAction = useCallback(async (action: AiAction, customQuestion?: string) => {
    if (!provider) { setShowAiSettings(true); return }
    abortRef.current?.abort()
    setLoading(true)
    setStreamingText('')

    const question = customQuestion || (action === 'chat' ? '请分析这段文本' : undefined)
    const msgList = buildMessagesForAction(action, selectedText, action === 'translate' ? targetLang : undefined, surroundingContext, question)
    const userLabel = action === 'chat' ? (customQuestion || '分析这段文本') : getActionLabel(action)
    const userMsg: Message = { role: 'user', content: userLabel, action }
    updateMessages(prev => [...prev, userMsg])

    const ctrl = new AbortController()
    abortRef.current = ctrl

    await streamAiResponse(provider, msgList, {
      onToken: (token) => setStreamingText(p => p + token),
      onDone: (full) => {
        updateMessages(prev => [...prev, { role: 'assistant', content: full }])
        setStreamingText('')
        setLoading(false)
        saveChatHistory({ role: 'user', content: userLabel, action, timestamp: Date.now() })
      },
      onError: (err) => {
        updateMessages(prev => [...prev, { role: 'assistant', content: `❌ ${err}` }])
        setLoading(false)
      },
    }, ctrl.signal)
  }, [provider, selectedText, targetLang, surroundingContext, updateMessages])

  // 针对整章执行操作（用于"总结本章"等）
  const executeChapterAction = useCallback(async (action: AiAction) => {
    if (!provider) { setShowAiSettings(true); return }
    const text = chapterText || selectedText
    if (!text) return
    abortRef.current?.abort()
    setLoading(true)
    setStreamingText('')
    const msgList = buildMessagesForAction(action, text, action === 'translate' ? targetLang : undefined, surroundingContext)
    const userLabel = getActionLabel(action) + '(本章)'
    updateMessages(prev => [...prev, { role: 'user', content: userLabel, action }])
    const ctrl = new AbortController()
    abortRef.current = ctrl
    await streamAiResponse(provider, msgList, {
      onToken: (token) => setStreamingText(p => p + token),
      onDone: (full) => { updateMessages(prev => [...prev, { role: 'assistant', content: full }]); setStreamingText(''); setLoading(false); saveChatHistory({ role: 'user', content: userLabel, action, timestamp: Date.now() }) },
      onError: (err) => { updateMessages(prev => [...prev, { role: 'assistant', content: `❌ ${err}` }]); setLoading(false) },
    }, ctrl.signal)
  }, [provider, selectedText, chapterText, targetLang, surroundingContext, updateMessages])

  const handleSend = useCallback(async () => {
    if (!input.trim() || loading || !provider) return
    const q = input.trim(); setInput('')
    await executeAction('chat', q)
  }, [input, loading, provider, executeAction])

  // 删除会话
  const deleteSession = useCallback((id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    setSessions(prev => {
      const filtered = prev.filter(s => s.id !== id)
      if (id === activeSessionId) {
        const next = filtered[0] ?? { id: `sess-${Date.now()}`, title: '新对话', messages: [], sourceText: '', timestamp: Date.now() }
        if (!filtered.length) filtered.push(next)
        setActiveSessionId(next.id)
      }
      return filtered
    })
  }, [activeSessionId])

  // 点击外部关闭模型选择器
  useEffect(() => {
    if (!showModelPicker) return
    const h = () => setShowModelPicker(false)
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [showModelPicker])

  // ===== 拖拽 =====
  const handleRef = useRef<HTMLDivElement>(null)
  const handleResizeStart = useCallback((e: React.PointerEvent) => {
    e.preventDefault(); e.stopPropagation()
    const s = sizeRef.current
    resizeStartRef.current = { x: e.clientX, y: e.clientY, w: s.w, h: s.h }
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
    setResizing(true)
  }, [])
  const handleResizeMove = useCallback((e: React.PointerEvent) => {
    if (!resizing) return
    setSize({ w: Math.min(MAX_W, Math.max(MIN_W, resizeStartRef.current.w + e.clientX - resizeStartRef.current.x)), h: Math.min(MAX_H, Math.max(MIN_H, resizeStartRef.current.h + e.clientY - resizeStartRef.current.y)) })
  }, [resizing])
  const handleResizeEnd = useCallback((e: React.PointerEvent) => {
    e.preventDefault(); e.stopPropagation()
    setResizing(false)
    saveSize(sizeRef.current.w, sizeRef.current.h)
    try { (e.target as HTMLElement).releasePointerCapture(e.pointerId) } catch {}
  }, [])
  const guard = useCallback((e: React.MouseEvent) => { e.stopPropagation() }, [])

  if (!isOpen) return null
  if (showAiSettings) return <AiSettingsPanel isOpen={true} isDark={isDark} onClose={() => { setShowAiSettings(false); resetUi() }} />

  const panelBg = isDark ? 'bg-gray-800' : 'bg-white'
  const panelText = isDark ? 'text-gray-100' : 'text-gray-800'
  const subText = isDark ? 'text-gray-400' : 'text-gray-500'
  const inputBg = isDark ? 'bg-gray-700 border-gray-600' : 'bg-gray-100 border-gray-200'
  const borderCls = isDark ? 'border-gray-700' : 'border-gray-200'
  const sidebarBg = isDark ? 'bg-gray-850' : 'bg-gray-50'

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 backdrop-blur-sm" onClick={() => { if (!resizing) onClose() }}>
      <div className={`rounded-2xl shadow-2xl flex flex-col relative ${panelBg} ${panelText}`}
        onMouseDown={guard} onClick={guard}
        style={{ width: size.w, height: size.h, maxHeight: '95vh' }}>

        {/* ===== Top Bar ===== */}
        <div className={`flex items-center justify-between px-4 py-2.5 border-b shrink-0 ${borderCls}`}>
          <div className="flex items-center gap-2">
            <button onClick={() => setSidebarOpen(v => !v)}
              className={`p-1.5 rounded-lg transition ${isDark ? 'hover:bg-gray-700' : 'hover:bg-gray-100'}`} title={sidebarOpen ? '收起侧栏' : '展开侧栏'}>
              {sidebarOpen ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}
            </button>
            <div className="flex items-center gap-1.5">
              <button onClick={() => setShowModelPicker(v => !v)}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition border ${isDark ? 'border-gray-600 hover:bg-gray-700' : 'border-gray-200 hover:bg-gray-100'}`}>
                <Bot size={14} className="text-blue-500" />
                <span className="max-w-[140px] truncate">{provider?.model ?? '选择模型'}</span>
                <ChevronDown size={12} className={subText} />
              </button>
              {showModelPicker && (
                <div className={`absolute top-12 left-20 w-72 rounded-xl shadow-2xl border z-30 overflow-hidden ${isDark ? 'bg-gray-700 border-gray-600' : 'bg-white border-gray-200'}`}
                  onMouseDown={e => e.stopPropagation()}>
                  <div className={`px-3 py-2 text-[11px] font-semibold ${subText} border-b ${borderCls}`}>切换模型</div>
                  <div className="max-h-[360px] overflow-y-auto">
                    {Object.entries(
                      allProviders.reduce<Record<string, AiProvider[]>>((acc, p) => {
                        (acc[p.name] ??= []).push(p)
                        return acc
                      }, {})
                    ).map(([name, models]) => (
                      <div key={name}>
                        <div className={`px-3 py-1.5 text-[10px] font-semibold ${subText} ${isDark ? 'bg-gray-750' : 'bg-gray-50'}`}>{name}</div>
                        {models.map(p => (
                          <button key={p.id} onClick={() => { switchProvider(p.id); setShowModelPicker(false) }}
                            className={`w-full text-left px-3 py-2 text-xs transition flex items-center justify-between ${p.id === provider?.id ? (isDark ? 'bg-blue-500/20 text-blue-400' : 'bg-blue-50 text-blue-600') : (isDark ? 'hover:bg-gray-600' : 'hover:bg-gray-50')}`}>
                            <div className="min-w-0 flex-1">
                              <div className="font-medium truncate">{p.model}</div>
                              <div className={`text-[10px] truncate ${subText}`}>{p.endpoint.replace(/^https?:\/\//, '')}</div>
                            </div>
                            {p.id === provider?.id && <span className="text-blue-500 text-[10px] shrink-0 ml-2">✓</span>}
                          </button>
                        ))}
                      </div>
                    ))}
                    {allProviders.length === 0 && (
                      <div className={`px-3 py-6 text-center text-xs ${subText}`}>
                        暂无模型配置
                      </div>
                    )}
                    {/* 快捷添加常见模型 */}
                    <div className={`${isDark ? 'bg-gray-750' : 'bg-gray-50'} px-3 py-2 border-t ${borderCls}`}>
                      <div className={`text-[10px] font-semibold mb-1.5 ${subText}`}>快速添加</div>
                      <div className="flex flex-wrap gap-1">
                        {[
                          { name: 'DeepSeek V4 Flash', id: 'deepseek-v4-flash', ep: 'api.deepseek.com' },
                          { name: 'DeepSeek V4 Pro', id: 'deepseek-v4-pro', ep: 'api.deepseek.com' },
                        ].map(m => {
                          const exists = allProviders.some(p => p.model === m.id)
                          return (
                            <button key={m.id}
                              onClick={() => {
                                if (exists) return
                                const newId = `quick-${m.id}`
                                const newProvider: AiProvider = {
                                  id: newId, name: 'DeepSeek', endpoint: `https://${m.ep}`,
                                  apiKey: allProviders.find(p => p.endpoint.includes('deepseek'))?.apiKey ?? '',
                                  model: m.id, enabled: true,
                                  temperature: 0.7, maxTokens: 4096,
                                }
                                const updated = allProviders.map(p => ({ ...p, enabled: false }))
                                updated.push(newProvider)
                                setAllProviders(updated)
                                setProvider(newProvider)
                                setShowModelPicker(false)
                                try { localStorage.setItem('anx-ai-config', JSON.stringify(updated)) } catch {}
                              }}
                              className={`text-[10px] px-2 py-1 rounded-lg border transition ${exists ? (isDark ? 'border-gray-600 text-gray-500' : 'border-gray-200 text-gray-300') : (isDark ? 'border-gray-600 hover:bg-gray-600 text-gray-300' : 'border-gray-200 hover:bg-gray-100 text-gray-600')}`}>
                              {exists ? '✓ ' : '+ '}{m.name}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  </div>
                  <div className={`border-t ${borderCls} px-3 py-2 flex items-center justify-between`}>
                    <button onClick={() => { setShowModelPicker(false); setShowAiSettings(true) }}
                      className="text-[11px] text-blue-400 hover:text-blue-300 transition">详细设置</button>
                    <button onClick={() => setShowModelPicker(false)}
                      className={`text-[11px] ${subText} hover:text-gray-300 transition`}>关闭</button>
                  </div>
                </div>
              )}
            </div>
          </div>
          <div className="flex items-center gap-0.5">
            <button onClick={() => setShowParams(v => !v)}
              className={`p-1.5 rounded-lg transition ${showParams ? (isDark ? 'bg-gray-700 text-blue-400' : 'bg-gray-100 text-blue-500') : isDark ? 'hover:bg-gray-700' : 'hover:bg-gray-100'}`} title="参数">
              <SlidersHorizontal size={15} />
            </button>
            <button onClick={() => setShowAiSettings(true)}
              className={`p-1.5 rounded-lg ${isDark ? 'hover:bg-gray-700' : 'hover:bg-gray-100'} transition`} title="设置">
              <Settings size={16} />
            </button>
            <button onClick={onClose}
              className={`p-1.5 rounded-lg ${isDark ? 'hover:bg-gray-700' : 'hover:bg-gray-100'} transition`}>
              <X size={18} />
            </button>
          </div>
        </div>

        {/* ===== 参数面板 ===== */}
        {showParams && provider && (
          <div className={`px-5 py-2.5 border-b shrink-0 ${borderCls} ${isDark ? 'bg-gray-750' : 'bg-gray-50'}`}>
            <div className="flex items-center gap-4 text-xs flex-wrap">
              <span className={subText}>温度: {(provider.temperature ?? 0.7).toFixed(1)}</span>
              <input type="range" min={0} max={2} step={0.1} value={provider.temperature ?? 0.7}
                onChange={e => setProvider(p => p ? { ...p, temperature: parseFloat(e.target.value) } : p)}
                className="w-20 h-1 accent-blue-500" />
              <span className={subText}>最大Token: {provider.maxTokens ?? 4096}</span>
              <input type="range" min={256} max={128000} step={256} value={provider.maxTokens ?? 4096}
                onChange={e => setProvider(p => p ? { ...p, maxTokens: parseInt(e.target.value) } : p)}
                className="w-20 h-1 accent-blue-500" />
              <span className={`text-[11px] ${subText}`}>{provider.model}</span>
            </div>
          </div>
        )}

        {/* ===== Main Content ===== */}
        <div className="flex flex-1 overflow-hidden">
          {/* ===== 左侧历史记录侧栏 ===== */}
          {sidebarOpen && (
            <div className={`w-56 shrink-0 flex flex-col border-r ${borderCls} ${sidebarBg}`}>
              <div className="p-3">
                <button onClick={newSession}
                  className={`w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition border ${isDark ? 'border-gray-600 hover:bg-gray-700 text-gray-300' : 'border-gray-200 hover:bg-gray-200 text-gray-700'}`}>
                  <Plus size={14} />新建对话
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-0.5">
                {sessions.map(s => (
                  <div key={s.id}
                    onClick={() => { setActiveSessionId(s.id); setStreamingText('') }}
                    className={`group flex items-center gap-2 px-3 py-2 rounded-xl text-xs cursor-pointer transition ${s.id === activeSessionId ? (isDark ? 'bg-gray-700 text-white' : 'bg-gray-200 text-gray-900') : (isDark ? 'hover:bg-gray-700/50 text-gray-400' : 'hover:bg-gray-100 text-gray-500')}`}>
                    <MessageSquare size={13} className="shrink-0 opacity-60" />
                    <span className="truncate flex-1">{s.title}</span>
                    <button onClick={(e) => deleteSession(s.id, e)}
                      className={`p-0.5 rounded opacity-0 group-hover:opacity-100 transition ${isDark ? 'hover:bg-gray-600 text-gray-400' : 'hover:bg-gray-300 text-gray-500'}`}>
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ===== 右侧对话区 ===== */}
          <div className="flex-1 flex flex-col min-w-0">
            {/* === 选中文本预览（从会话读取，不跨会话携带） === */}
            {activeSession?.sourceText && (
              <div className={`px-5 py-2 border-b shrink-0 ${borderCls} ${isDark ? 'bg-gray-750' : 'bg-gray-50'}`}>
                <p className={`text-xs leading-relaxed line-clamp-2 italic ${subText}`}>
                  &ldquo;{activeSession.sourceText.slice(0, 200)}&rdquo;
                </p>
              </div>
            )}

            {/* === 快捷操作（始终显示） === */}
            {!loading && (
              <div className={`px-5 py-2.5 border-b shrink-0 ${borderCls}`}>
                <div className="flex flex-wrap gap-1.5">
                  {/* 整章操作 */}
                  {(activeSession?.sourceText) && (
                    <button onClick={() => executeChapterAction('summarize')} disabled={loading}
                      className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition border ${isDark ? 'border-yellow-600/50 hover:bg-yellow-700/20 text-yellow-400' : 'border-yellow-300 hover:bg-yellow-50 text-yellow-700'} ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}>
                      📖 总结本章
                    </button>
                  )}
                  {ACTIONS.map(act => {
                    const Icon = act.icon
                    return (
                      <button key={act.id} onClick={() => executeAction(act.id)} disabled={loading}
                        className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition border ${isDark ? 'border-gray-600 hover:bg-gray-700' : 'border-gray-200 hover:bg-gray-100'} ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}>
                        <Icon size={13} className={act.color} />
                        {getActionLabel(act.id)}
                        {act.id === 'translate' && (
                          <select value={targetLang} onChange={e => { setTargetLang(e.target.value); setTranslateTargetLang(e.target.value) }}
                            className={`text-[10px] ml-0.5 bg-transparent outline-none ${subText}`} onClick={e => e.stopPropagation()}>
                            <option>中文</option><option>English</option><option>日本語</option><option>한국어</option>
                            <option>Français</option><option>Deutsch</option><option>Español</option><option>Русский</option>
                          </select>
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {/* === 消息列表 === */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
              {messages.length === 0 && !loading && (
                <div className={`text-center py-16 ${subText}`}>
                  <Bot size={48} className="mx-auto mb-4 opacity-20" />
                  <p className="text-sm font-medium">有什么可以帮助你的？</p>
                  <p className="text-xs mt-1.5">选中文本后使用快捷操作，或直接输入问题</p>
                </div>
              )}

              {messages.map((msg, i) => (
                <div key={i} className={`flex gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  {msg.role === 'assistant' && (
                    <div className="flex-shrink-0 w-7 h-7 rounded-full bg-blue-500/20 flex items-center justify-center mt-0.5">
                      <Bot size={14} className="text-blue-500" />
                    </div>
                  )}
                  <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${msg.role === 'user' ? isDark ? 'bg-blue-600 text-white rounded-tr-md' : 'bg-blue-500 text-white rounded-tr-md' : isDark ? 'bg-gray-700/80 text-gray-200 rounded-tl-md' : 'bg-gray-100 text-gray-700 rounded-tl-md'}`}>
                    {msg.role === 'user' && msg.action && (
                      <span className={`text-[10px] font-medium mr-1.5 px-1 py-0.5 rounded ${getActionBadgeStyle(msg.action, isDark)}`}>{getActionLabel(msg.action)}</span>
                    )}
                    {msg.content}
                  </div>
                  {msg.role === 'user' && (
                    <div className="flex-shrink-0 w-7 h-7 rounded-full bg-gray-500/20 flex items-center justify-center mt-0.5">
                      <User size={14} className="opacity-60" />
                    </div>
                  )}
                </div>
              ))}

              {streamingText && (
                <div className="flex gap-2.5 justify-start">
                  <div className="flex-shrink-0 w-7 h-7 rounded-full bg-blue-500/20 flex items-center justify-center mt-0.5">
                    <Bot size={14} className="text-blue-500" />
                  </div>
                  <div className={`max-w-[80%] rounded-2xl rounded-tl-md px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${isDark ? 'bg-gray-700/80 text-gray-200' : 'bg-gray-100 text-gray-700'}`}>
                    {streamingText}<span className="inline-block w-0.5 h-4 ml-0.5 bg-blue-500 animate-pulse" />
                  </div>
                </div>
              )}

              {loading && !streamingText && (
                <div className="flex justify-center py-4"><Loader2 size={22} className="animate-spin text-blue-500" /></div>
              )}
            </div>

            {/* === 底部工具栏 === */}
            {messages.length > 0 && (
              <div className={`flex items-center justify-between px-5 py-1.5 border-t shrink-0 ${borderCls}`}>
                <button onClick={() => { setSessions(prev => prev.map(s => s.id === activeSessionId ? { ...s, messages: [] } : s)); setStreamingText('') }}
                  className={`flex items-center gap-1 text-[11px] ${subText} hover:text-red-400 transition`}>
                  <Trash2 size={12} />清空对话
                </button>
                <span className={`text-[11px] ${subText}`}>{messages.length} 条消息</span>
              </div>
            )}

            {/* === 输入框 === */}
            <div className={`px-5 py-3 border-t shrink-0 ${borderCls}`}>
              <div className="flex items-center gap-2">
                <input value={input} onChange={e => setInput(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend() } }}
                  className={`flex-1 text-sm rounded-xl px-4 py-2.5 border ${inputBg} focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder:text-xs`}
                  placeholder="输入问题..." disabled={loading} />
                <button onClick={handleSend} disabled={loading || !input.trim()}
                  className={`p-2.5 rounded-xl transition ${loading || !input.trim() ? isDark ? 'bg-gray-700 text-gray-500' : 'bg-gray-100 text-gray-400' : 'bg-blue-500 text-white hover:bg-blue-600 shadow-sm shadow-blue-500/30'}`}>
                  <Send size={16} />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ===== 缩放手柄 ===== */}
        <div ref={handleRef} onPointerDown={handleResizeStart} onPointerMove={handleResizeMove} onPointerUp={handleResizeEnd}
          className={`absolute bottom-0 right-0 w-8 h-8 rounded-tl-xl cursor-se-resize flex items-center justify-center z-20 transition-all duration-150 ${resizing ? 'bg-blue-500/20 text-blue-400' : isDark ? 'text-gray-400 hover:bg-gray-700 hover:text-gray-200' : 'text-gray-400 hover:bg-gray-100 hover:text-gray-600'}`}
          title="拖拽调整大小" style={{ touchAction: 'none' }}>
          <span className="text-[18px] font-bold leading-none select-none">⤡</span>
        </div>
      </div>
    </div>
  )
}

function getActionBadgeStyle(action: AiAction, isDark: boolean): string {
  const map: Record<AiAction, string> = {
    translate: isDark ? 'bg-green-500/20 text-green-400' : 'bg-green-100 text-green-700',
    explain: isDark ? 'bg-blue-500/20 text-blue-400' : 'bg-blue-100 text-blue-700',
    summarize: isDark ? 'bg-purple-500/20 text-purple-400' : 'bg-purple-100 text-purple-700',
    continue: isDark ? 'bg-orange-500/20 text-orange-400' : 'bg-orange-100 text-orange-700',
    chat: isDark ? 'bg-pink-500/20 text-pink-400' : 'bg-pink-100 text-pink-700',
  }
  return map[action]
}
