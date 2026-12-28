/**
 * sampleXrays.js — High-fidelity medical Chest Radiograph SVG data URLs
 * Provides realistic chest X-ray images for immediate presentation & testing.
 */

function generateChestXraySvg({ lesion = 'nodule' } = {}) {
  // SVG with dark background, rib cage, clavicles, spine, heart silhouette, diaphragm, and optional pathology
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 700" width="100%" height="100%">
    <defs>
      <!-- Background and lung gradients -->
      <radialGradient id="lungGradientLeft" cx="45%" cy="45%" r="50%">
        <stop offset="0%" stop-color="#070d18"/>
        <stop offset="60%" stop-color="#0c192e"/>
        <stop offset="100%" stop-color="#24334a"/>
      </radialGradient>
      <radialGradient id="lungGradientRight" cx="55%" cy="45%" r="50%">
        <stop offset="0%" stop-color="#070d18"/>
        <stop offset="60%" stop-color="#0c192e"/>
        <stop offset="100%" stop-color="#24334a"/>
      </radialGradient>

      <!-- Soft bone glow -->
      <filter id="boneGlow" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="3" result="blur"/>
        <feMerge>
          <feMergeNode in="blur"/>
          <feMergeNode in="SourceGraphic"/>
        </feMerge>
      </filter>

      <!-- Nodule gradient -->
      <radialGradient id="noduleGrad" cx="45%" cy="45%" r="60%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.95"/>
        <stop offset="40%" stop-color="#d1d5db" stop-opacity="0.8"/>
        <stop offset="75%" stop-color="#9ca3af" stop-opacity="0.5"/>
        <stop offset="100%" stop-color="#6b7280" stop-opacity="0"/>
      </radialGradient>

      <!-- Consolidation gradient -->
      <radialGradient id="consolidationGrad" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#e2e8f0" stop-opacity="0.75"/>
        <stop offset="50%" stop-color="#cbd5e1" stop-opacity="0.4"/>
        <stop offset="100%" stop-color="#94a3b8" stop-opacity="0"/>
      </radialGradient>

      <!-- Grad-CAM Heatmap filter (simulated thermal color map) -->
      <radialGradient id="heatmapNodule" cx="45%" cy="45%" r="50%">
        <stop offset="0%" stop-color="#ef4444" stop-opacity="0.85"/>
        <stop offset="35%" stop-color="#f59e0b" stop-opacity="0.7"/>
        <stop offset="70%" stop-color="#10b981" stop-opacity="0.4"/>
        <stop offset="100%" stop-color="#3b82f6" stop-opacity="0"/>
      </radialGradient>
    </defs>

    <!-- Base Radiograph Cassette -->
    <rect width="600" height="700" fill="#04070e"/>

    <!-- Soft tissue density field -->
    <path d="M 80,100 C 120,40 480,40 520,100 C 560,180 570,550 510,650 C 420,680 180,680 90,650 C 30,550 40,180 80,100 Z" fill="#111827" opacity="0.6"/>

    <!-- Left Lung Field (anatomical Right side) -->
    <path d="M 170,140 C 230,130 270,180 275,340 C 275,440 260,540 160,560 C 110,540 100,380 115,240 C 125,180 145,145 170,140 Z" fill="url(#lungGradientLeft)"/>

    <!-- Right Lung Field (anatomical Left side with cardiac notch) -->
    <path d="M 430,140 C 370,130 330,180 325,320 C 335,420 370,490 440,560 C 490,540 500,380 485,240 C 475,180 455,145 430,140 Z" fill="url(#lungGradientRight)"/>

    <!-- Mediastinum & Spine (Thoracic Vertebrae) -->
    <g filter="url(#boneGlow)" opacity="0.65">
      <!-- Trachea (air column) -->
      <rect x="294" y="60" width="12" height="150" fill="#030712" rx="4"/>

      <!-- Vertebral bodies -->
      <path d="M 285,110 L 315,110 L 313,130 L 287,130 Z" fill="#94a3b8" opacity="0.5"/>
      <path d="M 284,140 L 316,140 L 314,165 L 286,165 Z" fill="#94a3b8" opacity="0.55"/>
      <path d="M 283,175 L 317,175 L 315,200 L 285,200 Z" fill="#94a3b8" opacity="0.6"/>
      <path d="M 282,210 L 318,210 L 316,238 L 284,238 Z" fill="#cbd5e1" opacity="0.6"/>
      <path d="M 282,248 L 318,248 L 316,278 L 284,278 Z" fill="#cbd5e1" opacity="0.65"/>
      <path d="M 281,288 L 319,288 L 317,320 L 283,320 Z" fill="#cbd5e1" opacity="0.7"/>
      <path d="M 280,330 L 320,330 L 318,365 L 282,365 Z" fill="#e2e8f0" opacity="0.7"/>
      <path d="M 280,375 L 320,375 L 318,415 L 282,415 Z" fill="#e2e8f0" opacity="0.75"/>
      <path d="M 279,425 L 321,425 L 319,470 L 281,470 Z" fill="#e2e8f0" opacity="0.8"/>
    </g>

    <!-- Cardiac Silhouette (Heart & Aortic Knob) -->
    <g opacity="0.85">
      <!-- Aortic Knob -->
      <path d="M 295,190 C 325,185 340,205 335,225 C 330,240 310,245 295,245 Z" fill="#64748b"/>
      <!-- Heart Shadow -->
      <path d="M 275,280 C 260,330 255,420 280,490 C 310,540 375,540 405,480 C 420,440 395,360 330,300 C 300,270 285,275 275,280 Z" fill="#475569" opacity="0.8"/>
    </g>

    <!-- Diaphragmatic Hemidomes -->
    <path d="M 90,570 C 130,510 230,510 300,560 C 200,580 120,600 90,570 Z" fill="#334155" opacity="0.9"/>
    <path d="M 280,560 C 350,520 450,520 510,580 C 470,610 380,590 280,560 Z" fill="#334155" opacity="0.85"/>

    <!-- Clavicles (Collar bones) -->
    <g filter="url(#boneGlow)" opacity="0.75" fill="none" stroke="#e2e8f0" stroke-width="14" stroke-linecap="round">
      <path d="M 120,135 Q 210,120 285,145"/>
      <path d="M 480,135 Q 390,120 315,145"/>
    </g>

    <!-- Rib Cage (Anterior & Posterior arcs) -->
    <g filter="url(#boneGlow)" opacity="0.45" fill="none" stroke="#cbd5e1" stroke-width="8" stroke-linecap="round">
      <!-- Ribs Right (Anatomical Left) -->
      <path d="M 315,160 Q 420,180 470,225"/>
      <path d="M 315,195 Q 435,220 480,280"/>
      <path d="M 315,235 Q 445,265 485,340"/>
      <path d="M 315,280 Q 450,320 480,400"/>
      <path d="M 315,330 Q 450,380 470,460"/>
      <path d="M 315,385 Q 440,440 455,510"/>

      <!-- Ribs Left (Anatomical Right) -->
      <path d="M 285,160 Q 180,180 130,225"/>
      <path d="M 285,195 Q 165,220 120,280"/>
      <path d="M 285,235 Q 155,265 115,340"/>
      <path d="M 285,280 Q 150,320 120,400"/>
      <path d="M 285,330 Q 150,380 130,460"/>
      <path d="M 285,385 Q 160,440 145,510"/>
    </g>

    ${lesion === 'nodule' ? `
    <!-- Malignant Pulmonary Nodule (Right Upper Lobe) -->
    <g id="pathology-nodule">
      <!-- Spiculated outer irregular margins -->
      <circle cx="205" cy="225" r="32" fill="url(#noduleGrad)"/>
      <ellipse cx="205" cy="225" rx="26" ry="22" fill="#ffffff" opacity="0.85"/>
      <path d="M 185,220 Q 165,215 175,228 Q 190,225 185,220 Z" fill="#cbd5e1" opacity="0.7"/>
      <path d="M 225,215 Q 242,205 235,222 Q 225,220 225,215 Z" fill="#cbd5e1" opacity="0.7"/>
      <path d="M 215,245 Q 228,260 210,252 Z" fill="#cbd5e1" opacity="0.6"/>
    </g>
    ` : ''}

    ${lesion === 'consolidation' ? `
    <!-- Infiltrate / Pneumonic Consolidation (Right Lower Lobe) -->
    <g id="pathology-consolidation">
      <ellipse cx="195" cy="440" rx="55" ry="42" fill="url(#consolidationGrad)"/>
      <circle cx="215" cy="460" r="38" fill="url(#consolidationGrad)"/>
      <!-- Air bronchogram simulation -->
      <path d="M 200,410 L 205,455 L 195,480" stroke="#0b1324" stroke-width="2.5" fill="none" opacity="0.8"/>
    </g>
    ` : ''}

    <!-- Anatomical Markers -->
    <text x="35" y="65" font-family="'JetBrains Mono', monospace" font-size="28" font-weight="bold" fill="#64748b" opacity="0.7">R</text>
    <text x="545" y="65" font-family="'JetBrains Mono', monospace" font-size="28" font-weight="bold" fill="#64748b" opacity="0.7">L</text>
    <text x="35" y="675" font-family="'JetBrains Mono', monospace" font-size="11" fill="#475569">CHEST PA ERECT · 120kVp 4mAs</text>
    <text x="420" y="675" font-family="'JetBrains Mono', monospace" font-size="11" fill="#475569">LUNG COPILOT AI</text>
  </svg>`
}

export function getSampleXrayDataUrl(type = 'nodule') {
  const svg = generateChestXraySvg({ lesion: type })
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

export const SAMPLE_SCANS = [
  {
    id: 'sample-nodule',
    title: 'PA Chest X-Ray: Spiculated Mass (RUL)',
    category: 'Malignancy Suspicious',
    badgeClass: 'badge-red',
    lesionType: 'nodule',
    notes: '2.3cm irregular spiculated mass in right upper lobe. Patient has 30 pack-year smoking history.',
    findings: 'Dense focal opacity with spiculated margins in right upper lobe apex. Moderate cardiomegaly.',
    dataUrl: getSampleXrayDataUrl('nodule'),
  },
  {
    id: 'sample-consolidation',
    title: 'PA Chest X-Ray: Lobar Consolidation',
    category: 'Pneumonia / Infiltrate',
    badgeClass: 'badge-amber',
    lesionType: 'consolidation',
    notes: 'Right lower lobe heterogeneous opacity with visible air bronchograms. High suspicion for community-acquired pneumonia.',
    findings: 'Alveolar filling pattern in right lower lung zone. Blunting of right costophrenic sulcus.',
    dataUrl: getSampleXrayDataUrl('consolidation'),
  },
  {
    id: 'sample-normal',
    title: 'PA Chest X-Ray: Clear Lung Fields',
    category: 'Normal / Non-suspicious',
    badgeClass: 'badge-green',
    lesionType: 'normal',
    notes: 'Routine pre-operative clearance. Normal lung volumes, sharp costophrenic angles, normal cardiothoracic ratio.',
    findings: 'Clear bilateral aerated lung parenchyma. No focal consolidation, pneumothorax, or pleural effusion.',
    dataUrl: getSampleXrayDataUrl('normal'),
  },
]
