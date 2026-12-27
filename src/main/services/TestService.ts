import crypto from 'crypto'
import { z } from 'zod'
import type { TestRepository } from '../database/repositories/TestRepository'
import type { Retriever } from '../rag/retriever'
import type { AIGateway } from '../ai/AIGateway'
import type {
  Test,
  Question,
  GenerateTestDTO,
  SubmitTestDTO,
  TestResult,
  Answer,
  QuestionType
} from '@shared/types/test'
import { createAppError } from '@shared/types/error'
import { extractJson } from '../utils/jsonExtractor'
import { sanitizeErrorMessage } from '../utils/errorNormalizer'

const QuestionSchema = z.object({
  type: z.enum(['mcq', 'true_false', 'short_answer']).default('mcq'),
  question: z.string().min(5),
  options: z.array(z.string().min(1)).optional().default([]),
  correctAnswer: z.string().min(1),
  explanation: z.string().optional(),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium')
})

const TestPayloadSchema = z.object({
  title: z.string().min(1),
  questions: z.array(QuestionSchema).min(1)
})

export class TestService {
  constructor(
    private testRepo: TestRepository,
    private retriever: Retriever,
    private aiGateway: AIGateway
  ) {}

  list(workspaceId: string): Test[] {
    return this.testRepo.list(workspaceId)
  }

  get(testId: string): { test: Test; questions: Question[] } | null {
    return this.testRepo.get(testId)
  }

  async generateTest(dto: GenerateTestDTO): Promise<Test> {
    const count = Math.min(Math.max(dto.questionCount || 5, 1), 20)
    const difficulty = dto.difficulty || 'medium'
    const topic = dto.topic || 'General Concepts'
    const allowedTypes: QuestionType[] =
      dto.types && dto.types.length > 0 ? dto.types : ['mcq']

    // Retrieve context from sources if requested
    let contextPrompt = ''
    if (dto.sourceIds && dto.sourceIds.length > 0) {
      const { formattedContext } = await this.retriever.retrieveHybrid(
        dto.workspaceId,
        topic,
        { limit: 6, sourceIds: dto.sourceIds }
      )
      if (formattedContext) {
        contextPrompt = `\nUse the following reference material to formulate questions:\n${formattedContext}\n`
      }
    }

    const typesDescription = allowedTypes
      .map((t) => {
        if (t === 'mcq') return '- "mcq": 4 options, correctAnswer must match one of the 4 options exactly'
        if (t === 'true_false') return '- "true_false": options must be ["True", "False"], correctAnswer must be "True" or "False"'
        if (t === 'short_answer') return '- "short_answer": options must be [], correctAnswer must be concise term or answer phrase'
        return ''
      })
      .filter(Boolean)
      .join('\n')

    const systemPrompt = `You are an expert assessment designer and academic examiner.
Generate a structured examination test in valid JSON format.
You must return ONLY a single valid JSON object with NO preamble or explanation.
Format:
{
  "title": "A concise descriptive test title",
  "questions": [
    {
      "type": "${allowedTypes[0]}",
      "question": "Clear question text?",
      "options": ["Option 1", "Option 2", "Option 3", "Option 4"],
      "correctAnswer": "Option 1",
      "explanation": "Why this answer is correct",
      "difficulty": "${difficulty}"
    }
  ]
}

Supported question types for this exam:
${typesDescription}

Strict validation requirements:
- Exactly ${count} questions.
- Difficulty should be "${difficulty}".
- Questions must be unambiguous, factually grounded, and test genuine understanding.`

    const userPrompt = `Generate a ${difficulty} test with ${count} questions on "${topic}".${contextPrompt}`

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

    // Parse and validate AI output
    const cleanJson = extractJson(text)
    let parsed: z.infer<typeof TestPayloadSchema>
    try {
      const raw = JSON.parse(cleanJson)
      parsed = TestPayloadSchema.parse(raw)
    } catch (err) {
      throw createAppError(
        'VALIDATION',
        `AI generated invalid test structure: ${err instanceof Error ? err.message : String(err)}`
      )
    }

    // Domain validation (Rule 20): Validate according to question type
    const validatedQuestions: Question[] = []
    const testId = crypto.randomUUID()
    const now = new Date().toISOString()
    let skippedCount = 0
    const questionStems = new Set<string>()

    const appendValidatedQuestions = (
      questions: z.infer<typeof QuestionSchema>[]
    ): number => {
      let skipped = 0
      for (const q of questions) {
        if (validatedQuestions.length >= count) break

        const question = q.question.trim()
        const stem = question.toLowerCase()
        if (questionStems.has(stem)) {
          continue
        }

        const qType = q.type || 'mcq'
        if (qType === 'mcq') {
          const trimmedOptions = (q.options || []).map((o) => o.trim()).filter(Boolean)
          const trimmedAnswer = q.correctAnswer.trim()
          const matchIndex = trimmedOptions.findIndex(
            (o) => o.toLowerCase() === trimmedAnswer.toLowerCase()
          )
          if (matchIndex === -1 || trimmedOptions.length < 2) {
            skipped++
            continue
          }

          validatedQuestions.push({
            id: crypto.randomUUID(),
            testId,
            type: 'mcq',
            question,
            options: trimmedOptions,
            correctAnswer: trimmedOptions[matchIndex],
            explanation: q.explanation?.trim(),
            difficulty: q.difficulty,
            createdAt: now
          })
        } else if (qType === 'true_false') {
          const trimmedAnswer = q.correctAnswer.trim().toLowerCase()
          const normalizedAnswer =
            trimmedAnswer === 'true' ? 'True' : trimmedAnswer === 'false' ? 'False' : null
          if (!normalizedAnswer) {
            skipped++
            continue
          }

          validatedQuestions.push({
            id: crypto.randomUUID(),
            testId,
            type: 'true_false',
            question,
            options: ['True', 'False'],
            correctAnswer: normalizedAnswer,
            explanation: q.explanation?.trim(),
            difficulty: q.difficulty,
            createdAt: now
          })
        } else if (qType === 'short_answer') {
          if (!q.correctAnswer.trim()) {
            skipped++
            continue
          }

          validatedQuestions.push({
            id: crypto.randomUUID(),
            testId,
            type: 'short_answer',
            question,
            options: [],
            correctAnswer: q.correctAnswer.trim(),
            explanation: q.explanation?.trim(),
            difficulty: q.difficulty,
            createdAt: now
          })
        }

        if (validatedQuestions.at(-1)?.question === question) {
          questionStems.add(stem)
        }
      }

      return skipped
    }

    skippedCount += appendValidatedQuestions(parsed.questions)

    let supplementError: string | undefined
    if (validatedQuestions.length < count && parsed.questions.length < count) {
      const missingCount = count - validatedQuestions.length
      const existingQuestions = validatedQuestions.map((q) => `- ${q.question}`).join('\n')
      const supplementSystemPrompt = systemPrompt.replace(
        `- Exactly ${count} questions.`,
        `- Generate exactly ${missingCount} additional questions. Do not repeat these question stems:\n${existingQuestions || '- None'}`
      )

      try {
        const { text: supplementText } = await this.aiGateway.chat(
          {
            modelId: '',
            messages: [
              { role: 'system', content: supplementSystemPrompt },
              {
                role: 'user',
                content: `The first response produced ${validatedQuestions.length} valid question(s). Generate exactly ${missingCount} additional, distinct question(s) on "${topic}".${contextPrompt}`
              }
            ],
            temperature: 0.5
          },
          dto.modelId
        )
        const supplement = TestPayloadSchema.parse(
          JSON.parse(extractJson(supplementText))
        )
        skippedCount += appendValidatedQuestions(supplement.questions)
      } catch (err) {
        supplementError = sanitizeErrorMessage(
          err instanceof Error ? err.message : String(err)
        )
        console.warn(`[TestService] Supplemental question generation failed: ${supplementError}`)
      }
    }

    if (validatedQuestions.length === 0) {
      throw createAppError(
        'VALIDATION',
        'Could not validate any questions from AI response. Please try again.'
      )
    }

    let generationWarning: string | undefined
    if (validatedQuestions.length < count) {
      const missingCount = count - validatedQuestions.length
      if (supplementError) {
        generationWarning = `Generated ${validatedQuestions.length} of ${count} requested questions. Could not generate ${missingCount} more: ${supplementError}`
      } else if (skippedCount > 0) {
        generationWarning = `Generated ${validatedQuestions.length} of ${count} requested questions (${skippedCount} malformed item${skippedCount === 1 ? '' : 's'} discarded).`
      } else {
        generationWarning = `Generated ${validatedQuestions.length} of ${count} requested questions (${missingCount} fewer than requested by the model).`
      }
      console.warn(`[TestService] ${generationWarning}`)
    }

    const test: Test = {
      id: testId,
      workspaceId: dto.workspaceId,
      title: dto.title || parsed.title || `${topic} Test`,
      questionCount: validatedQuestions.length,
      difficulty,
      timeLimitSeconds: dto.timeLimitSeconds || validatedQuestions.length * 60,
      createdAt: now,
      requestedQuestionCount: count,
      generationWarning
    }

    this.testRepo.createTest(test, validatedQuestions)
    return test
  }

