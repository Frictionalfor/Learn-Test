import type { AIProvider } from './AIProvider'
import { OllamaAdapter } from './adapters/OllamaAdapter'
import { OpenAICompatibleAdapter } from './adapters/OpenAICompatibleAdapter'
import { GeminiAdapter } from './adapters/GeminiAdapter'
import { AnthropicAdapter } from './adapters/AnthropicAdapter'

export class ProviderRegistry {
  private providers = new Map<string, AIProvider>()

  constructor() {
    this.register(new OllamaAdapter())
    this.register(new OpenAICompatibleAdapter('lmstudio', 'LM Studio', 'lmstudio', true))
    this.register(new OpenAICompatibleAdapter('openai', 'OpenAI', 'openai', false))
    this.register(new GeminiAdapter())
    this.register(new AnthropicAdapter())
    this.register(new OpenAICompatibleAdapter('openrouter', 'OpenRouter', 'openrouter', false))
  }

  register(provider: AIProvider): void {
    this.providers.set(provider.id, provider)
  }

  get(id: string): AIProvider | undefined {
    return this.providers.get(id)
  }

  list(): AIProvider[] {
    return Array.from(this.providers.values())
  }
}
