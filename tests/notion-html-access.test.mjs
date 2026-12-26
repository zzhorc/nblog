import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import ts from 'typescript'

const require = createRequire(import.meta.url)

// Run the actual API handlers with local Notion and storage fixtures.
function load(path, mocks = {}) {
  const source = fs.readFileSync(
    new URL('../' + path + '.ts', import.meta.url),
    'utf8'
  )
  const code = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true
    }
  }).outputText
  const exports = {}
  new Function('require', 'exports', code)(
    (name) => mocks[name] ?? require(name),
    exports
  )
  return exports
}

test('public HTML cache cannot bypass a newly configured password', async (t) => {
  const id = '11111111-1111-4111-8111-111111111111'
  const properties = { mode: [['HTML']], pass: [] }
  const metadata = {
    block: {
      [id]: {
        value: {
          id,
          type: 'page',
          parent_table: 'collection',
          parent_id: 'db',
          properties
        }
      }
    },
    collection: {
      db: {
        value: {
          schema: {
            mode: { name: '渲染模式', type: 'select' },
            pass: { name: 'password', type: 'text' }
          }
        }
      }
    },
    collection_view: {},
    collection_query: {}
  }
  const files = [
    {
      type: 'file',
      name: 'demo.html',
      file: {
        url: 'https://prod-files-secure.s3.us-west-2.amazonaws.com/example.html'
      }
    }
  ]
  const mocks = {
    '@/lib/acl': load('lib/acl'),
    '@/lib/config': { site: {} },
    '@/lib/html-article': load('lib/html-article'),
    '@/lib/html-file': load('lib/html-file'),
    '@/lib/notion': { getFreshArticle: async () => ({ metadata, files }) },
    '@/lib/password-protection': load('lib/password-protection'),
    '@/lib/password-rate-limit': {
      beginPasswordAttempt: async () => ({ allowed: true }),
      clearPasswordFailures: async () => undefined,
      recordPasswordFailure: async () => ({ attemptsRemaining: 1 })
    }
  }
  const html = '<h1>测试</h1>'
  const storage = t.mock.method(
    globalThis,
    'fetch',
    async () => new Response(html)
  )
  const api = load('pages/api/html-article', mocks).default
  const unlock = load('pages/api/unlock-page', mocks).default
  async function request(password) {
    const res = {
      setHeader: t.mock.fn(),
      status(code) {
        this.code = code
        return this
      },
      end: t.mock.fn(),
      json(data) {
        this.data = data
      }
    }
    const handler = password ? unlock : api
    await handler(
      {
        method: password ? 'POST' : 'GET',
        query: { id },
        body: { pageId: id, password }
      },
      res
    )
    return res
  }
  assert.equal((await request()).data.html, html)
  properties.pass = [['fixture']]
  assert.equal((await request()).code, 404)
  assert.equal((await request('wrong')).code, 401)
  assert.equal(storage.mock.callCount(), 1)
  const unlocked = await request('fixture')
  assert.equal(unlocked.data.html, html)
  assert.ok(!JSON.stringify(unlocked.data).includes('fixture'))
})
