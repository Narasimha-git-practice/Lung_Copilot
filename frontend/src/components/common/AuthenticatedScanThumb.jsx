import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FileImage, Lock, RefreshCw } from 'lucide-react'
import { scansApi } from '../../services/api'
import { useAuthenticatedMedia } from '../../hooks/useAuthenticatedMedia'

export default function AuthenticatedScanThumb({ scan }) {
  const [retryCount, setRetryCount] = useState(0)
  const isDicom = scan?.mimeType === 'application/dicom'
  const media = useAuthenticatedMedia(
    scan?._id ? scansApi.getImagePath(scan._id) : null,
    Boolean(scan?._id && !isDicom),
    retryCount
  )

  return (
    <div className="h-44 rounded-xl bg-[#0b1218] flex items-center justify-center overflow-hidden border border-warm-300 relative">
      {isDicom ? (
        <div className="text-center p-4 text-warm-100 text-xs space-y-1">
          <FileImage className="w-6 h-6 mx-auto text-sage-300" />
          <p className="font-semibold">DICOM Object Stored</p>
          <p className="text-[11px] text-warm-200">Click Review Study for metadata</p>
        </div>
      ) : media.status === 'loading' ? (
        <span className="text-xs text-warm-200">Loading image...</span>
      ) : media.status === 'ready' ? (
        <img
          src={media.objectUrl}
          alt={scan.originalFilename}
          className="h-full w-full object-contain"
          onError={media.markCorrupt}
        />
      ) : (
        <div className="text-center p-4 text-warm-100 text-xs space-y-2">
          {media.status === 'forbidden' || media.status === 'unauthorized' ? (
            <Lock className="w-5 h-5 mx-auto text-rose-400" />
          ) : (
            <FileImage className="w-5 h-5 mx-auto text-amber-300" />
          )}
          <p>{media.errorMessage || 'Image unavailable'}</p>
          <button
            type="button"
            onClick={() => setRetryCount((c) => c + 1)}
            className="btn-secondary text-xs py-1 px-2.5 min-h-[34px]"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Retry</span>
          </button>
        </div>
      )}
      <Link
        to={`/patient/scans/${scan._id}`}
        className="sr-only"
      >
        Open study {scan.originalFilename}
      </Link>
    </div>
  )
}
