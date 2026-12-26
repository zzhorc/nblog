import assert from 'node:assert/strict'
import test from 'node:test'

import {
  articlePropertyVisibility,
  contentBlock,
  pageBlock,
  richText
} from '../lib/notion-converter.ts'

const source = { id: 'block-id', created_time: '2026-01-01T00:00:00Z' }

test('rich text preserves formatting, links, equations and page references', () => {
  assert.deepEqual(
    richText([
      {
        plain_text: 'link',
        annotations: { bold: true, italic: true },
        href: 'https://example.com'
      },
      { type: 'equation', equation: { expression: 'x^2' } },
      { type: 'mention', mention: { type: 'page', page: { id: 'page-id' } } }
    ]),
    [
      ['link', [['b'], ['i'], ['a', 'https://example.com']]],
      ['x^2', [['e', 'x^2']]],
      ['‣', [['p', 'page-id']]]
    ]
  )
})

test('page properties preserve hidden checkbox and password for server verification', () => {
  const block = pageBlock({
    ...source,
    parent: { data_source_id: 'collection-id' },
    properties: {
      title: { id: 'title', type: 'title', title: [{ plain_text: 'Article' }] },
      hidden: { id: 'h%3Eid', type: 'checkbox', checkbox: true },
      password: {
        id: 'pass',
        type: 'rich_text',
        rich_text: [{ plain_text: 'fixture-password' }]
      }
    }
  })
  assert.equal(block.parent_id, 'collection-id')
  assert.equal(block.parent_table, 'collection')
  assert.deepEqual(block.properties['h>id'], [['Yes']])
  assert.deepEqual(block.properties.pass, [['fixture-password']])
})

test('media conversion preserves official signed URL and caption', () => {
  const url =
    'https://prod-files-secure.s3.us-west-2.amazonaws.com/image.png?X-Amz-Signature=fixture'
  const block = contentBlock(
    {
      ...source,
      type: 'image',
      image: {
        type: 'file',
        file: { url },
        caption: [{ plain_text: 'Caption' }]
      }
    },
    'parent'
  )
  assert.equal(block.format.display_source, url)
  assert.deepEqual(block.properties.caption, [['Caption']])
})

test('tables preserve column ordering, headers and rich text cells', () => {
  const table = contentBlock(
    {
      ...source,
      type: 'table',
      table: { table_width: 2, has_column_header: true, has_row_header: false }
    },
    'parent'
  )
  const row = contentBlock(
    {
      ...source,
      type: 'table_row',
      table_row: { cells: [[{ plain_text: 'one' }], [{ plain_text: 'two' }]] }
    },
    'parent'
  )
  assert.deepEqual(table.format.table_block_column_order, ['0', '1'])
  assert.equal(table.format.table_block_column_header, true)
  assert.deepEqual(row.properties, { 0: [['one']], 1: [['two']] })
})

test('unsupported blocks produce a visible placeholder', () => {
  const block = contentBlock({ ...source, type: 'unsupported' }, 'parent')
  assert.equal(block.type, 'text')
  assert.ok(block.properties.title[0][0].includes('暂不受'))
})

test('article and gallery use the same four metadata fields, with no backend fields', () => {
  const schema = {
    title: { name: '文章标题', type: 'title' },
    sort: { name: 'order', type: 'number' },
    private: { name: 'Hidden', type: 'checkbox' },
    hidden: { name: '隐藏', type: 'checkbox' },
    note: { name: '内部备注', type: 'text' },
    slug: { name: 'slug', type: 'text' },
    mode: { name: '渲染模式', type: 'select' },
    summary: { name: ' Summary ', type: 'text' },
    tags: { name: '标签', type: 'multi_select' },
    category: { name: 'Catagory', type: 'select' },
    time: { name: '修订记录', type: 'last_edited_time' },
    duplicate: { name: '最后编辑时间', type: 'date' }
  }
  const { galleryFields, hiddenFields } = articlePropertyVisibility(schema)
  const visible = ['summary', 'tags', 'category', 'time']
  assert.deepEqual(
    galleryFields.map((field) => field.property),
    visible
  )
  assert.deepEqual(
    Object.keys(schema).filter(
      (id) =>
        !hiddenFields.some(
          (field) => field.property === id && field.visibility === 'hide'
        )
    ),
    visible
  )
})

test('article metadata supports bilingual aliases and ignores unknown fields', () => {
  for (const names of [
    ['摘要', 'Tags', '分类', 'Last edited time'],
    ['简介', '标签', 'Category', '最后编辑时间'],
    ['Summary', 'tag', 'catagory', 'last_edited_time']
  ]) {
    const fields = Object.fromEntries(
      [...names, 'Order', 'new property'].map((name) => [
        name,
        { name, type: 'text' }
      ])
    )
    assert.deepEqual(
      articlePropertyVisibility(fields).galleryFields.map(
        (field) => field.property
      ),
      names
    )
  }
})
