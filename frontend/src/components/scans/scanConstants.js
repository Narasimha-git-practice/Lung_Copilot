export const SUPPORTED_DISEASES = ['Infiltration', 'Effusion', 'Atelectasis', 'Nodule']

const INFERENCE_STATUS_DISPLAY = {
  complete: { label: 'Complete', cls: 'badge-green' },
  processing: { label: 'Processing', cls: 'badge-blue' },
  not_run: { label: 'Not Run', cls: 'badge-amber' },
  not_configured: { label: 'Not Configured', cls: 'badge-amber' },
  failed: { label: 'Failed', cls: 'badge-red' },
  unavailable: { label: 'Unavailable', cls: 'badge-red' },
}

export function getInferenceBadge(status) {
  return INFERENCE_STATUS_DISPLAY[status] || INFERENCE_STATUS_DISPLAY.not_configured
}
