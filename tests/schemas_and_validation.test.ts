import { describe, it, expect } from 'vitest'
import {
  idSchema,
  validateInput,
  createWorkspaceSchema,
  importSourceSchema,
  generateTestSchema,
  submitTestSchema,
  createFlashcardSchema,
  chatRequestSchema,
  summaryRequestSchema
} from '../src/shared/schemas'
import { ApplicationError } from '../src/shared/types/error'

describe('Runtime Input Validation & Schemas', () => {
  describe('idSchema', () => {
    it('accepts non-empty trimmed string', () => {
      expect(validateInput(idSchema, 'valid-uuid-123')).toBe('valid-uuid-123')
      expect(validateInput(idSchema, '  padded-id  ')).toBe('padded-id')
    })

    it('rejects empty string or whitespace', () => {
      expect(() => validateInput(idSchema, '')).toThrow(ApplicationError)
      expect(() => validateInput(idSchema, '   ')).toThrow(ApplicationError)
    })

    it('rejects non-string types', () => {
      expect(() => validateInput(idSchema, 12345)).toThrow(ApplicationError)
      expect(() => validateInput(idSchema, null)).toThrow(ApplicationError)
      expect(() => validateInput(idSchema, undefined)).toThrow(ApplicationError)
    })
  })

  describe('createWorkspaceSchema', () => {
    it('accepts valid workspace payload', () => {
      const valid = {
        name: 'Quantum Physics',
        description: 'Advanced mechanics and state vectors',
        color: '#2563eb'
      }
      const res = validateInput(createWorkspaceSchema, valid)
      expect(res.name).toBe('Quantum Physics')
      expect(res.description).toBe('Advanced mechanics and state vectors')
    })

    it('rejects missing or empty name', () => {
      expect(() => validateInput(createWorkspaceSchema, { name: '' })).toThrow(ApplicationError)
      expect(() => validateInput(createWorkspaceSchema, {})).toThrow(ApplicationError)
    })
  })

  describe('importSourceSchema', () => {
    it('accepts valid source import DTO', () => {
      const dto = {
        workspaceId: 'ws-1',
        fileName: 'paper.pdf',
        sourceType: 'pdf' as const,
        filePath: '/path/to/paper.pdf'
      }
      const res = validateInput(importSourceSchema, dto)
      expect(res.workspaceId).toBe('ws-1')
      expect(res.sourceType).toBe('pdf')
    })

    it('rejects invalid sourceType', () => {
      const dto = {
        workspaceId: 'ws-1',
        fileName: 'file.exe',
        sourceType: 'executable'
      }
      expect(() => validateInput(importSourceSchema, dto)).toThrow(ApplicationError)
    })
  })

  describe('generateTestSchema', () => {
    it('accepts valid generate test DTO', () => {
      const dto = {
        workspaceId: 'ws-1',
        topic: 'Machine Learning',
        questionCount: 10,
        difficulty: 'medium' as const,
        types: ['mcq', 'true_false'] as const
      }
      const res = validateInput(generateTestSchema, dto)
      expect(res.questionCount).toBe(10)
      expect(res.difficulty).toBe('medium')
    })

    it('rejects out-of-bounds question counts', () => {
      expect(() =>
        validateInput(generateTestSchema, {
          workspaceId: 'ws-1',
          questionCount: 0,
          difficulty: 'easy'
        })
      ).toThrow(ApplicationError)

      expect(() =>
        validateInput(generateTestSchema, {
          workspaceId: 'ws-1',
          questionCount: 51,
          difficulty: 'easy'
        })
      ).toThrow(ApplicationError)
    })
  })

  describe('chatRequestSchema', () => {
    it('accepts valid chat prompt', () => {
      const req = {
        workspaceId: 'ws-1',
        conversationId: 'c-1',
        prompt: 'Explain backpropagation'
      }
      const res = validateInput(chatRequestSchema, req)
      expect(res.prompt).toBe('Explain backpropagation')
    })

    it('rejects empty prompt', () => {
      expect(() =>
        validateInput(chatRequestSchema, {
          workspaceId: 'ws-1',
          conversationId: 'c-1',
          prompt: '   '
        })
      ).toThrow(ApplicationError)
    })
  })

  describe('summaryRequestSchema', () => {
    it('validates summary type enum', () => {
      const req = {
        workspaceId: 'ws-1',
        type: 'detailed' as const
      }
      const res = validateInput(summaryRequestSchema, req)
      expect(res.type).toBe('detailed')

      expect(() =>
        validateInput(summaryRequestSchema, {
          workspaceId: 'ws-1',
          type: 'ultra_long'
        })
      ).toThrow(ApplicationError)
    })
  })
})
