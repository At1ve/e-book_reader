export interface OpdsEntry {
  id: string
  title: string
  author: string
  downloadUrl: string
  coverUrl?: string
  thumbnailUrl?: string
  format: string
  mimeType?: string
  size?: string
  summary?: string
}

export interface OpdsFeed {
  title: string
  entries: OpdsEntry[]
  links: OpdsLink[]
}

export interface OpdsLink {
  rel: string
  href: string
  type?: string
  title?: string
}

const OPDS_MIME = {
  EPUB: 'application/epub+zip',
  PDF: 'application/pdf',
  MOBI: 'application/x-mobipocket-ebook',
  AZW3: 'application/vnd.amazon.mobi8-ebook',
  FB2: 'application/x-fictionbook+xml',
  CBZ: 'application/x-cbz',
  TXT: 'text/plain',
  HTML: 'text/html',
} as const

const MIME_TO_EXT: Record<string, string> = {
  [OPDS_MIME.EPUB]: 'epub',
  [OPDS_MIME.PDF]: 'pdf',
  [OPDS_MIME.MOBI]: 'mobi',
  [OPDS_MIME.AZW3]: 'azw3',
  [OPDS_MIME.FB2]: 'fb2',
  [OPDS_MIME.CBZ]: 'cbz',
  [OPDS_MIME.TXT]: 'txt',
  [OPDS_MIME.HTML]: 'html',
}

const OPDS_NS = {
  ACQUISITION: 'http://opds-spec.org/acquisition',
  IMAGE: 'http://opds-spec.org/image',
  THUMBNAIL: 'http://opds-spec.org/image/thumbnail',
  COVER: 'http://opds-spec.org/cover',
  NAVIGATION: 'http://opds-spec.org/facet',
}

function resolveUrl(href: string, baseUrl: string): string {
  try {
    return new URL(href, baseUrl).href
  } catch {
    return href
  }
}

function guessExtFromMime(mime: string): string {
  if (MIME_TO_EXT[mime]) return MIME_TO_EXT[mime]
  if (mime.includes('epub')) return 'epub'
  if (mime.includes('pdf')) return 'pdf'
  if (mime.includes('mobi')) return 'mobi'
  if (mime.includes('fb2') || mime.includes('fictionbook')) return 'fb2'
  return 'bin'
}

function extractLinks(el: Element, baseUrl: string): OpdsLink[] {
  const links: OpdsLink[] = []
  const linkEls = el.querySelectorAll('link')
  for (const link of linkEls) {
    const rel = link.getAttribute('rel') || ''
    const href = link.getAttribute('href') || ''
    const type = link.getAttribute('type') || undefined
    const title = link.getAttribute('title') || undefined
    if (href) {
      links.push({ rel, href: resolveUrl(href, baseUrl), type, title })
    }
  }
  return links
}

function extractEntry(el: Element, baseUrl: string): OpdsEntry | null {
  const id = el.querySelector('id')?.textContent?.trim() || crypto.randomUUID()
  const title = el.querySelector('title')?.textContent?.trim() || '未知书名'
  const authorEl = el.querySelector('author > name')
  const author = authorEl?.textContent?.trim() || '未知作者'
  const summary = el.querySelector('summary, content')?.textContent?.trim() || undefined
  const links = extractLinks(el, baseUrl)

  // Find cover
  let coverUrl: string | undefined
  let thumbnailUrl: string | undefined
  for (const link of links) {
    if (link.rel.includes(OPDS_NS.COVER) || link.rel.includes(OPDS_NS.IMAGE)) {
      coverUrl = link.href
    }
    if (link.rel.includes(OPDS_NS.THUMBNAIL)) {
      thumbnailUrl = link.href
    }
    // Many servers put cover as a thumbnail
    if ((link.rel === 'http://opds-spec.org/image/thumbnail' || link.rel === 'thumbnail') && !thumbnailUrl) {
      thumbnailUrl = link.href
    }
  }
  // Fallback: first image link is cover
  if (!coverUrl && !thumbnailUrl) {
    for (const link of links) {
      const type = link.type || ''
      if (type.startsWith('image/')) {
        thumbnailUrl = link.href
        break
      }
    }
  }

  // Find acquisition link
  let downloadUrl = ''
  let mimeType: string | undefined
  let format = 'unknown'

  for (const link of links) {
    const rel = link.rel || ''
    // OPDS acquisition links
    if (rel.startsWith(OPDS_NS.ACQUISITION) || rel === 'acquisition') {
      downloadUrl = link.href
      mimeType = link.type
      break
    }
  }

  if (!downloadUrl) {
    // Try to find by MIME type among remaining links
    for (const link of links) {
      const type = link.type || ''
      if (Object.keys(MIME_TO_EXT).includes(type)) {
        downloadUrl = link.href
        mimeType = type
        break
      }
    }
  }

  if (!downloadUrl) {
    // Last resort: first link with common ebook extension
    for (const link of links) {
      const href = link.href.toLowerCase()
      if (/\.(epub|pdf|mobi|azw3?|fb2|cbz|cbr|txt)$/.test(href)) {
        downloadUrl = link.href
        mimeType = link.type
        break
      }
    }
  }

  if (!downloadUrl && links.length > 0) {
    // Very last resort: first link that's not a cover/image
    for (const link of links) {
      if (!link.type?.startsWith('image/') && !link.rel.includes('image') && !link.rel.includes('cover')) {
        downloadUrl = link.href
        mimeType = link.type
        break
      }
    }
  }

  if (mimeType) {
    format = guessExtFromMime(mimeType)
  } else {
    format = downloadUrl.split('.').pop()?.toLowerCase() || 'unknown'
  }

  return {
    id,
    title,
    author,
    downloadUrl,
    coverUrl,
    thumbnailUrl,
    format,
    mimeType,
    summary,
  }
}

function extractFeedLinks(doc: Document, baseUrl: string): OpdsLink[] {
  const feedEl = doc.querySelector('feed, Feed')
  if (!feedEl) return []
  return extractLinks(feedEl, baseUrl)
}

export async function fetchOpdsFeed(url: string): Promise<OpdsFeed> {
  try {
    const response = await fetch(url)
    const xml = await response.text()
    const parser = new DOMParser()
    const doc = parser.parseFromString(xml, 'text/xml')

    const feedTitle =
      doc.querySelector('feed > title')?.textContent?.trim() ||
      doc.querySelector('Feed > Title')?.textContent?.trim() ||
      'OPDS 目录'

    const entries: OpdsEntry[] = []
    const entryElements = doc.querySelectorAll('feed > entry, feed > Entry')

    for (const el of entryElements) {
      const entry = extractEntry(el, url)
      if (entry) entries.push(entry)
    }

    const links = extractFeedLinks(doc, url)

    return { title: feedTitle, entries, links }
  } catch (e) {
    console.error('OPDS fetch error:', e)
    throw e
  }
}

export function findAcquisitionEntries(entries: OpdsEntry[]): OpdsEntry[] {
  return entries.filter((e) => e.downloadUrl)
}

export function getFeedLink(links: OpdsLink[], rel: string): string | undefined {
  return links.find((l) => l.rel === rel)?.href
}
