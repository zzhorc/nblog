import assert from 'node:assert/strict'
import test from 'node:test'

import {
  articleMode,
  findHtmlSlot,
  sandboxDocument
} from '../lib/html-article.ts'
import { downloadHtml, loadHtml } from '../lib/html-file.ts'
import { pageBlock } from '../lib/notion-converter.ts'

const upload = {
  type: 'file',
  name: 'demo.html',
  file: {
    url: 'https://prod-files-secure.s3.us-west-2.amazonaws.com/demo.html?signature=test'
  }
}

test('old rows stay native, explicit modes work, signed URLs never reach the record map', () => {
  const map = {
    collection: {
      db: { value: { schema: { mode: { name: '渲染模式', type: 'select' } } } }
    }
  }
  for (const mode of ['', 'Notion', 'HTML', '混合']) {
    const root = pageBlock({
      parent: { data_source_id: 'db' },
      properties: {
        'HTML 文件': { id: 'file', type: 'files', files: [upload] },
        渲染模式: {
          id: 'mode',
          type: 'select',
          select: mode ? { name: mode } : null
        }
      }
    })
    assert.equal(
      articleMode(root, map),
      ['HTML', '混合'].includes(mode) ? mode : undefined
    )
    assert.equal(root.properties.file, undefined)
    assert.ok(!JSON.stringify(root).includes('signature='))
  }
})

test('only an exact top-level code marker replaces the end-of-article default', () => {
  const root = { content: ['para', 'example'] }
  const map = {
    block: {
      para: { value: { type: 'text', properties: { title: [['[[html]]']] } } },
      example: {
        value: { type: 'code', properties: { title: [['print("[[html]]")']] } }
      },
      slot: {
        value: { type: 'code', properties: { title: [[' [[html]]\n']] } }
      }
    }
  }
  assert.equal(findHtmlSlot(root, map), undefined)
  root.content.push('slot')
  assert.equal(findHtmlSlot(root, map), 'slot')
})

test('reject external links, wrong hosts, multiple files, invalid suffix and oversized streams', async (t) => {
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async () => new Response(new Uint8Array(2097153))
  )
  for (const files of [
    [],
    [upload, upload],
    [{ ...upload, type: 'external' }],
    [{ ...upload, name: 'test.zip' }],
    [{ ...upload, file: { url: 'https://example.org/demo.html' } }]
  ]) {
    await assert.rejects(downloadHtml(files))
  }
  assert.equal(fetch.mock.callCount(), 0)
  await assert.rejects(downloadHtml([upload]), /exceeds/)
})

test('cache one revision and place the network policy before user markup', async (t) => {
  const html = '<h1>演示</h1><script>document.title="demo"</script>'
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async () => new Response(html)
  )
  for (const rev of ['a:1', 'a:1', 'a:2'])
    assert.equal(await loadHtml(rev, [upload]), html)
  assert.equal(fetch.mock.callCount(), 2)
  const doc = sandboxDocument(html)
  assert.match(doc, /Content-Security-Policy.*default-src 'none'/)
  assert.ok(doc.endsWith(html))
})
