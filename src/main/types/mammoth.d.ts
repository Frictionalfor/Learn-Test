declare module 'mammoth' {
  export interface Result {
    value: string
    messages: Array<{
      type: string
      message: string
    }>
  }

  export interface ExtractOptions {
    path?: string
    buffer?: Buffer
  }

  export function extractRawText(options: ExtractOptions): Promise<Result>
  export function convertToHtml(options: ExtractOptions): Promise<Result>
}
