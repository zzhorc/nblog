import ExpiryMap from 'expiry-map'
import pMemoize from 'p-memoize'

const maxBytes = 2 * 1024 * 1024

interface Attachment {
  type: string
  name: string
  file?: { url: string }
}

export async function downloadHtml(files: Attachment[] = []) {
  const file = files[0]
  if (
    files.length !== 1 ||
    file?.type !== 'file' ||
    !file.file ||
    !/\.html?$/i.test(file.name)
  ) {
    throw new Error('Expected one uploaded HTML document')
  }

  // Only fetch signed storage URLs issued for native Notion uploads.
  const url = new URL(file.file.url)
  if (
    url.protocol !== 'https:' ||
    url.port ||
    ![
      'prod-files-secure.s3.us-west-2.amazonaws.com',
      's3.us-west-2.amazonaws.com',
      's3.amazonaws.com'
    ].includes(url.hostname)
  ) {
    throw new Error('Unsupported attachment host')
  }
  const response = await fetch(url, {
    redirect: 'error',
    signal: AbortSignal.timeout(12_000)
  })
  if (
    !response.ok ||
    !response.body ||
    Number(response.headers.get('content-length')) > maxBytes
  ) {
    await response.body?.cancel()
    throw new Error('Invalid attachment response')
  }

  const reader = response.body.getReader()
  const parts: Uint8Array[] = []
  let size = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > maxBytes) {
      await reader.cancel()
      throw new Error('HTML exceeds 2 MiB')
    }
    parts.push(value)
  }
  const html = new TextDecoder('utf-8', { fatal: true }).decode(
    Buffer.concat(parts)
  )
  if (!html.trim()) throw new Error('Empty HTML')
  return html
}

// Check access against fresh metadata before consulting the revision cache.
export const loadHtml = pMemoize(
  async (_revision: string, files: Attachment[]) => downloadHtml(files),
  { cache: new ExpiryMap(60_000) }
)