  submit(dto: SubmitTestDTO): TestResult {
    const record = this.testRepo.get(dto.testId)
    if (!record) {
      throw createAppError('DATABASE', `Test ${dto.testId} not found`)
    }

    const now = new Date().toISOString()
    const questions = record.questions
    let correctCount = 0
    const answers: Answer[] = []

    for (const q of questions) {
      const userSub = dto.answers.find((a) => a.questionId === q.id)
      const userAnswer = userSub ? userSub.userAnswer.trim() : ''
      const isCorrect =
        userAnswer.toLowerCase() === q.correctAnswer.trim().toLowerCase()

      if (isCorrect) correctCount++

      answers.push({
        id: crypto.randomUUID(),
        questionId: q.id,
        userAnswer,
        isCorrect,
        responseTimeMs: userSub?.responseTimeMs,
        answeredAt: now
      })
    }

    const totalCount = questions.length
    const score = correctCount
    const percentage = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0
    const passed = percentage >= 60

    this.testRepo.submitAnswers(dto.testId, answers, score, percentage)

    const updatedTest = {
      ...record.test,
      score,
      percentage,
      completedAt: now
    }

    let summary = `Scored ${score}/${totalCount} (${percentage}%). `
    if (percentage >= 80) summary += 'Excellent comprehension!'
    else if (percentage >= 60) summary += 'Good grasp, review weak areas.'
    else summary += 'Needs revision. Practice flashcards and review sources.'

    return {
      test: updatedTest,
      questions,
      answers,
      score,
      totalCount,
      correctCount,
      percentage,
      passed,
      summary
    }
  }

  delete(testId: string): boolean {
    return this.testRepo.delete(testId)
  }
}

