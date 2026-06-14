import { createScrollRenderer } from './ScrollRenderer'
import { parseFb2File } from '../utils/fb2Parser'

const Fb2Renderer = createScrollRenderer(
  async (book) => {
    const fileBuffer = await window.electronAPI.readFile(book.filePath)
    if (!fileBuffer) throw new Error('Cannot read file')
    const arrayBuffer = fileBuffer.buffer.slice(fileBuffer.byteOffset, fileBuffer.byteOffset + fileBuffer.byteLength) as ArrayBuffer
    const result = await parseFb2File(arrayBuffer)
    return { html: result.html, toc: result.toc.map((t) => ({ id: t.id, text: t.text, level: t.level })) }
  },
  'fb2-content',
  () => `
    .fb2-content h2 { font-size: 1.5em; margin: 1em 0 0.5em; font-weight: bold; }
    .fb2-content h3 { font-size: 1.2em; margin: 0.8em 0 0.4em; font-weight: bold; }
    .fb2-content p { margin: 0.5em 0; text-indent: 2em; }
  `
)

export default Fb2Renderer
