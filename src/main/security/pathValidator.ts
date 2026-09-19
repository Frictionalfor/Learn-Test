import path from 'path'
import fs from 'fs'

export class PathValidator {
  /**
   * Validates that targetPath stays strictly inside baseDir to prevent path traversal.
   */
  static isInsideDirectory(baseDir: string, targetPath: string): boolean {
    const resolvedBase = path.resolve(baseDir)
    const resolvedTarget = path.resolve(targetPath)
    return (
      resolvedTarget === resolvedBase ||
      resolvedTarget.startsWith(resolvedBase + path.sep)
    )
  }

  /**
   * Ensures an allowed file exists and is a regular file.
   */
  static validateExistingFile(filePath: string): boolean {
    const resolved = path.resolve(filePath)
    if (!fs.existsSync(resolved)) {
      return false
    }
    const stat = fs.statSync(resolved)
    return stat.isFile()
  }

  /**
   * Sanitizes a filename to prevent invalid filesystem characters.
   */
  static sanitizeFilename(fileName: string): string {
    return fileName.replace(/[^a-zA-Z0-9._\- ]/g, '_').trim()
  }
}
