export type SearchResultType = 'source' | 'note' | 'flashcard' | 'test' | 'message'

export interface SearchResultItem {
  id: string
  type: SearchResultType
  title: string
  snippet: string
  workspaceId: string
}
