import React from 'react'

interface ProseProps {
  content: string
  className?: string
}

export const Prose: React.FC<ProseProps> = ({ content, className }) => {
  const lines = content.split('\n')
  const elements: React.ReactNode[] = []
  let inCode = false
  let codeLines: string[] = []
  let keyIdx = 0

  const renderInline = (text: string): React.ReactNode => {
    const parts = text.split(/(`[^`]+`)/g)
    return parts.map((part, i) => {
      if (part.startsWith('`') && part.endsWith('`')) {
        return (
          <code
            key={i}
            className="px-1.5 py-0.5 rounded bg-[var(--canvas-subtle)] border border-[var(--border-subtle)] font-mono text-xs"
          >
            {part.slice(1, -1)}
          </code>
        )
      }
      const boldParts = part.split(/(\*\*[^*]+\*\*)/g)
      return boldParts.map((bp, j) => {
        if (bp.startsWith('**') && bp.endsWith('**')) {
          return <strong key={`${i}-${j}`}>{bp.slice(2, -2)}</strong>
        }
        const italicParts = bp.split(/(\*[^*]+\*)/g)
        return italicParts.map((ip, k) => {
          if (ip.startsWith('*') && ip.endsWith('*') && !ip.startsWith('**')) {
            return <em key={`${i}-${j}-${k}`}>{ip.slice(1, -1)}</em>
          }
          return <span key={`${i}-${j}-${k}`}>{ip}</span>
        })
      })
    })
  }

  lines.forEach((line) => {
    if (line.trim().startsWith('```')) {
      if (inCode) {
        elements.push(
          <pre
            key={`code-${keyIdx++}`}
            className="p-3.5 rounded-md bg-[var(--canvas-subtle)] border border-[var(--border-default)] font-mono text-xs overflow-x-auto my-2.5 text-[var(--text-primary)]"
          >
            <code>{codeLines.join('\n')}</code>
          </pre>
        )
        codeLines = []
        inCode = false
      } else {
        inCode = true
      }
      return
    }

    if (inCode) {
      codeLines.push(line)
      return
    }

    if (line.startsWith('### ')) {
      elements.push(
        <h4 key={`h-${keyIdx++}`} className="text-sm font-serif font-bold text-[var(--text-primary)] mt-3 mb-1">
          {renderInline(line.replace('### ', ''))}
        </h4>
      )
    } else if (line.startsWith('## ') || line.startsWith('# ')) {
      elements.push(
        <h3 key={`h-${keyIdx++}`} className="text-base font-serif font-bold text-[var(--text-primary)] mt-4 mb-1.5 border-b border-[var(--border-subtle)] pb-1">
          {renderInline(line.replace(/^#+\s+/, ''))}
        </h3>
      )
    } else if (line.startsWith('> ')) {
      elements.push(
        <blockquote
          key={`bq-${keyIdx++}`}
          className="pl-4 py-1 my-2 border-l-2 border-[var(--accent)] text-[var(--text-secondary)] italic font-serif text-sm bg-[var(--accent-subtle)]/40 rounded-r-lg"
        >
          {renderInline(line.replace('> ', ''))}
        </blockquote>
      )
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      const item = line.replace(/^[-*]\s+/, '')
      elements.push(
        <li key={`li-${keyIdx++}`} className="ml-4 list-disc text-[14px] font-serif leading-relaxed text-[var(--text-primary)] my-0.5">
          {renderInline(item)}
        </li>
      )
    } else if (line.trim() === '') {
      elements.push(<div key={`sp-${keyIdx++}`} className="h-2" />)
    } else {
      elements.push(
        <p key={`p-${keyIdx++}`} className="text-[14px] leading-relaxed font-serif text-[var(--text-primary)] my-1 selection:bg-[var(--accent)] selection:text-white">
          {renderInline(line)}
        </p>
      )
    }
  })

  return <div className={`space-y-0.5 ${className || ''}`}>{elements}</div>
}
