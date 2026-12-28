/**
 * sampleXrays.js — Opt-in development/test fixtures only.
 * Never used as an automatic fallback for real patients, empty responses, or errors.
 */

export const IS_DEMO_FIXTURES_ENABLED =
  Boolean(import.meta.env?.DEV) && import.meta.env?.VITE_ENABLE_DEMO_FIXTURES === 'true'

export function getSampleXrayDataUrl() {
  if (!IS_DEMO_FIXTURES_ENABLED) return ''
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 460"><rect width="400" height="460" fill="#0b1220"/><text x="200" y="230" fill="#94a3b8" font-size="14" text-anchor="middle" font-family="sans-serif">DEV TEST FIXTURE ONLY</text></svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

export const SAMPLE_SCANS = []
