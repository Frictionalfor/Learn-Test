import { describe, it, expect } from 'vitest'
import { extractJson } from '../src/main/utils/jsonExtractor'

describe('jsonExtractor', () => {
  it('extracts JSON from markdown code fences', () => {
    const raw = 'Here is the response:\n```json\n{"title": "Test Exam", "questions": []}\n```\nHope this helps!'
    const extracted = extractJson(raw)
    expect(extracted).toBe('{"title": "Test Exam", "questions": []}')
    const parsed = JSON.parse(extracted)
    expect(parsed.title).toBe('Test Exam')
  })

  it('extracts JSON from generic code fences without language tag', () => {
    const raw = '```\n{"key": "value"}\n```'
    const extracted = extractJson(raw)
    expect(extracted).toBe('{"key": "value"}')
  })

  it('extracts outermost JSON object when no fences are present', () => {
    const raw = 'The result is {"name": "Physics", "count": 10}. End of transmission.'
    const extracted = extractJson(raw)
    expect(extracted).toBe('{"name": "Physics", "count": 10}')
  })

  it('extracts outermost JSON array when no fences are present', () => {
    const raw = 'Items generated: [{"id": 1}, {"id": 2}] (total 2 items)'
    const extracted = extractJson(raw)
    expect(extracted).toBe('[{"id": 1}, {"id": 2}]')
  })

  it('returns raw text trimmed when no JSON delimiters are found', () => {
    const raw = '   Plain text response with no JSON   '
    expect(extractJson(raw)).toBe('Plain text response with no JSON')
  })
})
