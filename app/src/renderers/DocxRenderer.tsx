import { createScrollRenderer } from './ScrollRenderer'
import { parseDocxFile } from '../utils/docxParser'

const DocxRenderer = createScrollRenderer(
  async (book) => {
    const fileBuffer = await window.electronAPI.readFile(book.filePath)
    if (!fileBuffer) throw new Error('Cannot read file')
    const arrayBuffer = fileBuffer.buffer.slice(fileBuffer.byteOffset, fileBuffer.byteOffset + fileBuffer.byteLength) as ArrayBuffer
    const result = await parseDocxFile(arrayBuffer)
    return { html: result.html, toc: [] }
  },
  'docx-content',
  (isDark) => `
    .docx-content h1 { font-size: 1.8em; margin: 1em 0 0.5em; font-weight: bold; }
    .docx-content h2 { font-size: 1.5em; margin: 0.8em 0 0.4em; font-weight: bold; }
    .docx-content h3 { font-size: 1.2em; margin: 0.6em 0 0.3em; font-weight: bold; }
    .docx-content p { margin: 0.5em 0; }
    .docx-content ul, .docx-content ol { margin: 0.5em 0; padding-left: 2em; }
    .docx-content li { margin: 0.25em 0; }
    .docx-content table { border-collapse: collapse; width: 100%; margin: 1em 0; }
    .docx-content th, .docx-content td { border: 1px solid ${isDark ? '#444' : '#ddd'}; padding: 0.5em; }
    .docx-content img { max-width: 100%; height: auto; }
  `
)

export default DocxRenderer
