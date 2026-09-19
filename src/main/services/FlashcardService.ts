import crypto from 'crypto'
import { z } from 'zod'
import type { FlashcardRepository } from '../database/repositories/FlashcardRepository'
import type { Retriever } from '../rag/retriever'
import type { AIGateway } from '../ai/AIGateway'
import type {
  Flashcard,
  CreateFlashcardDTO,
  GenerateFlashcardsDTO,
  ReviewFlashcardDTO
} from '@shared/types/flashcard'
import { createAppError } from '@shared/types/error'

const FlashcardSchema = z.object({
  front: z.string().min(2),
  back: z.string().min(2),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium')
})

const FlashcardListSchema = z.object({
  cards: z.array(FlashcardSchema).min(1)
})

export class FlashcardService {
  constructor(
    private flashcardRepo: FlashcardRepository,
    private retriever: Retriever,
    private aiGateway: AIGateway
  ) {}

  list(workspaceId: string): Flashcard[] {
    return this.flashcardRepo.list(workspaceId)
  }

  create(dto: CreateFlashcardDTO): Flashcard {
    const now = new Date().toISOString()
    const card: Flashcard = {
      id: crypto.randomUUID(),
      workspaceId: dto.workspaceId,
      front: dto.front.trim(),
      back: dto.back.trim(),
      difficulty: dto.difficulty || 'medium',
      reviewCount: 0,
      correctCount: 0,
      incorrectCount: 0,
      nextReviewAt: null,
      createdAt: now,
      updatedAt: now
    }
    this.flashcardRepo.create(card)
    return card
  }

  async generateFlashcards(dto: GenerateFlashcardsDTO): Promise<Flashcard[]> {
    const count = Math.min(Math.max(dto.count || 5, 1), 20)
    const topic = dto.topic || 'Core Concepts'

    let contextPrompt = ''
    if (dto.sourceIds && dto.sourceIds.length > 0) {
      const { formattedContext } = this.retriever.retrieve(
        dto.workspaceId,
        topic,
        { limit: 5, sourceIds: dto.sourceIds }
      )
      if (formattedContext) {
        contextPrompt = `\nReference material:\n${formattedContext}\n`
      }
    }

    const systemPrompt = `You are a learning specialist. Generate flashcards that test core facts, terms, definitions, and concepts.
You must return ONLY a single valid JSON object with NO markdown formatting outside the code block or explanation.
Format:
{
  "cards": [
    {
      "front": "Concise prompt, question, or term",
      "back": "Clear, informative explanation or definition",
      "difficulty": "medium"
    }
  ]
}
Requirements:
- Exactly ${count} high-quality flashcards.
- Front should be prompt-style, back should be clear and memorable.`

    const userPrompt = `Create ${count} flashcards on topic "${topic}".${contextPrompt}`

    const { text } = await this.aiGateway.chat(
      {
        modelId: '',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.5
      },
      dto.modelId
    )

    const cleanJson = this.extractJson(text)
    let parsed: z.infer<typeof FlashcardListSchema>
    try {
      const raw = JSON.parse(cleanJson)
      parsed = FlashcardListSchema.parse(raw)
    } catch (err) {
      throw createAppError(
        'VALIDATION',
        `AI generated invalid flashcard format: ${err instanceof Error ? err.message : String(err)}`
      )
    }

    const now = new Date().toISOString()
    const newCards: Flashcard[] = parsed.cards.map((c) => ({
      id: crypto.randomUUID(),
      workspaceId: dto.workspaceId,
      front: c.front.trim(),
      back: c.back.trim(),
      difficulty: c.difficulty,
      reviewCount: 0,
      correctCount: 0,
      incorrectCount: 0,
      nextReviewAt: null,
      createdAt: now,
      updatedAt: now
    }))

    this.flashcardRepo.createBatch(newCards)
    return newCards
  }

  review(dto: ReviewFlashcardDTO): Flashcard {
    return this.flashcardRepo.recordReview(dto.flashcardId, dto.isCorrect)
  }

  delete(id: string): boolean {
    return this.flashcardRepo.delete(id)
  }

  private extractJson(text: string): string {
    const fenced = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/)
    if (fenced) return fenced[1].trim()
    const start = text.indexOf('{')
    const end = text.lastIndexOf('}')
    if (start !== -1 && end !== -1 && end > start) {
      return text.slice(start, end + 1).trim()
    }
    return text.trim()
  }
}
