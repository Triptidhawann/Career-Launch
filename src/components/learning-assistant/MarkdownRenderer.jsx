import { memo, useMemo, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import hljs from 'highlight.js/lib/common'
import { Check, Copy, Terminal } from 'lucide-react'
import 'katex/dist/katex.min.css'

/**
 * CodeBlock with syntax highlighting (highlight.js), language label, and copy-to-clipboard.
 */
export const CodeBlock = memo(function CodeBlock({ code, language = '' }) {
  const [copied, setCopied] = useState(false)
  const normalizedLang = (language || '').trim().toLowerCase()

  const highlightedHtml = useMemo(() => {
    try {
      if (normalizedLang && hljs.getLanguage(normalizedLang)) {
        return hljs.highlight(code, { language: normalizedLang, ignoreIllegals: true }).value
      }
      return hljs.highlightAuto(code).value
    } catch {
      return null
    }
  }, [code, normalizedLang])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard fallback ignored if blocked by browser permissions
    }
  }

  return (
    <div className="cl-codeblock">
      <div className="cl-codeblock__header">
        <span className="cl-codeblock__lang">
          <Terminal size={12} aria-hidden="true" />
          <span>{normalizedLang || 'code'}</span>
        </span>
        <button
          type="button"
          className="cl-codeblock__copy"
          onClick={handleCopy}
          aria-label="Copy code to clipboard"
        >
          {copied ? (
            <>
              <Check size={13} color="#879477" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy size={13} />
              <span>Copy code</span>
            </>
          )}
        </button>
      </div>
      <pre className="cl-codeblock__pre">
        {highlightedHtml ? (
          <code
            className={`hljs ${normalizedLang ? `language-${normalizedLang}` : ''}`}
            dangerouslySetInnerHTML={{ __html: highlightedHtml }}
          />
        ) : (
          <code>{code}</code>
        )}
      </pre>
    </div>
  )
})

/**
 * Rich Markdown renderer supporting GFM tables, lists, blockquotes, KaTeX math,
 * inline code, and syntax-highlighted fenced code blocks.
 */
export const MarkdownRenderer = memo(function MarkdownRenderer({ content, isStreaming = false }) {
  if (!content) return null

  return (
    <div className={`cl-markdown ${isStreaming ? 'cl-markdown--streaming' : ''}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          pre({ children }) {
            return <>{children}</>
          },
          code({ className, children, ...props }) {
            const match = /language-([\w-]+)/.exec(className || '')
            const rawCode = String(children).replace(/\n$/, '')
            const isBlock = Boolean(match) || rawCode.includes('\n')

            if (isBlock) {
              return <CodeBlock code={rawCode} language={match ? match[1] : ''} />
            }

            return (
              <code className="cl-inline-code" {...props}>
                {children}
              </code>
            )
          },
          table({ children }) {
            return (
              <div className="cl-table-wrap">
                <table className="cl-table">{children}</table>
              </div>
            )
          },
          a({ href, children }) {
            return (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="cl-link"
              >
                {children}
              </a>
            )
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
})
