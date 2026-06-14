import { createScrollRenderer } from './ScrollRenderer'
import { parseAzw3File } from '../utils/azw3Parser'

const Azw3Renderer = createScrollRenderer(
  async (book) => {
    const fileBuffer = await window.electronAPI.readFile(book.filePath)
    if (!fileBuffer) throw new Error('Cannot read file')
    const arrayBuffer = fileBuffer.buffer.slice(fileBuffer.byteOffset, fileBuffer.byteOffset + fileBuffer.byteLength) as ArrayBuffer
    const result = await parseAzw3File(arrayBuffer)
    return { html: result.html, toc: result.toc }
  },
  'azw3-content',
  () => `
    .azw3-content h1 { font-size: 1.8em; margin: 1em 0 0.5em; font-weight: bold; }
    .azw3-content h2 { font-size: 1.5em; margin: 0.8em 0 0.4em; font-weight: bold; }
    .azw3-content h3 { font-size: 1.2em; margin: 0.6em 0 0.3em; font-weight: bold; }
    .azw3-content p { margin: 0.5em 0; }
    .azw3-content img { max-width: 100%; height: auto; }
  `
)

export default Azw3Renderer
