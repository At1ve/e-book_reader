import mammoth from 'mammoth'

export interface ParsedDOCX {
  html: string
  title: string
  author: string
}

export async function parseDocxFile(fileBuffer: ArrayBuffer): Promise<ParsedDOCX> {
  const result = await mammoth.convertToHtml(
    { arrayBuffer: fileBuffer },
    {
      styleMap: [
        "p[style-name='Heading 1'] => h1:fresh",
        "p[style-name='Heading 2'] => h2:fresh",
        "p[style-name='Heading 3'] => h3:fresh",
        "p[style-name='Heading 4'] => h4:fresh",
      ],
    }
  )

  let title = '未知书名'
  let author = '未知作者'

  if (result.value) {
    const h1Match = result.value.match(/<h1[^>]*>(.*?)<\/h1>/i)
    if (h1Match) title = h1Match[1].replace(/<[^>]+>/g, '').trim()
    const authorMatch = result.value.match(/作者[：:]\s*(.+?)(?:<br|<p|\n|$)/i)
    if (authorMatch) author = authorMatch[1].replace(/<[^>]+>/g, '').trim()
  }

  return { html: result.value, title, author }
}
