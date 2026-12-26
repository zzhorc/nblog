import { type ExtendedRecordMap } from 'notion-types'
import { parsePageId } from 'notion-utils'

import type { PageProps } from './types'
import * as acl from './acl'
import { filterHiddenArticles } from './collection-filter'
import { environment, pageUrlAdditions, pageUrlOverrides, site } from './config'
import { db } from './db'
import { getCanonicalPageId } from './get-canonical-page-id'
import { getSiteMap } from './get-site-map'
import { articleMode } from './html-article'
import { getPage, getPageMetadata } from './notion'
import {
  createLockedRecordMap,
  getPagePassword,
  sanitizeRecordMap
} from './password-protection'

export async function resolveNotionPage(
  domain: string,
  rawPageId?: string
): Promise<PageProps> {
  let pageId: string | undefined
  let recordMap: ExtendedRecordMap

  if (rawPageId && rawPageId !== 'index') {
    pageId = parsePageId(rawPageId)!

    if (!pageId) {
      // check if the site configuration provides an override or a fallback for
      // the page's URI
      const override =
        pageUrlOverrides[rawPageId] || pageUrlAdditions[rawPageId]

      if (override) {
        pageId = parsePageId(override)!
      }
    }

    const useUriToPageIdCache = true
    const cacheKey = `uri-to-page-id:${domain}:${environment}:${rawPageId}`
    // TODO: should we use a TTL for these mappings or make them permanent?
    // const cacheTTL = 8.64e7 // one day in milliseconds
    const cacheTTL = 60_000 // 60 seconds, aligned with revalidate interval

    if (!pageId && useUriToPageIdCache) {
      try {
        // check if the database has a cached mapping of this URI to page ID
        pageId = await db.get(cacheKey)
      } catch (err: any) {
        // ignore redis errors
        console.warn(`redis error get "${cacheKey}"`, err.message)
      }
    }

    if (pageId) {
      recordMap = await getDisplayRecordMap(pageId)
    } else {
      // handle mapping of user-friendly canonical page paths to Notion page IDs
      // e.g., /developer-x-entrepreneur versus /71201624b204481f862630ea25ce62fe
      const siteMap = await getSiteMap()
      pageId = siteMap?.canonicalPageMap[rawPageId]
      // Development URLs can include IDs; keep existing bare slugs reachable.
      pageId ||= Object.values(siteMap.canonicalPageMap).find(
        (id) =>
          getCanonicalPageId(id, siteMap.pageMap[id]!, { uuid: false }) ===
          rawPageId
      )

      if (pageId) {
        // TODO: we're not re-using the page recordMap from siteMaps because it is
        // cached aggressively
        // recordMap = siteMap.pageMap[pageId]

        recordMap = await getDisplayRecordMap(pageId)

        if (useUriToPageIdCache) {
          try {
            // update the database mapping of URI to pageId
            await db.set(cacheKey, pageId, cacheTTL)
          } catch (err: any) {
            // ignore redis errors
            console.warn(`redis error set "${cacheKey}"`, err.message)
          }
        }
      } else {
        // note: we're purposefully not caching URI to pageId mappings for 404s
        return {
          error: {
            message: `Not found "${rawPageId}"`,
            statusCode: 404
          }
        }
      }
    }
  } else {
    pageId = site.rootNotionPageId

    recordMap = await getDisplayRecordMap(pageId)
  }

  if (pageId === site.rootNotionPageId) {
    recordMap = filterHiddenArticles(recordMap)
  }

  const password = getPagePassword(recordMap, pageId)
  const publicRecordMap = password
    ? createLockedRecordMap(recordMap, pageId)
    : sanitizeRecordMap(recordMap)
  const props: PageProps = {
    site,
    recordMap: publicRecordMap,
    pageId,
    isPasswordProtected: password !== undefined
  }
  return { ...props, ...(await acl.pageAcl(props)) }
}

async function getDisplayRecordMap(pageId: string) {
  const metadata = await getPageMetadata(pageId)
  const root = Object.values(metadata.block)[0]?.value
  if (
    getPagePassword(metadata, pageId) ||
    (root && articleMode(root, metadata) === 'HTML')
  )
    return metadata
  return getPage(pageId, { metadata })
}
