import { describe, it, expect } from 'vitest'
import { GeminiAdapter } from '../src/main/ai/adapters/GeminiAdapter'
import { cosineSimilarity } from '../src/main/rag/embeddings/EmbeddingProvider'

describe('AI Adapters & Embeddings', () => {
  describe('GeminiAdapter', () => {
    const adapter = new GeminiAdapter()

    it('resolves production and deprecated models correctly', () => {
      // @ts-expect-error accessing private method for unit verification
      expect(adapter.resolveModelName('gemini-3.6-flash')).toBe('gemini-3.6-flash')
      // @ts-expect-error accessing private method for unit verification
      expect(adapter.resolveModelName('models/gemini-flash-latest')).toBe('gemini-flash-latest')
      // @ts-expect-error specialized/pro models should resolve to stable flash
      expect(adapter.resolveModelName('gemini-1.5-pro')).toBe('gemini-3.6-flash')
      // @ts-expect-error empty model defaults to 3.6-flash
      expect(adapter.resolveModelName('')).toBe('gemini-3.6-flash')
    })

    it('builds valid payload conforming to Gemini multi-turn format without consecutive identical roles', () => {
      // @ts-expect-error accessing private method for unit verification
      const payload = adapter.buildPayload({
        modelId: 'gemini-3.6-flash',
        messages: [
          { role: 'system', content: 'You are an academic tutor.' },
          { role: 'user', content: 'First question' },
          { role: 'user', content: 'Follow-up in same turn' },
          { role: 'assistant', content: 'Answer' }
        ]
      })

      expect(payload.system_instruction?.parts[0].text).toBe('You are an academic tutor.')
      // Consecutive user messages should be merged into a single turn
      expect(payload.contents.length).toBe(2)
      expect(payload.contents[0].role).toBe('user')
      expect(payload.contents[0].parts.length).toBe(2)
      expect(payload.contents[1].role).toBe('model')
    })

    it('returns error when testing connection without API key', async () => {
      const res = await adapter.testConnection({ endpoint: null, apiKey: null })
      expect(res.success).toBe(false)
      expect(res.message).toContain('Google Gemini requires an API key')
    })
  })

  describe('cosineSimilarity', () => {
    it('calculates 1.0 for identical vectors', () => {
      const v = [0.5, 0.5, 0.5, 0.5]
      expect(cosineSimilarity(v, v)).toBeCloseTo(1.0, 5)
    })

    it('calculates 0.0 for orthogonal vectors', () => {
      const v1 = [1, 0, 0]
      const v2 = [0, 1, 0]
      expect(cosineSimilarity(v1, v2)).toBeCloseTo(0.0, 5)
    })

    it('calculates -1.0 for opposite vectors', () => {
      const v1 = [1, 2, 3]
      const v2 = [-1, -2, -3]
      expect(cosineSimilarity(v1, v2)).toBeCloseTo(-1.0, 5)
    })

    it('handles empty or unequal vectors safely', () => {
      expect(cosineSimilarity([], [])).toBe(0)
      expect(cosineSimilarity([1, 2], [1, 2, 3])).toBe(0)
      expect(cosineSimilarity([0, 0], [0, 0])).toBe(0)
    })
  })
})
