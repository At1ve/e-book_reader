import JSZip from 'jszip'

export interface ParsedAZW3 {
  html: string
  title: string
  author: string
  toc: { id: string; text: string; level: number }[]
}

function readUint16(view: DataView, offset: number): number {
  return view.getUint16(offset, false)
}

function readUint32(view: DataView, offset: number): number {
  return view.getUint32(offset, false)
}

function palmDocDecompress(data: Uint8Array, recordSize: number): Uint8Array {
  const out = new Uint8Array(recordSize * 2) // generous initial size
  let outPos = 0
  let i = 0

  while (i < data.length && outPos < out.length) {
    const b = data[i++]
    if (b === 0) {
      out[outPos++] = b
    } else if (b <= 8) {
      for (let j = 0; j < b && i < data.length; j++) {
        out[outPos++] = data[i++]
      }
    } else if (b <= 0x7f) {
      out[outPos++] = b
    } else if (b <= 0xbf) {
      if (i >= data.length) break
      const next = data[i++]
      const distance = ((b << 8) | next) >> 3 & 0x7ff
      const length = (next & 7) + 3
      const start = outPos - distance
      for (let j = 0; j < length && outPos < out.length; j++) {
        if (start + j >= 0 && start + j < outPos) {
          out[outPos++] = out[start + j]
        }
      }
    } else {
      const length = b - 0xbe
      if (i >= data.length) break
      const next = data[i++]
      const distance = ((next << 8) | (b & 3)) >> 3
      const repeatLen = next & 7
      const realLen = length + repeatLen
      const start = outPos - distance
      for (let j = 0; j < realLen && outPos < out.length; j++) {
        if (start + j >= 0 && start + j < outPos) {
          out[outPos++] = out[start + j]
        }
      }
    }
  }

  return out.slice(0, outPos)
}

function decodeUtf8(bytes: Uint8Array): string {
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes)
}

function extractHrefsFromHtml(html: string): string[] {
  const hrefs: string[] = []
  const regex = /href=["']([^"']+)["']/gi
  let m: RegExpExecArray | null
  while ((m = regex.exec(html)) !== null) {
    hrefs.push(m[1])
  }
  const srcRegex = /src=["']([^"']+)["']/gi
  while ((m = srcRegex.exec(html)) !== null) {
    hrefs.push(m[1])
  }
  return hrefs
}

function flattenToc(ncxDoc: Document): { id: string; text: string; level: number }[] {
  const result: { id: string; text: string; level: number }[] = []
  const navPoints = ncxDoc.querySelectorAll('navPoint')
  navPoints.forEach((np) => {
    const id = np.getAttribute('id') || ''
    const label = np.querySelector('navLabel > text')?.textContent?.trim() || ''
    const src = np.querySelector('content')?.getAttribute('src') || ''
    const playOrder = parseInt(np.getAttribute('playOrder') || '0')
    result.push({ id: src || id, text: label, level: playOrder === 0 ? 1 : 2 })
  })
  return result
}

function findAmazonIndex(str: string, startFrom: number = 0): number {
  const markers = ['<html', '<HTML', '<?xml', '<body', '<BODY']
  let first = -1
  for (const m of markers) {
    const idx = str.indexOf(m, startFrom)
    if (idx !== -1 && (first === -1 || idx < first)) first = idx
  }
  return first
}

