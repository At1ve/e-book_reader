export interface ParsedFB2 {
  html: string
  title: string
  author: string
  toc: { id: string; text: string; level: number }[]
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export async function parseFb2File(fileBuffer: ArrayBuffer): Promise<ParsedFB2> {
  const decoder = new TextDecoder('utf-8')
  const xml = decoder.decode(fileBuffer)
  const parser = new DOMParser()
  const doc = parser.parseFromString(xml, 'text/xml')

  const title =
    doc.querySelector('description > title-info > book-title')?.textContent?.trim() || '未知书名'

  const authorEl = doc.querySelector('description > title-info > author')
  let author = '未知作者'
  if (authorEl) {
    const fn = authorEl.querySelector('first-name')?.textContent || ''
    const ln = authorEl.querySelector('last-name')?.textContent || ''
    author = [fn, ln].filter(Boolean).join(' ') || '未知作者'
  }

  const body = doc.querySelector('body')
  let html = ''
  const toc: { id: string; text: string; level: number }[] = []

  if (body) {
    const sections = body.querySelectorAll(':scope > section')
    for (const section of sections) {
      const sectionTitle = section.querySelector(':scope > title > p')?.textContent?.trim()
      if (sectionTitle) {
        const id = 'sec-' + toc.length
        toc.push({ id, text: sectionTitle, level: 1 })
        html += `<h2 id="${id}">${escapeHtml(sectionTitle)}</h2>\n`
      }
      const paragraphs = section.querySelectorAll(':scope > p')
      for (const p of paragraphs) {
        const text = p.textContent?.trim()
        if (text) html += `<p>${escapeHtml(text)}</p>\n`
      }
      const subSections = section.querySelectorAll(':scope > section')
      for (const sub of subSections) {
        const subTitle = sub.querySelector(':scope > title > p')?.textContent?.trim()
        if (subTitle) {
          const id = 'sec-' + toc.length
          toc.push({ id, text: subTitle, level: 2 })
          html += `<h3 id="${id}">${escapeHtml(subTitle)}</h3>\n`
        }
        const subPs = sub.querySelectorAll(':scope > p')
        for (const p of subPs) {
          const text = p.textContent?.trim()
          if (text) html += `<p>${escapeHtml(text)}</p>\n`
        }
      }
    }
  }

  if (!html) html = '<p>无法解析内容</p>'

  return { html, title, author, toc }
}

export function calculateProgress(scrollTop: number, scrollHeight: number, clientHeight: number): number {
  if (scrollHeight <= clientHeight) return 100
  return Math.min(100, Math.max(0, (scrollTop / (scrollHeight - clientHeight)) * 100))
}
