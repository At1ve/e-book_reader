/**
 * AI Client — OpenAI 兼容 API 调用工具
 * 支持流式响应，翻译、对话、解释、总结等能力。
 * 参考 anx-reader 的 langchain 集成设计。
 */

export interface AiProvider {
  id: string
  name: string
  endpoint: string
  apiKey: string
  model: string
  enabled: boolean
  temperature?: number
  maxTokens?: number
}

export interface AiMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface AiStreamCallbacks {
  onToken: (token: string) => void
  onDone: (full: string) => void
  onError: (error: string) => void
}

export type AiAction = 'translate' | 'explain' | 'summarize' | 'chat' | 'continue'

const AI_CONFIG_KEY = 'anx-ai-config'
const AI_HISTORY_KEY = 'anx-ai-history'
const AI_TRANSLATE_TARGET_KEY = 'anx-ai-translate-target'

// =========== 配置管理 ===========

export function loadAiConfig(): AiProvider[] {
  try {
    const raw = localStorage.getItem(AI_CONFIG_KEY)
    return raw ? JSON.parse(raw) : []
  } catch { return [] }
}

export function saveAiConfig(providers: AiProvider[]): void {
  localStorage.setItem(AI_CONFIG_KEY, JSON.stringify(providers))
}

export function getActiveProvider(): AiProvider | null {
  const providers = loadAiConfig()
  return providers.find((p) => p.enabled) ?? null
}

export function ensureDefaultProvider(): AiProvider[] {
  const providers = loadAiConfig()
  if (providers.length > 0) return providers
  const defaults: AiProvider[] = [{
    id: 'deepseek',
    name: 'DeepSeek',
    endpoint: 'https://api.deepseek.com',
    apiKey: '',
    model: 'deepseek-v4-flash',
    enabled: true,
    temperature: 0.7,
    maxTokens: 4096,
  }]
  saveAiConfig(defaults)
  return defaults
}

export function getTranslateTargetLang(): string {
  try { return localStorage.getItem(AI_TRANSLATE_TARGET_KEY) || '中文' }
  catch { return '中文' }
}

export function setTranslateTargetLang(lang: string): void {
  localStorage.setItem(AI_TRANSLATE_TARGET_KEY, lang)
}

// =========== 对话历史 ===========

export interface ChatHistoryEntry {
  role: 'user' | 'assistant'
  content: string
  action: AiAction
  timestamp: number
}

export function loadChatHistory(): ChatHistoryEntry[] {
  try {
    const raw = localStorage.getItem(AI_HISTORY_KEY)
    return raw ? JSON.parse(raw) : []
  } catch { return [] }
}

export function saveChatHistory(entry: ChatHistoryEntry): void {
  const history = loadChatHistory()
  history.unshift(entry)
  if (history.length > 50) history.length = 50
  localStorage.setItem(AI_HISTORY_KEY, JSON.stringify(history))
}

export function clearChatHistory(): void {
  localStorage.removeItem(AI_HISTORY_KEY)
}

// =========== API 调用 ===========

export async function streamAiResponse(
  provider: AiProvider,
  messages: AiMessage[],
  callbacks: AiStreamCallbacks,
  signal?: AbortSignal,
): Promise<void> {
  const url = provider.endpoint.replace(/\/+$/, '') + '/v1/chat/completions'
  try {
    const body: Record<string, any> = {
      model: provider.model,
      messages,
      stream: true,
    }
    if (provider.temperature !== undefined) body.temperature = provider.temperature
    if (provider.maxTokens !== undefined) body.max_tokens = provider.maxTokens

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${provider.apiKey}`,
      },
      body: JSON.stringify(body),
      signal,
    })

    if (!response.ok) {
      const text = await response.text().catch(() => '')
      throw new Error(`API ${response.status}: ${text.slice(0, 200)}`)
    }

    const reader = response.body?.getReader()
    if (!reader) throw new Error('No response body')

    const decoder = new TextDecoder()
    let buffer = ''
    let full = ''

    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''
      for (const line of lines) {
        const trimmed = line.trim()
        if (!trimmed || !trimmed.startsWith('data: ')) continue
        const data = trimmed.slice(6)
        if (data === '[DONE]') continue
        try {
          const parsed = JSON.parse(data)
          const content = parsed.choices?.[0]?.delta?.content ?? ''
          if (content) { full += content; callbacks.onToken(content) }
        } catch { /* skip malformed */ }
      }
    }
    callbacks.onDone(full)
  } catch (err: any) {
    if (err.name === 'AbortError') { callbacks.onDone(''); return }
    callbacks.onError(err.message || String(err))
  }
}

// =========== Prompt 构建 ===========

/** 翻译 */
export function buildTranslateMessages(text: string, targetLang: string): AiMessage[] {
  return [
    { role: 'system', content: `你是一个专业翻译。将用户文本翻译成${targetLang}。只返回译文，不加说明。` },
    { role: 'user', content: text },
  ]
}

/** 解释 / 释义 */
export function buildExplainMessages(text: string, context?: string): AiMessage[] {
  const ctx = context ? `\n上下文：\n"""\n${context}\n"""` : ''
  return [
    { role: 'system', content: '你是一个阅读助手。用户选中了一段文本，请用简洁易懂的语言解释它的含义、背景或修辞手法。' },
    { role: 'user', content: `选中的文本："""\n${text}\n"""${ctx}\n\n请解释这段文本。` },
  ]
}

/** 总结 */
export function buildSummarizeMessages(text: string): AiMessage[] {
  return [
    { role: 'system', content: '你是一个阅读助手。请用 2-3 句话简洁总结用户选中的文本的核心观点。' },
    { role: 'user', content: `请总结以下文本："""\n${text}\n"""` },
  ]
}

/** 续写 / 发散 */
export function buildContinueMessages(text: string): AiMessage[] {
  return [
    { role: 'system', content: '你是一个创意写作助手。根据用户提供的文本风格和内容，自然续写 3-5 句话。' },
    { role: 'user', content: `请续写以下文本："""\n${text}\n"""` },
  ]
}

/** 自由问答 */
export function buildChatMessages(selectedText: string, question: string, context?: string): AiMessage[] {
  const ctx = context ? `\n上下文：\n"""\n${context}\n"""` : ''
  return [
    { role: 'system', content: '你是一个阅读助手。用户正在读书，选中了一段文本。请基于文本回答用户的问题，简洁准确。' },
    { role: 'user', content: `选中的文本："""\n${selectedText}\n"""${ctx}\n\n我的问题是：${question}` },
  ]
}

/** 根据 Action 类型自动构建消息 */
export function buildMessagesForAction(
  action: AiAction,
  text: string,
  targetLang?: string,
  context?: string,
  question?: string,
): AiMessage[] {
  switch (action) {
    case 'translate': return buildTranslateMessages(text, targetLang || '中文')
    case 'explain': return buildExplainMessages(text, context)
    case 'summarize': return buildSummarizeMessages(text)
    case 'continue': return buildContinueMessages(text)
    case 'chat': return buildChatMessages(text, question || '请分析这段文本', context)
  }
}

/** Action 的中文名称 */
export function getActionLabel(action: AiAction): string {
  const map: Record<AiAction, string> = {
    translate: '翻译', explain: '解释', summarize: '总结', chat: '问答', continue: '续写',
  }
  return map[action]
}
