import { siteConfig } from './lib/site-config'

function getSiteDomain() {
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL ||
    process.env.NEXT_PUBLIC_VERCEL_URL ||
    process.env.VERCEL_URL ||
    'zzh.lol'

  return siteUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')
}

export default siteConfig({
  // the site's root Notion page (required)
  rootNotionPageId: '',
  // if you want to restrict pages to a single notion workspace (optional)
  // (this should be a Notion ID; see the docs for how to extract this)
  rootNotionSpaceId: null,

  // basic site info (required)
  name: '3R1CCHENG',
  domain: getSiteDomain(),
  author: 'zeoihou cheng',

  // open graph metadata (optional)
  description: "zeoihou cheng's Blog",

  // social usernames (optional)
  // twitter: ' ',
  github: 'zzhorc',
  //linkedin: ' ',
  // mastodon: '#', // optional mastodon profile URL, provides link verification
  newsletter: 'mailto:zeoihoucheng@gmail.com', // optional newsletter URL
  photography: 'https://zzh.pics',

  // Only reviewed HTML articles may navigate the tab on a user gesture.
  htmlNavigationPageIds: ['442d4cd6-1e26-81a5-aba5-e28e9828ac13'],
  // youtube: '#', // optional youtube channel name or `channel/UCGbXXXXXXXXXXXXXXXXXXXXXX`

  // default notion icon and cover images for site-wide consistency (optional)
  // page-specific values will override these site-wide defaults
  defaultPageIcon: '/logo.png',
  defaultPageCover: null,
  defaultPageCoverPosition: 0.5,

  // whether or not redis is enabled for caching generated preview images (optional)
  // NOTE: if you enable redis, you need to set the `REDIS_HOST` and `REDIS_PASSWORD`
  // environment variables. see the readme for more info
  isRedisEnabled: false,

  donation: {
    afdian: {
      qrCode: '/donation/afdian.png',
      url: 'https://afdian.com/a/3r1cc'
    },
    usdc: {
      qrCode: '/donation/usdc.png',
      address: '7R99NBuh77Rr9vEVaBEirAfrzZjVXe4ZqB3NrcA9EDbq',
      network: 'Solana (SOL)',
      note: '此地址为 Bybit 充值地址，请在转账前确认最低充值金额。'
    }
  },

  // map of notion page IDs to URL paths (optional)
  // any pages defined here will override their default URL paths
  // example:
  //
  // pageUrlOverrides: {
  //   '/foo': '067dd719a912471ea9a3ac10710e7fdf',
  //   '/bar': '0be6efce9daf42688f65c76b89f8eb27'
  // }
  pageUrlOverrides: null,

  // whether to use the default notion navigation style or a custom one with links to
  // important pages. To use `navigationLinks`, set `navigationStyle` to `custom`.
  navigationStyle: 'custom'
  // navigationStyle: 'custom',
  // navigationLinks: [
  //   {
  //     title: 'About',
  //     pageId: 'f1199d37579b41cbabfc0b5174f4256a'
  //   },
  //   {
  //     title: 'Contact',
  //     pageId: '6a29ebcb935a4f0689fe661ab5f3b8d1'
  //   }
  // ]
})
