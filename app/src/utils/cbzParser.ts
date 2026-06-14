import JSZip from 'jszip'

export interface ParsedCBZ {
  images: { name: string; blob: Blob }[]
  title: string
  pageCount: number
}

export async function parseCbzFile(fileBuffer: ArrayBuffer): Promise<ParsedCBZ> {
  const zip = await JSZip.loadAsync(fileBuffer)
  const imageFiles: { name: string; blob: Blob }[] = []

  const files = Object.keys(zip.files)
    .filter((name) => {
      const lower = name.toLowerCase()
      return (
        !name.startsWith('__MACOSX') &&
        !name.endsWith('/') &&
        (lower.endsWith('.jpg') ||
          lower.endsWith('.jpeg') ||
          lower.endsWith('.png') ||
          lower.endsWith('.gif') ||
          lower.endsWith('.webp') ||
          lower.endsWith('.bmp'))
      )
    })
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))

  for (const name of files) {
    const data = await zip.files[name].async('blob')
    imageFiles.push({ name, blob: data })
  }

  return {
    images: imageFiles,
    title: '',
    pageCount: imageFiles.length,
  }
}
