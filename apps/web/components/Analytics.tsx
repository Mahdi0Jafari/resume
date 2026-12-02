import Script from 'next/script'

/**
 * Umami tracker — only injects when both public envs are set.
 * NEXT_PUBLIC_UMAMI_URL=https://analytics.mahdijafari.ir
 * NEXT_PUBLIC_UMAMI_WEBSITE_ID=<uuid from Umami dashboard>
 */
export default function Analytics() {
  const src = process.env.NEXT_PUBLIC_UMAMI_URL?.replace(/\/$/, '')
  const websiteId = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID

  if (!src || !websiteId) return null

  return (
    <Script
      defer
      src={`${src}/script.js`}
      data-website-id={websiteId}
      strategy="afterInteractive"
    />
  )
}
