import type { Book, Annotation } from '../types'

export function exportAnnotationsAsMarkdown(book: Book): string {
  const annotations = book.annotations || []
  if (annotations.length === 0) return `# ${book.title} - 标注导出\n\n无标注`

  let md = `# ${book.title} - 标注导出\n\n`
  md += `**作者**: ${book.author}\n`
  md += `**导出时间**: ${new Date().toLocaleString()}\n`
  md += `**标注总数**: ${annotations.length}\n\n---\n\n`

  const sorted = [...annotations].sort((a, b) => a.time - b.time)

  for (const ann of sorted) {
    const typeLabel = ann.type === 'highlight' ? '🟡 高亮' : ann.type === 'underline' ? '✏️ 下划线' : '📝 笔记'
    md += `### ${typeLabel}\n\n`
    md += `> ${ann.text}\n\n`
    if (ann.note) md += `**笔记**: ${ann.note}\n\n`
    md += `*${new Date(ann.time).toLocaleString()}*\n\n---\n\n`
  }

  return md
}

export function exportAnnotationsAsTxt(book: Book): string {
  const annotations = book.annotations || []
  if (annotations.length === 0) return `${book.title} - 标注导出\n\n无标注`

  let txt = `${book.title} - 标注导出\n`
  txt += `作者: ${book.author}\n`
  txt += `导出时间: ${new Date().toLocaleString()}\n`
  txt += `标注总数: ${annotations.length}\n`
  txt += `${'='.repeat(40)}\n\n`

  const sorted = [...annotations].sort((a, b) => a.time - b.time)

  for (const ann of sorted) {
    const typeLabel = ann.type === 'highlight' ? '高亮' : ann.type === 'underline' ? '下划线' : '笔记'
    txt += `[${typeLabel}] ${new Date(ann.time).toLocaleString()}\n`
    txt += `  ${ann.text}\n`
    if (ann.note) txt += `  笔记: ${ann.note}\n`
    txt += '\n'
  }

  return txt
}
