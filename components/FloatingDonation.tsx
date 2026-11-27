import * as React from 'react'

import { donation } from '@/lib/config'

import styles from './FloatingDonation.module.css'

export function FloatingDonation() {
  const { afdian, usdc } = donation
  const hasAfdian = !!afdian?.qrCode
  const hasUsdc = !!(usdc?.qrCode && usdc.address && usdc.network)
  const [open, setOpen] = React.useState(false)
  const [method, setMethod] = React.useState<'afdian' | 'usdc'>(
    hasAfdian ? 'afdian' : 'usdc'
  )
  const [copyStatus, setCopyStatus] = React.useState('')
  const rootRef = React.useRef<HTMLDivElement>(null)
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const closeRef = React.useRef<HTMLButtonElement>(null)
  const panelId = React.useId()
  const headingId = React.useId()

  const close = React.useCallback(() => {
    setOpen(false)
    triggerRef.current?.focus({ preventScroll: true })
  }, [])

  React.useEffect(() => {
    if (!open) return

    closeRef.current?.focus({ preventScroll: true })
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    const onFocusIn = (event: FocusEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('focusin', onFocusIn)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('focusin', onFocusIn)
    }
  }, [open, close])

  if (!hasAfdian && !hasUsdc) return null

  const selected = method === 'afdian' ? afdian : usdc

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(donation.usdc!.address)
      setCopyStatus('地址已复制')
    } catch {
      setCopyStatus('复制失败，请长按或选中地址复制')
    }
  }

  return (
    <div ref={rootRef} className={styles.root} data-floating-donation>
      {open && (
        <section
          id={panelId}
          className={styles.panel}
          role='dialog'
          aria-labelledby={headingId}
        >
          <div className={styles.header}>
            <h2 id={headingId}>支持创作</h2>
            <button
              ref={closeRef}
              type='button'
              className={styles.close}
              onClick={close}
              aria-label='关闭打赏'
            >
              ×
            </button>
          </div>
          {hasAfdian && hasUsdc && (
            <div className={styles.methods} role='group' aria-label='打赏方式'>
              {(['afdian', 'usdc'] as const).map((value) => (
                <button
                  key={value}
                  type='button'
                  aria-pressed={method === value}
                  onClick={() => {
                    setMethod(value)
                    setCopyStatus('')
                  }}
                >
                  {value === 'afdian' ? '爱发电' : 'USDC'}
                </button>
              ))}
            </div>
          )}
          <p className={styles.caption}>
            {method === 'afdian'
              ? '扫码进入爱发电选择赞助方案'
              : `USDC · ${donation.usdc!.network} 网络`}
          </p>
          {/* Keep payment QR pixels intact, without image optimization. */}
          <img
            key={method}
            className={styles.qrCode}
            src={selected!.qrCode}
            alt={
              method === 'afdian' ? '爱发电主页二维码' : 'USDC 收款地址二维码'
            }
            width={224}
            height={224}
          />
          {method === 'afdian' && afdian?.url && (
            <a
              className={styles.action}
              href={afdian.url}
              target='_blank'
              rel='noopener noreferrer'
            >
              打开爱发电 ↗
            </a>
          )}
          {method === 'usdc' && (
            <>
              <code className={styles.address}>{donation.usdc!.address}</code>
              <button
                type='button'
                className={styles.action}
                onClick={copyAddress}
              >
                复制 USDC 地址
              </button>
              <p className={styles.notice}>
                仅接收 {donation.usdc!.network} 网络的 USDC，请确认网络后转账。
              </p>
              {usdc?.note && <p className={styles.notice}>{usdc.note}</p>}
              <p className={styles.status} role='status'>
                {copyStatus}
              </p>
            </>
          )}
          <p className={styles.thanks}>谢谢你的支持</p>
        </section>
      )}
      <button
        ref={triggerRef}
        type='button'
        className={styles.trigger}
        aria-label={open ? '收起打赏' : '打开打赏'}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-haspopup='dialog'
        onClick={() => {
          if (open) close()
          else {
            setCopyStatus('')
            setOpen(true)
          }
        }}
      >
        <svg
          width='20'
          height='20'
          viewBox='0 0 24 24'
          fill='none'
          aria-hidden='true'
        >
          <path
            d='M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z'
            stroke='currentColor'
            strokeWidth='1.7'
            strokeLinejoin='round'
          />
        </svg>
        <span>打赏</span>
      </button>
    </div>
  )
}
