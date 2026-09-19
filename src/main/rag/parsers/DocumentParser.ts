export interface ParsedSection {
  title: string
  content: string
  page?: number
}

export interface ParsedDocument {
  title?: string
  content: string
  pageCount?: number
  sections?: ParsedSection[]
}

export interface DocumentParser {
  supports(mimeType?: string, extension?: string): boolean
  parse(filePath: string, buffer?: Buffer): Promise<ParsedDocument>
}
