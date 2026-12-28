/**
 * LoadingSpinner — animated loading indicator.
 * @param {{ size?: 'sm'|'md'|'lg', label?: string }} props
 */
export default function LoadingSpinner({ size = 'md', label }) {
  const sizes = {
    sm: 'w-4 h-4 border-2',
    md: 'w-6 h-6 border-2',
    lg: 'w-10 h-10 border-3',
  }

  return (
    <div className="flex flex-col items-center justify-center gap-3">
      <div
        className={`${sizes[size]} rounded-full border-primary-600 border-t-transparent animate-spin`}
        role="status"
        aria-label={label || 'Loading...'}
      />
      {label && (
        <p className="text-sm text-slate-400 animate-pulse">{label}</p>
      )}
    </div>
  )
}