export async function parseAzw3File(fileBuffer: ArrayBuffer): Promise<ParsedAZW3> {
  const data = new Uint8Array(fileBuffer)
  const view = new DataView(fileBuffer)
  if (data.length < 78) throw new Error('File too small for PDB')

  const dbType = decodeUtf8(data.slice(60, 64))
  const dbCreator = decodeUtf8(data.slice(64, 68))
  if (dbType !== 'BOOK' || dbCreator !== 'MOBI') throw new Error('Not a valid MOBI/AZW3 file')

  const numRecords = readUint16(view, 76)
  if (numRecords === 0) throw new Error('No records in PDB')

  // Read record offsets
  const recordOffsets: number[] = []
  for (let i = 0; i < numRecords; i++) {
    const offset = readUint32(view, 78 + i * 8)
    recordOffsets.push(offset)
  }

  // Read MOBI header from record 0
  if (recordOffsets.length === 0) throw new Error('No record offsets found')
  const record0Start = recordOffsets[0]
  if (record0Start + 16 > data.length) throw new Error('Record 0 too small')

  const compressionType = readUint16(view, record0Start) // 1 = no compression, 2 = palmDOC, 17480 = HUFF/CDIC
  const textLength = readUint32(view, record0Start + 4)
  const recordCount = readUint16(view, record0Start + 8)
  const recordSize = readUint16(view, record0Start + 10)

  let currentOffset = record0Start + 16

  // Read MOBI header (starts after palmDOC header in record 0)
  const mobiMagic = decodeUtf8(data.slice(currentOffset, currentOffset + 4))
  if (mobiMagic !== 'MOBI') {
    // Try next 4 bytes (palmDOC header can be variable)
    currentOffset = record0Start + 16 + (readUint32(view, record0Start + 12) || 0)
  }

  const headerLength = readUint32(view, currentOffset + 20)
  const mobiType = readUint32(view, currentOffset + 24)
  const exthFlags = readUint32(view, currentOffset + 128)

  // Full name offset & length in MOBI header
  const fullNameOffset = readUint32(view, currentOffset + 84)
  const fullNameLength = readUint32(view, currentOffset + 88)

  let title = '未知书名'
  if (fullNameLength > 0 && fullNameOffset > 0) {
    const nameStart = record0Start + fullNameOffset
    if (nameStart + fullNameLength <= data.length) {
      title = decodeUtf8(data.slice(nameStart, nameStart + fullNameLength))
    }
  }

  let author = '未知作者'
  const exthStart = currentOffset + headerLength
  const hasExth = (exthFlags & 0x40) !== 0

  if (hasExth && exthStart + 12 <= data.length) {
    const exthMagic = decodeUtf8(data.slice(exthStart, exthStart + 4))
    if (exthMagic === 'EXTH') {
      const exthLength = readUint32(view, exthStart + 4)
      const recordCount_field = readUint32(view, exthStart + 8)
      let pos = exthStart + 12
      for (let i = 0; i < Math.min(recordCount_field, 50) && pos + 8 <= exthStart + exthLength; i++) {
        const recordType = readUint32(view, pos)
        const recordLen = readUint32(view, pos + 4)
        if (pos + 8 + recordLen > data.length) break
        if (recordLen > 1024) break
        if (recordType === 100) { // Author
          author = decodeUtf8(data.slice(pos + 8, pos + 8 + recordLen - 8))
        }
        pos += 8 + recordLen
      }
    }
  }

  // Try to find KF8 (AZW3) data — look for skeleton ZIP boundary
  // The KF8 container typically starts with a RESC record marker
  let htmlContent = ''
  const toc: { id: string; text: string; level: number }[] = []

  // Collect all record data boundaries
  const recordEnds: number[] = []
  for (let i = 0; i < recordOffsets.length; i++) {
    const start = recordOffsets[i]
    const end = i + 1 < recordOffsets.length ? recordOffsets[i + 1] : data.length
    recordEnds.push(end)
  }

  // Strategy: Look for KF8 ZIP data by scanning for ZIP local file header signature
  // The KF8 boundary is often near the latter part of the file
  const kf8Magic = new Uint8Array([0x50, 0x4b, 0x03, 0x04]) // ZIP local file header
  let kf8Boundary = -1
  for (let i = Math.floor(data.length / 3); i < data.length - 4; i++) {
    if (data[i] === 0x50 && data[i + 1] === 0x4b && data[i + 2] === 0x03 && data[i + 3] === 0x04) {
      kf8Boundary = i
      break
    }
  }

  if (kf8Boundary > 0) {
    try {
      const zipData = data.slice(kf8Boundary)
      const zip = await JSZip.loadAsync(zipData)
      // Find OPF or HTML files in the ZIP
      const fileNames = Object.keys(zip.files)
      const opfFile = fileNames.find((f) => f.endsWith('.opf') || f.endsWith('.OPF'))
      const ncxFile = fileNames.find((f) => f.endsWith('.ncx') || f.endsWith('.NCX'))

      if (opfFile) {
        const opfText = await zip.file(opfFile)!.async('string')
        const parser = new DOMParser()
        const opfDoc = parser.parseFromString(opfText, 'text/xml')

        // Find spine reading order
        const spineItems = opfDoc.querySelectorAll('spine > itemref')
        const manifest: Map<string, string> = new Map()
        opfDoc.querySelectorAll('manifest > item').forEach((item) => {
          const id = item.getAttribute('id') || ''
          const href = item.getAttribute('href') || ''
          if (href) manifest.set(id, href)
        })

        if (ncxFile) {
          try {
            const ncxText = await zip.file(ncxFile)!.async('string')
            const ncxDoc = parser.parseFromString(ncxText, 'text/xml')
            toc.push(...flattenToc(ncxDoc))
          } catch {}
        }

        // Resolve OPF-relative paths
        const baseDir = opfFile.includes('/') ? opfFile.substring(0, opfFile.lastIndexOf('/') + 1) : ''
        const htmlParts: string[] = []

        for (const spineRef of spineItems) {
          const idref = spineRef.getAttribute('idref') || ''
          const href = manifest.get(idref)
          if (!href) continue
          const fullPath = baseDir + href
          try {
            const content = await zip.file(fullPath)?.async('string')
            if (content) htmlParts.push(content)
          } catch {}
        }

        if (htmlParts.length > 0) {
          htmlContent = htmlParts.join('\n')
        }
      }

      // If no OPF found, try to find HTML files directly
      if (!htmlContent) {
        const htmlFiles = fileNames.filter((f) => /\.(html?|xhtml)$/i.test(f) && !f.startsWith('__MACOSX'))
        if (htmlFiles.length > 0) {
          const parts: string[] = []
          for (const f of htmlFiles.slice(0, 20)) {
            try {
              const content = await zip.file(f)!.async('string')
              if (content) parts.push(content)
            } catch {}
          }
          htmlContent = parts.join('\n')
        }
      }
    } catch (e) {
      console.error('KF8 ZIP extraction failed:', e)
    }
  }

  // If KF8 extraction didn't work, fall back to extracting MOBI text records
  if (!htmlContent && recordCount > 0) {
    // Collect text from compressed records
    const textParts: string[] = []
    const firstTextRecordIdx = 1

    for (let i = firstTextRecordIdx; i <= Math.min(recordCount, recordOffsets.length - 1); i++) {
      const recStart = recordOffsets[i]
      const recEnd = i + 1 < recordOffsets.length ? recordOffsets[i + 1] : data.length
      const recData = data.slice(recStart, recEnd)

      try {
        let decompressed: Uint8Array
        if (compressionType === 1) {
          decompressed = recData
        } else if (compressionType === 2) {
          decompressed = palmDocDecompress(recData, recordSize)
        } else {
          continue
        }
        const text = decodeUtf8(decompressed)
        if (text.trim()) textParts.push(text)
      } catch {
        continue
      }
    }

    if (textParts.length > 0) {
      htmlContent = textParts
        .map((p) => `<p>${p.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>`)
        .join('\n')
    }
  }

  if (!htmlContent) {
    htmlContent = `<h2>${title}</h2><p>${author}</p><p>无法提取 AZW3 文本内容。此文件可能受 DRM 保护，或使用了不支持的压缩格式。</p>`
  }

  return { html: `<h2>${title}</h2><p>作者: ${author}</p><hr/>${htmlContent}`, title, author, toc }
}
