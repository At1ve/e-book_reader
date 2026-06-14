import { createScrollRenderer } from './ScrollRenderer'
import { parseMdFile } from '../utils/mdParser'
import type { RendererProps } from './types'

const MdRenderer = createScrollRenderer(
  async (book) => {
    const fileBuffer = await window.electronAPI.readFile(book.filePath)
    if (!fileBuffer) throw new Error('Cannot read file')
    const arrayBuffer = fileBuffer.buffer.slice(fileBuffer.byteOffset, fileBuffer.byteOffset + fileBuffer.byteLength) as ArrayBuffer
    const uint8Array = new Uint8Array(arrayBuffer)
    const fakeFile = new File([uint8Array], book.title + '.md', { type: 'text/markdown' })
    const result = await parseMdFile(fakeFile)
    return { html: result.html, toc: result.toc }
  },
  'markdown-content',
  (isDark, codeBg) => `
    .markdown-content h1 { font-size: 1.8em; margin: 1em 0 0.5em; font-weight: bold; border-bottom: 1px solid ${isDark ? '#444' : '#ddd'}; padding-bottom: 0.3em; }
    .markdown-content h2 { font-size: 1.5em; margin: 0.8em 0 0.4em; font-weight: bold; border-bottom: 1px solid ${isDark ? '#444' : '#ddd'}; padding-bottom: 0.2em; }
    .markdown-content h3 { font-size: 1.2em; margin: 0.6em 0 0.3em; font-weight: bold; }
    .markdown-content h4, .markdown-content h5, .markdown-content h6 { font-size: 1em; margin: 0.5em 0; font-weight: bold; }
    .markdown-content p { margin: 0.5em 0; }
    .markdown-content code { background: ${codeBg}; padding: 0.2em 0.4em; border-radius: 3px; font-family: Consolas, monospace; font-size: 0.9em; }
    .markdown-content pre { background: ${codeBg}; padding: 1em; border-radius: 6px; overflow-x: auto; margin: 1em 0; }
    .markdown-content pre code { background: none; padding: 0; }
    .markdown-content blockquote { border-left: 3px solid ${isDark ? '#555' : '#ccc'}; padding-left: 1em; margin: 1em 0; color: ${isDark ? '#999' : '#666'}; }
    .markdown-content ul, .markdown-content ol { margin: 0.5em 0; padding-left: 2em; }
    .markdown-content li { margin: 0.25em 0; }
    .markdown-content a { color: #3b82f6; text-decoration: none; }
    .markdown-content img { max-width: 100%; height: auto; }
    .markdown-content hr { border: none; border-top: 1px solid ${isDark ? '#444' : '#ddd'}; margin: 1em 0; }
    .markdown-content table { border-collapse: collapse; width: 100%; margin: 1em 0; }
    .markdown-content th, .markdown-content td { border: 1px solid ${isDark ? '#444' : '#ddd'}; padding: 0.5em; }
    .markdown-content th { background: ${codeBg}; }
  `
)

export default MdRenderer
