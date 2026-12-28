import { useEffect, useRef, useState } from 'react'
import { fetchBinaryMedia, revokeRegisteredObjectUrl } from '../services/api'

/**
 * Loads an authenticated medical binary image via Axios (`responseType: 'blob'`).
 * - Cancels superseded requests cleanly with AbortController
 * - Revokes Object URLs on target change and unmount
 * - Surfaces distinct statuses: idle | loading | ready | unauthorized | forbidden | missing | unsupported | corrupt | error
 */
export function useAuthenticatedMedia(mediaPath, enabled = true, retryKey = 0) {
  const [state, setState] = useState({
    status: enabled && mediaPath ? 'loading' : 'idle',
    objectUrl: null,
    mimeType: null,
    errorMessage: '',
  })

  const currentUrlRef = useRef(null)

  useEffect(() => {
    // Revoke any previous objectUrl immediately on change
    if (currentUrlRef.current) {
      revokeRegisteredObjectUrl(currentUrlRef.current)
      currentUrlRef.current = null
    }

    if (!enabled || !mediaPath) {
      setState({ status: 'idle', objectUrl: null, mimeType: null, errorMessage: '' })
      return undefined
    }

    const controller = new AbortController()
    setState({ status: 'loading', objectUrl: null, mimeType: null, errorMessage: '' })

    fetchBinaryMedia(mediaPath, { signal: controller.signal }).then((res) => {
      if (controller.signal.aborted || res.status === 'aborted') return

      if (res.ok) {
        currentUrlRef.current = res.objectUrl
        setState({
          status: 'ready',
          objectUrl: res.objectUrl,
          mimeType: res.mimeType,
          errorMessage: '',
        })
      } else {
        setState({
          status: res.status || 'error',
          objectUrl: null,
          mimeType: null,
          errorMessage: res.message || 'Unable to load radiograph.',
        })
      }
    })

    return () => {
      controller.abort()
      if (currentUrlRef.current) {
        revokeRegisteredObjectUrl(currentUrlRef.current)
        currentUrlRef.current = null
      }
    }
  }, [mediaPath, enabled, retryKey])

  const markCorrupt = () => {
    if (currentUrlRef.current) {
      revokeRegisteredObjectUrl(currentUrlRef.current)
      currentUrlRef.current = null
    }
    setState({
      status: 'corrupt',
      objectUrl: null,
      mimeType: null,
      errorMessage: 'Image file failed browser decoding and appears corrupted.',
    })
  }

  return { ...state, markCorrupt }
}
