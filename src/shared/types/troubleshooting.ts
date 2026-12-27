export type TroubleshootingStatus = 'open' | 'resolved'

export interface TroubleshootingCase {
  id: string
  workspaceId: string
  title: string
  problem: string
  expectedBehavior: string
  observedBehavior: string
  analysis: string
  modelId: string | null
  status: TroubleshootingStatus
  outcome: string
  createdAt: string
  updatedAt: string
}

export interface CreateTroubleshootingCaseDTO {
  workspaceId: string
  title: string
  problem: string
  expectedBehavior?: string
  observedBehavior?: string
}

export interface UpdateTroubleshootingCaseDTO {
  status?: TroubleshootingStatus
  outcome?: string
}

export interface AnalyzeTroubleshootingCaseDTO {
  workspaceId: string
  modelId?: string
  sourceIds?: string[]
  useLocalOnly?: boolean
}
