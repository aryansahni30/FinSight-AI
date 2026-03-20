/**
 * markdown.js — Simple markdown-to-HTML renderer for agent reports.
 *
 * Handles: ## headings, # headings, **bold**, *italic*, `code`,
 * bullet lists (* or -), numbered lists, and paragraph breaks.
 */

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function inlineMd(str) {
  return escHtml(str)
    .replace(/\*\*(.+?)\*\*/g, '<strong class="text-gray-100 font-semibold">$1</strong>')
    .replace(/\*(.+?)\*/g,     '<em class="text-gray-200">$1</em>')
    .replace(/`(.+?)`/g,       '<code class="bg-gray-800 text-sky-300 px-1 rounded text-xs">$1</code>')
}

export function renderMarkdown(text) {
  if (!text) return { __html: '' }

  const lines = text.split('\n')
  const out = []
  let listType = null // 'ul' | 'ol' | null

  const closeList = () => {
    if (listType) { out.push(`</${listType}>`) ; listType = null }
  }

  for (const line of lines) {
    // ## Heading
    if (line.startsWith('## ')) {
      closeList()
      out.push(`<h3 class="text-sm font-bold text-gray-100 mt-3 mb-1">${inlineMd(line.slice(3))}</h3>`)
      continue
    }
    // # Heading
    if (line.startsWith('# ')) {
      closeList()
      out.push(`<h2 class="text-base font-bold text-white mt-3 mb-1">${inlineMd(line.slice(2))}</h2>`)
      continue
    }
    // Bullet list
    if (/^[*-]\s/.test(line)) {
      if (listType !== 'ul') { closeList(); out.push('<ul class="list-disc list-inside space-y-0.5 my-1 pl-1">'); listType = 'ul' }
      out.push(`<li class="text-sm text-gray-300 leading-relaxed">${inlineMd(line.replace(/^[*-]\s/, ''))}</li>`)
      continue
    }
    // Numbered list
    if (/^\d+\.\s/.test(line)) {
      if (listType !== 'ol') { closeList(); out.push('<ol class="list-decimal list-inside space-y-0.5 my-1 pl-1">'); listType = 'ol' }
      out.push(`<li class="text-sm text-gray-300 leading-relaxed">${inlineMd(line.replace(/^\d+\.\s/, ''))}</li>`)
      continue
    }
    // Blank line
    if (line.trim() === '') {
      closeList()
      out.push('<div class="h-2"></div>')
      continue
    }
    // Normal paragraph
    closeList()
    out.push(`<p class="text-sm text-gray-300 leading-relaxed">${inlineMd(line)}</p>`)
  }

  closeList()
  return { __html: out.join('') }
}
