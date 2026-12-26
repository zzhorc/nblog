import type { NextApiRequest, NextApiResponse } from 'next'
import { getPageProperty, parsePageId } from 'notion-utils'

import { pageAcl } from '@/lib/acl'
import { site } from '@/lib/config'
import { articleMode } from '@/lib/html-article'
import { loadHtml } from '@/lib/html-file'
import { getFreshArticle } from '@/lib/notion'
import { getPagePassword, getRootPageBlock } from '@/lib/password-protection'

export default async function htmlArticle(
  req: NextApiRequest,
  res: NextApiResponse
) {
  res.setHeader('Cache-Control', 'private, no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).end()
  }
  const pageId = parsePageId(
    typeof req.query.id === 'string' ? req.query.id : ''
  )
  if (!pageId) return res.status(400).end()
  try {
    const { metadata, files } = await getFreshArticle(pageId)
    const block = getRootPageBlock(metadata, pageId)
    if (
      !block ||
      !articleMode(block, metadata) ||
      getPagePassword(metadata, pageId) !== undefined ||
      getPageProperty('Public', block, metadata) === false ||
      (await pageAcl({ site, pageId, recordMap: metadata }))?.error
    ) {
      return res.status(404).end()
    }
    const html = await loadHtml(`${pageId}:${block.last_edited_time}`, files)
    return res.status(200).json({ html })
  } catch {
    return res.status(404).end()
  }
}
