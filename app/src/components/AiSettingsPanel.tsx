import { useState, useEffect } from 'react'
import { X, Plus, Trash2, Check, Brain, ChevronDown } from 'lucide-react'
import { saveAiConfig, ensureDefaultProvider, type AiProvider } from '../utils/aiClient'

interface AiSettingsPanelProps {
  isOpen: boolean
  isDark: boolean
  onClose: () => void
}

interface PresetProvider {
  name: string
  endpoint: string
  models: { id: string; label: string }[]
}

const PRESET_PROVIDERS: PresetProvider[] = [
  {
    name: 'DeepSeek',
    endpoint: 'https://api.deepseek.com',
    models: [
      { id: 'deepseek-v4-flash', label: 'deepseek-v4-flash (快速)' },
      { id: 'deepseek-v4-pro', label: 'deepseek-v4-pro (强力)' },
      { id: 'deepseek-chat', label: 'deepseek-chat (旧版,即将废弃)' },
      { id: 'deepseek-reasoner', label: 'deepseek-reasoner (旧版,即将废弃)' },
    ],
  },
  {
    name: 'OpenAI',
    endpoint: 'https://api.openai.com',
    models: [
      { id: 'gpt-4o', label: 'GPT-4o' },
      { id: 'gpt-4o-mini', label: 'GPT-4o-mini' },
      { id: 'gpt-4-turbo', label: 'GPT-4-Turbo' },
      { id: 'o1-mini', label: 'o1-mini' },
      { id: 'o3-mini', label: 'o3-mini' },
    ],
  },
  {
    name: 'Anthropic',
    endpoint: 'https://api.anthropic.com',
    models: [
      { id: 'claude-sonnet-4-20250514', label: 'Claude Sonnet 4' },
      { id: 'claude-3-5-haiku-20241022', label: 'Claude 3.5 Haiku' },
    ],
  },
  {
    name: 'Google Gemini',
    endpoint: 'https://generativelanguage.googleapis.com',
    models: [
      { id: 'gemini-2.5-pro-exp-03-25', label: 'Gemini 2.5 Pro' },
      { id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' },
      { id: 'gemini-2.0-flash-lite', label: 'Gemini 2.0 Flash Lite' },
    ],
  },
  {
    name: 'Groq',
    endpoint: 'https://api.groq.com/openai',
    models: [
      { id: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B' },
      { id: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B' },
      { id: 'mixtral-8x7b-32768', label: 'Mixtral 8x7B' },
    ],
  },
  {
    name: 'OpenRouter',
    endpoint: 'https://openrouter.ai/api',
    models: [
      { id: 'anthropic/claude-sonnet-4', label: 'Claude Sonnet 4' },
      { id: 'openai/gpt-4o', label: 'GPT-4o' },
      { id: 'deepseek/deepseek-chat', label: 'DeepSeek V3' },
      { id: 'deepseek/deepseek-r1', label: 'DeepSeek R1' },
    ],
  },
  {
    name: 'Qwen (阿里通义)',
    endpoint: 'https://dashscope.aliyuncs.com/compatible-mode',
    models: [
      { id: 'qwen-max', label: 'Qwen-Max' },
      { id: 'qwen-plus', label: 'Qwen-Plus' },
      { id: 'qwen-turbo', label: 'Qwen-Turbo' },
    ],
  },
  {
    name: '月之暗面 Kimi',
    endpoint: 'https://api.moonshot.cn',
    models: [
      { id: 'moonshot-v1-auto', label: 'Moonshot V1' },
      { id: 'moonshot-v1-8k', label: 'Moonshot V1 8K' },
    ],
  },
  {
    name: '百度千帆',
    endpoint: 'https://qianfan.baidubce.com',
    models: [
      { id: 'ERNIE-4.0-8K', label: 'ERNIE 4.0' },
      { id: 'ERNIE-3.5-8K', label: 'ERNIE 3.5' },
    ],
  },
  {
    name: '本地 (Ollama)',
    endpoint: 'http://localhost:11434',
    models: [
      { id: 'llama3', label: 'Llama 3' },
      { id: 'qwen2.5', label: 'Qwen 2.5' },
      { id: 'mistral', label: 'Mistral' },
    ],
  },
]

export function AiSettingsPanel({ isOpen, isDark, onClose }: AiSettingsPanelProps) {
  const [providers, setProviders] = useState<AiProvider[]>([])
  const [showPresets, setShowPresets] = useState(false)

  useEffect(() => {
    if (isOpen) setProviders(ensureDefaultProvider())
  }, [isOpen])

  if (!isOpen) return null

  const bg = isDark ? 'bg-gray-800' : 'bg-white'
  const text = isDark ? 'text-gray-100' : 'text-gray-800'
  const inputBg = isDark ? 'bg-gray-700 border-gray-600' : 'bg-gray-100 border-gray-200'

  const updateProvider = (id: string, field: keyof AiProvider, value: any) => {
    setProviders((prev) => prev.map((p) => (p.id === id ? { ...p, [field]: value } : p)))
  }

  const addEmptyProvider = () => {
    const id = `provider-${Date.now()}`
    setProviders((prev) => [
      ...prev.map((p) => ({ ...p, enabled: false } as AiProvider)),
      { id, name: '自定义', endpoint: 'https://api.openai.com', apiKey: '', model: 'gpt-4o-mini', enabled: prev.length === 0 } as AiProvider,
    ])
  }

  const addPresetModel = (preset: PresetProvider, modelId: string) => {
    const id = `${preset.name.toLowerCase()}-${modelId.replace(/[^a-z0-9]/gi, '-')}`
    // 检查是否已存在
    if (providers.some((p) => p.id === id)) return
    setProviders((prev) => [
      ...prev.map((p) => ({ ...p, enabled: false } as AiProvider)),
      {
        id,
        name: preset.name,
        endpoint: preset.endpoint,
        apiKey: prev.find((p) => p.name === preset.name)?.apiKey ?? '',
        model: modelId,
        enabled: prev.length === 0,
      } as AiProvider,
    ])
  }

  const removeProvider = (id: string) => {
    setProviders((prev) => prev.filter((p) => p.id !== id))
  }

  const handleSave = () => {
    saveAiConfig(providers)
    onClose()
  }

  // 按名称分组
  const grouped = providers.reduce<Record<string, AiProvider[]>>((acc, p) => {
    ;(acc[p.name] ??= []).push(p)
    return acc
  }, {})

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 backdrop-blur-sm" onClick={onClose}>
      <div className={`rounded-2xl shadow-2xl w-[580px] max-h-[85vh] flex flex-col ${bg} ${text}`} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className={`flex items-center justify-between px-5 py-4 border-b ${isDark ? 'border-gray-700' : 'border-gray-200'}`}>
          <h2 className="text-base font-semibold flex items-center gap-2"><Brain size={18} /> AI 设置</h2>
          <button onClick={onClose} className={`p-1.5 rounded-lg ${isDark ? 'hover:bg-gray-700' : 'hover:bg-gray-100'} transition`}><X size={18} /></button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
            添加主流 AI 厂商的模型，或手动配置自定义端点。本软件兼容所有 <strong>OpenAI 格式</strong> 的 API。
          </p>

          {/* 快捷添加预设模型 */}
          <div>
            <button onClick={() => setShowPresets(v => !v)}
              className={`flex items-center gap-1 text-xs font-medium ${isDark ? 'text-blue-400' : 'text-blue-600'} hover:underline`}>
              <ChevronDown size={12} className={`transition ${showPresets ? 'rotate-180' : ''}`} />
              从预设添加模型
            </button>
            {showPresets && (
              <div className="mt-2 grid grid-cols-2 gap-2">
                {PRESET_PROVIDERS.map((preset) => (
                  <div key={preset.name} className={`rounded-xl p-3 border ${isDark ? 'border-gray-700' : 'border-gray-200'}`}>
                    <div className={`text-xs font-semibold mb-1.5 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{preset.name}</div>
                    <div className="flex flex-wrap gap-1">
                      {preset.models.map((m) => {
                        const exists = providers.some(p => p.name === preset.name && p.model === m.id)
                        return (
                          <button key={m.id} onClick={() => !exists && addPresetModel(preset, m.id)}
                            disabled={exists}
                            className={`text-[10px] px-2 py-1 rounded-lg border transition ${
                              exists
                                ? isDark ? 'border-gray-600 text-gray-500' : 'border-gray-200 text-gray-300'
                                : isDark ? 'border-gray-600 hover:bg-gray-700 text-gray-300' : 'border-gray-200 hover:bg-gray-100 text-gray-600'
                            }`}>
                            {exists ? '✓ ' : '+ '}{m.label}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 已配置的提供商列表 */}
          <div className={`pt-2 border-t ${isDark ? 'border-gray-700' : 'border-gray-200'}`}>
            <div className={`text-xs font-semibold mb-2 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>已配置的模型</div>

            {Object.entries(grouped).map(([groupName, groupProviders]) => (
              <div key={groupName} className="mb-2">
                <div className={`text-xs font-medium mb-1 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{groupName}</div>
                {groupProviders.map((p) => (
                  <div key={p.id} className={`rounded-xl p-3 mb-1.5 border ${isDark ? 'border-gray-700' : 'border-gray-200'}`}>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <button onClick={() => updateProvider(p.id, 'enabled', !p.enabled)}
                          className={`w-4 h-4 rounded-full border-2 flex items-center justify-center transition ${p.enabled ? 'border-blue-500 bg-blue-500' : isDark ? 'border-gray-500' : 'border-gray-300'}`}>
                          {p.enabled && <Check size={10} className="text-white" />}
                        </button>
                        <span className="text-xs font-medium">{p.model}</span>
                      </div>
                      <button onClick={() => removeProvider(p.id)} className={`p-1 rounded ${isDark ? 'hover:bg-gray-600 text-gray-400' : 'hover:bg-gray-200 text-gray-500'}`}>
                        <Trash2 size={12} />
                      </button>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className={`text-[11px] w-14 shrink-0 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>名称</span>
                        <input value={p.name} onChange={(e) => updateProvider(p.id, 'name', e.target.value)}
                          className={`flex-1 text-[11px] rounded-lg px-2 py-1 border ${inputBg} focus:outline-none focus:ring-1 focus:ring-blue-500`} />
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`text-[11px] w-14 shrink-0 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>接口</span>
                        <input value={p.endpoint} onChange={(e) => updateProvider(p.id, 'endpoint', e.target.value)}
                          className={`flex-1 text-[11px] rounded-lg px-2 py-1 border ${inputBg} focus:outline-none focus:ring-1 focus:ring-blue-500`} />
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`text-[11px] w-14 shrink-0 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>密钥</span>
                        <input type="password" value={p.apiKey} onChange={(e) => updateProvider(p.id, 'apiKey', e.target.value)}
                          className={`flex-1 text-[11px] rounded-lg px-2 py-1 border ${inputBg} focus:outline-none focus:ring-1 focus:ring-blue-500`} placeholder="sk-..." />
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`text-[11px] w-14 shrink-0 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>参数</span>
                        <span className={`text-[11px] ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>温度</span>
                        <input type="number" min={0} max={2} step={0.1} value={p.temperature ?? 0.7}
                          onChange={(e) => updateProvider(p.id, 'temperature', parseFloat(e.target.value) || 0.7)}
                          className={`w-16 text-[11px] rounded-lg px-2 py-1 border ${inputBg} focus:outline-none focus:ring-1 focus:ring-blue-500`} />
                        <span className={`text-[11px] ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Max</span>
                        <input type="number" min={256} max={128000} step={256} value={p.maxTokens ?? 4096}
                          onChange={(e) => updateProvider(p.id, 'maxTokens', parseInt(e.target.value) || 4096)}
                          className={`w-20 text-[11px] rounded-lg px-2 py-1 border ${inputBg} focus:outline-none focus:ring-1 focus:ring-blue-500`} />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ))}

            {providers.length === 0 && (
              <div className={`text-center py-6 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                <p className="text-sm">暂无配置</p>
                <p className="text-xs mt-1">从上方预设添加或手动创建</p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className={`flex items-center justify-between px-5 py-4 border-t ${isDark ? 'border-gray-700' : 'border-gray-200'}`}>
          <button onClick={addEmptyProvider}
            className={`flex items-center gap-1 text-xs font-medium px-3 py-2 rounded-lg transition ${isDark ? 'bg-gray-700 hover:bg-gray-600 text-gray-300' : 'bg-gray-100 hover:bg-gray-200 text-gray-600'}`}>
            <Plus size={14} /> 手动添加
          </button>
          <button onClick={handleSave} className="text-xs font-medium px-4 py-2 rounded-lg bg-blue-500 hover:bg-blue-600 text-white transition">保存</button>
        </div>
      </div>
    </div>
  )
}
