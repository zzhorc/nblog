import type { Block, ExtendedRecordMap } from 'notion-types'
import { getPageProperty, getTextContent } from 'notion-utils'

export function articleMode(block: Block, map: ExtendedRecordMap) {
  if (block.type !== 'page' || block.parent_table !== 'collection') return
  const value = getPageProperty<string>('渲染模式', block, map)
  if (value === 'HTML' || value === '混合') return value
}

export function findHtmlSlot(root: Block, map: ExtendedRecordMap) {
  return root.content?.find((id) => {
    const block = map.block[id]?.value
    return (
      block?.type === 'code' &&
      getTextContent(block.properties?.title).trim() === '[[html]]'
    )
  })
}

export function sandboxDocument(html: string) {
  const policy =
    "default-src 'none'; script-src 'unsafe-inline' blob:; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; base-uri 'none'; form-action 'none'"
  return `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}">${html}`
}
