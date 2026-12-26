import * as React from 'react'

import { api, htmlNavigationPageIds } from '@/lib/config'
import { sandboxDocument } from '@/lib/html-article'

import styles from './HtmlArticle.module.css'

export interface HtmlArticleProps {
  pageId: string
  title: string
  unlockedHtml?: string | null
  fullscreen?: boolean
}

// Sandboxed documents have an opaque origin. Send only the available dimensions.
function sendViewport(frame: HTMLIFrameElement) {
  frame.contentWindow?.postMessage(
    {
      type: 'nblog:viewport',
      width: frame.clientWidth,
      height: frame.clientHeight
    },
    '*'
  )
}

export function HtmlArticle({
  pageId,
  title,
  unlockedHtml,
  fullscreen
}: HtmlArticleProps) {
  const [html, setHtml] = React.useState(unlockedHtml)
  const [attempt, retry] = React.useReducer((n) => n + 1, 0)
  const [expanded, setExpanded] = React.useState(false)
  const frameRef = React.useRef<HTMLIFrameElement>(null)

  React.useEffect(() => {
    const frame = frameRef.current
    if (!frame || !fullscreen) return
    const observer = new ResizeObserver(() => sendViewport(frame))
    observer.observe(frame)
    return () => observer.disconnect()
  }, [html, fullscreen])

  React.useEffect(() => {
    if (unlockedHtml !== undefined) return
    const controller = new AbortController()
    setHtml(undefined)
    fetch(`${api.htmlArticle}?id=${encodeURIComponent(pageId)}`, {
      signal: controller.signal
    })
      .then(async (response) =>
        response.ok ? ((await response.json()) as { html: string }).html : null
      )
      .then((value) => {
        if (!controller.signal.aborted) setHtml(value || null)
      })
      .catch(() => {
        if (!controller.signal.aborted) setHtml(null)
      })
    return () => controller.abort()
  }, [pageId, unlockedHtml, attempt])

  return (
    <section
      className={styles.article}
      data-expanded={expanded || fullscreen || undefined}
    >
      {!fullscreen && html && (
        <button
          className={styles.expand}
          type='button'
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? '退出全屏' : '全屏阅读'}
        </button>
      )}
      {html ? (
        <iframe
          ref={frameRef}
          onLoad={
            fullscreen
              ? (event) => sendViewport(event.currentTarget)
              : undefined
          }
          title={title}
          sandbox={
            htmlNavigationPageIds.includes(pageId)
              ? 'allow-scripts allow-top-navigation-by-user-activation'
              : 'allow-scripts'
          }
          referrerPolicy='no-referrer'
          srcDoc={sandboxDocument(html)}
        />
      ) : (
        <p role='status'>
          {html === undefined ? '正在加载网页…' : '网页暂时无法加载。'}
          {html === null && unlockedHtml === undefined && (
            <button type='button' onClick={retry}>
              重试
            </button>
          )}
          {html === null && <a href='/'>返回首页</a>}
        </p>
      )}
    </section>
  )
}
