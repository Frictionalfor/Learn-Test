/**
 * Extracts and cleans JSON content from AI model outputs,
 * stripping Markdown code fences (```json ... ```) or extracting
 * the outermost object or array.
 */
export function extractJson(text: string): string {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/)
  if (fenced) return fenced[1].trim()

  const objStart = text.indexOf('{')
  const objEnd = text.lastIndexOf('}')
  const arrStart = text.indexOf('[')
  const arrEnd = text.lastIndexOf(']')

  // If array starts before object (or object doesn't exist), prefer array slice
  if (arrStart !== -1 && (objStart === -1 || arrStart < objStart) && arrEnd > arrStart) {
    return text.slice(arrStart, arrEnd + 1).trim()
  }

  if (objStart !== -1 && objEnd !== -1 && objEnd > objStart) {
    return text.slice(objStart, objEnd + 1).trim()
  }

  return text.trim()
}
