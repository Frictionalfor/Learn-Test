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
  Answer
} from '@shared/types/test'
import { createAppError } from '@shared/types/error'

const QuestionSchema = z.object({
  question: z.string().min(5),
  options: z.array(z.string().min(1)).min(2).max(6),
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

    // Retrieve context from sources if requested
    let contextPrompt = ''
    if (dto.sourceIds && dto.sourceIds.length > 0) {
      const { formattedContext } = this.retriever.retrieve(
        dto.workspaceId,
        topic,
        { limit: 6, sourceIds: dto.sourceIds }
      )
      if (formattedContext) {
        contextPrompt = `\nUse the following reference material to formulate questions:\n${formattedContext}\n`
      }
    }

    const systemPrompt = `You are an expert assessment designer and academic examiner.
Generate a structured multiple-choice examination test in valid JSON format.
You must return ONLY a single valid JSON object with NO preamble or explanation.
Format:
{
  "title": "A concise descriptive test title",
  "questions": [
    {
      "question": "Clear question text?",
      "options": ["Exact Option 1", "Exact Option 2", "Exact Option 3", "Exact Option 4"],
      "correctAnswer": "Exact Option 1",
      "explanation": "Why this answer is correct",
      "difficulty": "${difficulty}"
    }
  ]
}

Strict validation requirements:
- Exactly ${count} questions.
- Each question must have 4 distinct options.
- The "correctAnswer" must MATCH EXACTLY one of the 4 strings in the options array.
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
    const cleanJson = this.extractJson(text)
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

    // Domain validation (Rule 20): Check that each correctAnswer exists in options
    const validatedQuestions: Question[] = []
    const testId = crypto.randomUUID()
    const now = new Date().toISOString()

    for (const q of parsed.questions) {
      const trimmedOptions = q.options.map((o) => o.trim())
      const trimmedAnswer = q.correctAnswer.trim()
      const matchIndex = trimmedOptions.findIndex(
        (o) => o.toLowerCase() === trimmedAnswer.toLowerCase()
      )

      if (matchIndex === -1) {
        // Correct answer does not match any option, reject question
        continue
      }

      validatedQuestions.push({
        id: crypto.randomUUID(),
        testId,
        type: 'mcq',
        question: q.question.trim(),
        options: trimmedOptions,
        correctAnswer: trimmedOptions[matchIndex],
        explanation: q.explanation?.trim(),
        difficulty: q.difficulty,
        createdAt: now
      })
    }

    if (validatedQuestions.length === 0) {
      throw createAppError(
        'VALIDATION',
        'Could not validate any questions from AI response. Please try again.'
      )
    }

    const test: Test = {
      id: testId,
      workspaceId: dto.workspaceId,
      title: dto.title || parsed.title || `${topic} Test`,
      questionCount: validatedQuestions.length,
      difficulty,
      timeLimitSeconds: dto.timeLimitSeconds || validatedQuestions.length * 60,
      createdAt: now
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
