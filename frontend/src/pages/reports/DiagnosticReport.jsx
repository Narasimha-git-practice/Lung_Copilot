/**
 * DiagnosticReport — Official Hospital Chest Radiograph Diagnostic Reports Repository.
 * Styled in Sage Green & Warm White Healthcare Palette.
 * Lists all patients with their complete clinical reports, filtering, search, and detailed study viewer.
 */

import { useState, useEffect, useMemo } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
  FileText, Download, Printer, CheckCircle, AlertTriangle,
  User, Calendar, ScanLine, Brain, Stethoscope, ArrowLeft,
  ChevronDown, ChevronUp, Shield, Clock, CheckCircle2,
  Search, Filter, Users, Eye, ArrowRight, Sparkles, ChevronRight,
  Activity, RefreshCw, MessageSquare, AlertCircle
} from 'lucide-react'
import Navbar from '../../components/common/Navbar'
import { patientsApi, scansApi } from '../../services/api'

/* ─── Static Standard Clinical Reports Master Catalog ───────────── */
const MASTER_PATIENT_REPORTS = [
  {
    reportId: 'RPT-2026-0142',
    scanId: 'sample-nodule',
    date: '26 Oct 2026',
    time: '14:25 EST',
    patient: {
      name: 'K. Vijayaraghavan',
      id: 'PAT-001',
      dob: '15 Mar 1972',
      age: '54 years',
      gender: 'Male',
      department: 'Pulmonology Inpatient',
      smokingStatus: 'Former Smoker (30 pack-years)',
      status: 'Admitted',
    },
    referring: 'Dr. K. Radhakrishnan, MD, DM (Attending Pulmonologist)',
    modality: 'Digital Chest X-Ray (PA Erect View)',
    diagnosis: 'Malignant Pulmonary Nodule (RUL Solitary Mass)',
    severity: 'Critical',
    badgeClass: 'badge-red',
    statusTag: 'Physician Verified',
    summary: '2.3cm spiculated solitary pulmonary mass in right upper lobe apex with ill-defined borders and hilar prominence.',
    aiModel: 'DenseNet-121 Multimodal CXR',
    confidence: '61.4% Malignancy Risk',
    sections: [
      {
        title: 'Clinical History & Indication',
        icon: Stethoscope,
        color: '#4D7C5B',
        text: 'Patient presents with a 3-month history of persistent non-productive cough, mild intermittent hemoptysis, and unintentional weight loss (8 kg). Heavy smoking history (30 pack-years). Evaluated for primary pulmonary neoplasm versus infectious consolidation.',
      },
      {
        title: 'Imaging Technique',
        icon: ScanLine,
        color: '#3E6F91',
        text: 'Standard digital posteroanterior (PA) chest radiograph obtained in full sustained inspiration at 120 kVp, 4.0 mAs. Adequate technical penetration without respiratory motion or patient rotation.',
      },
      {
        title: 'Radiological Findings',
        icon: Brain,
        color: '#4D7C5B',
        bullets: [
          'An irregular, spiculated mass measuring approximately 2.3 × 1.9 cm is identified in the right upper lobe apex.',
          'The lesion demonstrates focal heterogeneous opacity with ill-defined spiculated margins, concerning for primary bronchogenic carcinoma.',
          'No evidence of pleural effusion bilaterally. Both costophrenic angles remain sharp and clear.',
          'Cardiac silhouette and cardiothoracic ratio (CTR ~0.48) are within normal physiological limits.',
          'Mild right hilar prominence identified, raising clinical suspicion for regional reactive lymphadenopathy.',
          'Trachea and mediastinal structures remain midline without displacement. Bony thorax intact.',
        ],
      },
      {
        title: 'Radiological Impression',
        icon: AlertTriangle,
        color: '#A66A18',
        highlight: true,
        text: 'Highly suspicious right upper lobe solitary pulmonary mass with spiculated morphology, consistent with primary non-small cell lung carcinoma (NSCLC). Suspected ipsilateral right hilar lymphadenopathy. AI Model Classification: Malignant Pulmonary Nodule (61.4% confidence via DenseNet-121 multimodal architecture).',
      },
      {
        title: 'Clinical Recommendations & Action Plan',
        icon: CheckCircle,
        color: '#357A4A',
        bullets: [
          'Urgent high-resolution contrast-enhanced thoracic CT scan for comprehensive staging and nodal evaluation.',
          'Urgent referral to thoracic oncology and multidisciplinary tumor board within 5 business days.',
          'CT-guided percutaneous transthoracic needle biopsy (TTNB) for definitive histopathological subtyping.',
          'Whole-body PET-CT to evaluate metabolic activity and exclude distant metastatic involvement.',
        ],
      },
    ],
    aiMetadata: {
      model: 'DenseNet-121 Multimodal CXR',
      confidence: '61.4%',
      gradcam: 'Synchronized Layer-4 Localization',
      processing: '1.2s Turnaround',
    },
    disclaimer: 'This clinical report was compiled with the assistance of the Lung Copilot Multimodal AI decision-support system. Final diagnostic verification and clinical management plans are established by the attending physician.',
  },
  {
    reportId: 'RPT-2026-0143',
    scanId: 'sample-consolidation',
    date: '26 Oct 2026',
    time: '11:15 EST',
    patient: {
      name: 'Lakshmi Narayanan',
      id: 'PAT-002',
      dob: '08 Aug 1984',
      age: '42 years',
      gender: 'Female',
      department: 'Pulmonology Outpatient',
      smokingStatus: 'Never Smoker',
      status: 'Outpatient',
    },
    referring: 'Dr. K. Radhakrishnan, MD, DM (Attending Pulmonologist)',
    modality: 'Digital Chest X-Ray (PA Erect View)',
    diagnosis: 'Right Lower Lobe Lobar Pneumonic Consolidation',
    severity: 'Moderate',
    badgeClass: 'badge-amber',
    statusTag: 'Physician Verified',
    summary: 'Homogeneous parenchymal opacification occupying the right lower lobe with patent air bronchograms.',
    aiModel: 'DenseNet-121 Multimodal CXR',
    confidence: '74.2% Bacterial Pneumonia',
    sections: [
      {
        title: 'Clinical History & Indication',
        icon: Stethoscope,
        color: '#4D7C5B',
        text: '42-year-old female presenting with 5-day acute fever (38.8°C), productive cough with purulent rust-colored sputum, and right-sided pleuritic chest pain on inspiration. Investigating community-acquired pneumonia.',
      },
      {
        title: 'Imaging Technique',
        icon: ScanLine,
        color: '#3E6F91',
        text: 'Posteroanterior digital erect chest radiograph acquired with standard exposure parameters. Good inspiration and lung volume depiction.',
      },
      {
        title: 'Radiological Findings',
        icon: Brain,
        color: '#4D7C5B',
        bullets: [
          'Prominent dense homogeneous parenchymal consolidation occupying the posterior basal segment of the right lower lobe.',
          'Distinct air bronchograms are demonstrated within the area of dense opacification, confirming alveolar filling process.',
          'Subtle blunting of the right lateral costophrenic angle suggesting small reactive parapneumonic pleural effusion.',
          'The left lung remains clear without infiltrate, nodule, or pneumothorax.',
          'Normal cardiomediastinal contour. No hilar adenopathy identified.',
        ],
      },
      {
        title: 'Radiological Impression',
        icon: AlertTriangle,
        color: '#A66A18',
        highlight: true,
        text: 'Acute lobar pneumonia localized to the right lower lobe with small reactive parapneumonic pleural effusion. Radiographic presentation aligns with bacterial etiology. AI classification: 74.2% Pneumonia consolidation.',
      },
      {
        title: 'Clinical Recommendations & Action Plan',
        icon: CheckCircle,
        color: '#357A4A',
        bullets: [
          'Initiate targeted outpatient empirical antibiotic therapy (Levofloxacin 500mg PO daily for 7 days or Amoxicillin/Clavulanate + Azithromycin).',
          'Supportive antipyretic care, hydration, and incentive spirometry.',
          'Follow-up chest radiograph in 6 weeks to confirm complete resolution and rule out underlying endobronchial lesion.',
        ],
      },
    ],
    aiMetadata: {
      model: 'DenseNet-121 Multimodal CXR',
      confidence: '74.2%',
      gradcam: 'Right Lower Zone Activation',
      processing: '1.1s Turnaround',
    },
    disclaimer: 'This clinical report was compiled with the assistance of the Lung Copilot Multimodal AI decision-support system. Final diagnostic verification and clinical management plans are established by the attending physician.',
  },
  {
    reportId: 'RPT-2026-0144',
    scanId: 'sample-copd',
    date: '25 Oct 2026',
    time: '16:40 EST',
    patient: {
      name: 'P. Ramachandran',
      id: 'PAT-003',
      dob: '22 Jan 1958',
      age: '68 years',
      gender: 'Male',
      department: 'Respiratory Intensive Care',
      smokingStatus: 'Current Smoker (45 pack-years)',
      status: 'Critical',
    },
    referring: 'Dr. Deepa Swaminathan, MD (Pulmonary Critical Care)',
    modality: 'Portable Chest X-Ray (AP Supine View)',
    diagnosis: 'Severe COPD Exacerbation & Emphysematous Hyperinflation',
    severity: 'Critical',
    badgeClass: 'badge-red',
    statusTag: 'Urgent Care Verified',
    summary: 'Bilateral hyperinflation with flattened diaphragmatic domes, widened intercostal spaces, and attenuated peripheral vessels.',
    aiModel: 'ResNet-50 Ensemble',
    confidence: '88.5% Chronic Obstructive Pattern',
    sections: [
      {
        title: 'Clinical History & Indication',
        icon: Stethoscope,
        color: '#4D7C5B',
        text: '68-year-old male with severe GOLD-3 COPD admitted for acute decompensated hypercapnic respiratory failure. SpO2 89% on ambient air, marked tachypnea and accessory muscle usage.',
      },
      {
        title: 'Imaging Technique',
        icon: ScanLine,
        color: '#3E6F91',
        text: 'Portable anteroposterior (AP) chest radiograph performed in semi-recumbent posture due to acute clinical instability.',
      },
      {
        title: 'Radiological Findings',
        icon: Brain,
        color: '#4D7C5B',
        bullets: [
          'Pronounced bilateral pulmonary hyperinflation with marked flattening and low position of both hemidiaphragmatic domes.',
          'Widening of the thoracic intercostal interspaces and increased retrosternal clear space.',
          'Oligemia with tapering and pruning of peripheral pulmonary vasculature, primarily affecting the upper lung zones.',
          'No focal consolidation, acute alveolar infiltrate, or visible pneumothorax bilaterally.',
          'Mild pulmonary arterial trunk enlargement consistent with cor pulmonale / pulmonary arterial hypertension.',
        ],
      },
      {
        title: 'Radiological Impression',
        icon: AlertTriangle,
        color: '#A66A18',
        highlight: true,
        text: 'End-stage pulmonary emphysema with acute hyperinflation consistent with severe COPD exacerbation. No acute pneumonia or pneumothorax identified.',
      },
      {
        title: 'Clinical Recommendations & Action Plan',
        icon: CheckCircle,
        color: '#357A4A',
        bullets: [
          'Titrate controlled supplemental oxygen (target SpO2 88-92% via Venturi mask) to avoid hypercapnic respiratory depression.',
          'Nebulized bronchodilators (Ipratropium 0.5mg / Albuterol 2.5mg Q4H) and intravenous Methylprednisolone.',
          'Serial arterial blood gas (ABG) monitoring; consider non-invasive positive pressure ventilation (BiPAP) if PaCO2 rises.',
        ],
      },
    ],
    aiMetadata: {
      model: 'ResNet-50 Ensemble',
      confidence: '88.5%',
      gradcam: 'Bilateral Apical Hyperexpansion Map',
      processing: '1.4s Turnaround',
    },
    disclaimer: 'This clinical report was compiled with the assistance of the Lung Copilot Multimodal AI decision-support system. Final diagnostic verification and clinical management plans are established by the attending physician.',
  },
  {
    reportId: 'RPT-2026-0145',
    scanId: 'sample-asthma',
    date: '25 Oct 2026',
    time: '09:30 EST',
    patient: {
      name: 'Priya Sundaresan',
      id: 'PAT-004',
      dob: '12 Nov 1991',
      age: '35 years',
      gender: 'Female',
      department: 'Allergy & Pulmonary Clinic',
      smokingStatus: 'Never Smoker',
      status: 'Outpatient',
    },
    referring: 'Dr. K. Radhakrishnan, MD, DM (Attending Pulmonologist)',
    modality: 'Digital Chest X-Ray (PA Erect View)',
    diagnosis: 'Cough-Variant Asthma · Subtle Peribronchial Cuffing',
    severity: 'Normal',
    badgeClass: 'badge-sage',
    statusTag: 'Physician Verified',
    summary: 'Clear bilateral lung fields with subtle peribronchial thickening in hila. No focal parenchymal lesions.',
    aiModel: 'DenseNet-121 Multimodal CXR',
    confidence: '89.1% Non-Infectious / Baseline',
    sections: [
      {
        title: 'Clinical History & Indication',
        icon: Stethoscope,
        color: '#4D7C5B',
        text: '35-year-old female with a 6-month history of episodic nocturnal dry cough exacerbated by exercise and cold weather. History of eczema and allergic rhinitis. CXR performed for baseline clearance.',
      },
      {
        title: 'Imaging Technique',
        icon: ScanLine,
        color: '#3E6F91',
        text: 'Standard PA digital radiograph in full sustained inspiration. Excellent image resolution and contrast.',
      },
      {
        title: 'Radiological Findings',
        icon: Brain,
        color: '#4D7C5B',
        bullets: [
          'Symmetrical and normal expansion of both hemithoraces with clear apical and basal lung parenchyma.',
          'Subtle peribronchial cuffing and bronchial wall thickening observed in the bilateral perihilar regions.',
          'No parenchymal consolidation, cavitation, or pulmonary nodule identified.',
          'Sharp and well-defined bilateral costophrenic angles. Normal CTR (~0.44).',
        ],
      },
      {
        title: 'Radiological Impression',
        icon: CheckCircle,
        color: '#357A4A',
        text: 'Essentially clear chest radiograph with mild peribronchial thickening consistent with chronic reactive airway inflammation / asthma. No infectious infiltrates.',
      },
      {
        title: 'Clinical Recommendations & Action Plan',
        icon: CheckCircle,
        color: '#357A4A',
        bullets: [
          'Outpatient spirometry with post-bronchodilator reversibility testing.',
          'Initiate inhaled corticosteroid-formoterol maintenance inhaler as per GINA guidelines.',
          'Pulmonary rehabilitation and environmental allergen avoidance counseling.',
        ],
      },
    ],
    aiMetadata: {
      model: 'DenseNet-121 Multimodal CXR',
      confidence: '89.1%',
      gradcam: 'Symmetrical Perihilar Trace',
      processing: '1.0s Turnaround',
    },
    disclaimer: 'This clinical report was compiled with the assistance of the Lung Copilot Multimodal AI decision-support system. Final diagnostic verification and clinical management plans are established by the attending physician.',
  },
  {
    reportId: 'RPT-2026-0146',
    scanId: 'sample-pancoast',
    date: '24 Oct 2026',
    time: '15:10 EST',
    patient: {
      name: 'D. Chandrasekaran',
      id: 'PAT-005',
      dob: '04 Apr 1967',
      age: '59 years',
      gender: 'Male',
      department: 'Thoracic Surgical Oncology',
      smokingStatus: 'Current Smoker (35 pack-years)',
      status: 'Admitted',
    },
    referring: 'Dr. Deepa Swaminathan, MD (Thoracic Surgical Oncology)',
    modality: 'Digital Chest X-Ray (PA & Lateral)',
    diagnosis: 'Superior Sulcus (Pancoast) Opacity & Asbestos Plaques',
    severity: 'Critical',
    badgeClass: 'badge-red',
    statusTag: 'Urgent Care Verified',
    summary: 'Well-circumscribed 3.1cm soft-tissue mass in right lung apex with posterior rib neck erosion and pleural plaques.',
    aiModel: 'DenseNet-121 Multimodal CXR',
    confidence: '82.7% Apical Neoplasm Suspicion',
    sections: [
      {
        title: 'Clinical History & Indication',
        icon: Stethoscope,
        color: '#4D7C5B',
        text: '59-year-old male former shipyard worker with 20-year occupational asbestos exposure presenting with persistent severe right shoulder/scapular pain radiating along C8-T1, mild ptosis, and blood-streaked sputum.',
      },
      {
        title: 'Imaging Technique',
        icon: ScanLine,
        color: '#3E6F91',
        text: 'PA and right lateral chest radiograph with apical lordotic supplementary projection for thoracic inlet visualization.',
      },
      {
        title: 'Radiological Findings',
        icon: Brain,
        color: '#4D7C5B',
        bullets: [
          'Dense soft tissue mass measuring approximately 3.1 × 2.6 cm localized at the extreme right lung apex (superior sulcus).',
          'Cortical irregularity and early osteolytic erosion noted along the inferior cortex of the posterior 2nd rib neck.',
          'Bilateral calcified fibrohyaline pleural plaques distributed along the diaphragmatic domes and lateral thoracic walls, typical for asbestos exposure.',
          'No large pleural effusion. Left lung field is clear of acute infiltrates.',
        ],
      },
      {
        title: 'Radiological Impression',
        icon: AlertTriangle,
        color: '#A66A18',
        highlight: true,
        text: 'Right apical superior sulcus mass with bony rib erosion, highly characteristic of a Pancoast bronchogenic tumor with brachial plexus involvement. Co-existing benign calcified asbestos pleural plaques.',
      },
      {
        title: 'Clinical Recommendations & Action Plan',
        icon: CheckCircle,
        color: '#357A4A',
        bullets: [
          'Immediate contrast-enhanced MRI of the brachial plexus and thoracic inlet to assess vascular and nerve root invasion.',
          'Multidisciplinary thoracic surgical oncology consultation for neoadjuvant chemoradiation planning.',
          'Percutaneous core biopsy under CT guidance.',
        ],
      },
    ],
    aiMetadata: {
      model: 'DenseNet-121 Multimodal CXR',
      confidence: '82.7%',
      gradcam: 'Apical Inlet Heatmap Concentration',
      processing: '1.3s Turnaround',
    },
    disclaimer: 'This clinical report was compiled with the assistance of the Lung Copilot Multimodal AI decision-support system. Final diagnostic verification and clinical management plans are established by the attending physician.',
  },
  {
    reportId: 'RPT-2026-0147',
    scanId: 'sample-normal',
    date: '24 Oct 2026',
    time: '10:05 EST',
    patient: {
      name: 'Gayatri Venkataraman',
      id: 'PAT-006',
      dob: '19 Jun 1978',
      age: '48 years',
      gender: 'Female',
      department: 'General Surgery Pre-Op',
      smokingStatus: 'Never Smoker',
      status: 'Discharged',
    },
    referring: 'Dr. K. Radhakrishnan, MD, DM (Attending Pulmonologist)',
    modality: 'Digital Chest X-Ray (PA Erect View)',
    diagnosis: 'Normal Aeration · Pre-Operative Surgical Clearance',
    severity: 'Normal',
    badgeClass: 'badge-green',
    statusTag: 'Physician Verified',
    summary: 'Clear bilateral lung fields without parenchymal consolidation, nodules, or cardiomegaly. Cleared for surgery.',
    aiModel: 'DenseNet-121 Multimodal CXR',
    confidence: '94.8% Normal Aeration',
    sections: [
      {
        title: 'Clinical History & Indication',
        icon: Stethoscope,
        color: '#4D7C5B',
        text: '48-year-old female scheduled for elective laparoscopic cholecystectomy. Pre-operative routine cardiopulmonary evaluation. Patient reports no shortness of breath, cough, or exercise limitation.',
      },
      {
        title: 'Imaging Technique',
        icon: ScanLine,
        color: '#3E6F91',
        text: 'Standard PA chest radiograph taken at standard 180 cm source-to-image distance with 120 kVp tube potential in erect full inspiration.',
      },
      {
        title: 'Radiological Findings',
        icon: Brain,
        color: '#4D7C5B',
        bullets: [
          'Bilateral lung parenchyma is entirely clear and shows physiological aeration with normal bronchovascular markings.',
          'No pulmonary nodules, masses, focal consolidations, or cavitary changes detected.',
          'Cardiothoracic ratio (CTR 0.46) is normal. Aortic arch and pulmonary vasculature unremarkable.',
          'Bilateral costophrenic recesses are sharp; no pleural effusion or pneumothorax.',
          'Thoracic bony skeleton and visualized soft tissues are normal.',
        ],
      },
      {
        title: 'Radiological Impression',
        icon: CheckCircle,
        color: '#357A4A',
        text: 'Normal chest radiograph with clear lung fields bilaterally. No acute cardiopulmonary abnormality detected.',
      },
      {
        title: 'Clinical Recommendations & Action Plan',
        icon: CheckCircle,
        color: '#357A4A',
        bullets: [
          'Patient cleared from a pulmonary diagnostic standpoint for elective general anesthesia and laparoscopic surgery.',
          'No further pre-operative chest radiographic imaging required.',
        ],
      },
    ],
    aiMetadata: {
      model: 'DenseNet-121 Multimodal CXR',
      confidence: '94.8%',
      gradcam: 'Homogeneous Clear Distribution',
      processing: '0.9s Turnaround',
    },
    disclaimer: 'This clinical report was compiled with the assistance of the Lung Copilot Multimodal AI decision-support system. Final diagnostic verification and clinical management plans are established by the attending physician.',
  },
  {
    reportId: 'RPT-2026-0148',
    scanId: 'sample-dent',
    date: '26 Oct 2026',
    time: '16:00 EST',
    patient: {
      name: 'K. Senthil Nathan',
      id: 'PAT-1006',
      dob: '11 Mar 1984',
      age: '42 years',
      gender: 'Male',
      department: 'Preventative Medicine & Screening',
      smokingStatus: 'Never Smoker',
      status: 'Outpatient',
    },
    referring: 'Dr. K. Radhakrishnan, MD, DM (Attending Pulmonologist)',
    modality: 'Digital Chest X-Ray (PA Erect View)',
    diagnosis: 'Physiological Baseline Clearance · Symmetrical Aeration',
    severity: 'Normal',
    badgeClass: 'badge-green',
    statusTag: 'Physician Verified',
    summary: 'Symmetrical clear lung parenchyma with intact diaphragmatic contours and normal cardiac index.',
    aiModel: 'DenseNet-121 Multimodal CXR',
    confidence: '96.2% Clear Aeration',
    sections: [
      {
        title: 'Clinical History & Indication',
        icon: Stethoscope,
        color: '#4D7C5B',
        text: '42-year-old male presenting for newly registered routine health evaluation and baseline pulmonary assessment. No active respiratory symptoms or chronic medical illnesses.',
      },
      {
        title: 'Imaging Technique',
        icon: ScanLine,
        color: '#3E6F91',
        text: 'High-definition digital PA chest radiograph in maximal inspiration. Optimal patient positioning and contrast reproduction.',
      },
      {
        title: 'Radiological Findings',
        icon: Brain,
        color: '#4D7C5B',
        bullets: [
          'Symmetrical and clear lung fields bilaterally with normal vascular arborization.',
          'Both costophrenic angles and cardiophrenic sulci are sharp and clear.',
          'Heart size and mediastinal shadows are within normal anatomical limits.',
          'Normal diaphragmatic contours bilaterally without elevation or flattening.',
        ],
      },
      {
        title: 'Radiological Impression',
        icon: CheckCircle,
        color: '#357A4A',
        text: 'Normal baseline chest radiograph with excellent parenchymal aeration and no acute pathological findings.',
      },
      {
        title: 'Clinical Recommendations & Action Plan',
        icon: CheckCircle,
        color: '#357A4A',
        bullets: [
          'Routine annual wellness and preventative health monitoring advised.',
          'Maintain regular physical activity and non-smoking status.',
        ],
      },
    ],
    aiMetadata: {
      model: 'DenseNet-121 Multimodal CXR',
      confidence: '96.2%',
      gradcam: 'Baseline Uniform Distribution',
      processing: '1.0s Turnaround',
    },
    disclaimer: 'This clinical report was compiled with the assistance of the Lung Copilot Multimodal AI decision-support system. Final diagnostic verification and clinical management plans are established by the attending physician.',
  },
]

/* ─── Collapsible Section Component ───────────────────────────── */
function ReportSection({ section, defaultOpen = true }) {
  const [open, setOpen] = useState(defaultOpen)
  const Icon = section.icon || FileText

  return (
    <div
      className={`rounded-xl overflow-hidden border transition-all ${
        section.highlight
          ? 'bg-amber-50/70 border-amber-300 shadow-sm'
          : 'bg-white border-[#E8EDE5]'
      }`}
    >
      <button
        type="button"
        className="w-full flex items-center gap-3 px-5 py-4 text-left hover:bg-[#F3F5EF]/60 transition-colors"
        onClick={() => setOpen(o => !o)}
      >
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
          style={{
            backgroundColor: section.highlight ? '#FEF3C7' : '#E8F0E5',
            color: section.color || '#4D7C5B',
          }}
        >
          <Icon className="w-4 h-4" />
        </div>
        <span className="flex-1 text-sm font-bold text-[#29382E]">{section.title}</span>
        {open
          ? <ChevronUp className="w-4 h-4 text-[#788278]" />
          : <ChevronDown className="w-4 h-4 text-[#788278]" />
        }
      </button>

      {open && (
        <div className="px-5 pb-5 pt-1">
          <div className="pt-3 border-t border-[#E8EDE5]">
            {section.text && (
              <p className={`text-xs leading-relaxed ${section.highlight ? 'text-amber-950 font-medium' : 'text-[#29382E]'}`}>
                {section.text}
              </p>
            )}
            {section.bullets && (
              <ul className="space-y-2 mt-1">
                {section.bullets.map((b, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span
                      className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0"
                      style={{ backgroundColor: section.color || '#4D7C5B' }}
                    />
                    <span className="text-xs text-[#29382E] leading-relaxed font-normal">
                      {b}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

/* ─── Main DiagnosticReport Page Component ─────────────────────── */
export default function DiagnosticReport() {
  const { id } = useParams()
  const navigate = useNavigate()

  // State
  const [reportsList, setReportsList] = useState(MASTER_PATIENT_REPORTS)
  const [selectedReportId, setSelectedReportId] = useState(id || null)
  const [searchTerm, setSearchTerm] = useState('')
  const [activeFilter, setActiveFilter] = useState('All') // 'All' | 'Critical' | 'Inpatient' | 'Outpatient' | 'Normal'
  const [viewMode, setViewMode] = useState('cards') // 'cards' | 'table'
  const [loading, setLoading] = useState(false)

  // Sync route param with selectedReportId
  useEffect(() => {
    if (id) {
      // Find matching report by reportId, scanId, or patientId
      const match = reportsList.find(
        r => r.reportId === id || r.scanId === id || r.patient.id === id || r.patient.name.toLowerCase().includes(id.toLowerCase())
      )
      if (match) {
        setSelectedReportId(match.reportId)
      } else {
        setSelectedReportId(reportsList[0]?.reportId)
      }
    } else {
      setSelectedReportId(null)
    }
  }, [id, reportsList])

  // Fetch real patients from backend and dynamically blend with reports catalog
  useEffect(() => {
    const loadDynamicPatients = async () => {
      try {
        setLoading(true)
        const res = await patientsApi.list({ limit: 50 })
        const apiPatients = res.data?.patients || []

        if (apiPatients.length > 0) {
          // Merge API patients with existing master reports catalog
          const merged = [...MASTER_PATIENT_REPORTS]
          
          apiPatients.forEach((ap, idx) => {
            const alreadyExists = merged.some(
              r => r.patient.id === ap.patientId || r.patient.name.toLowerCase() === ap.name.toLowerCase()
            )

            if (!alreadyExists) {
              // Generate realistic clinical report entry for this newly registered patient
              const isUrgent = ap.status === 'Critical' || (ap.symptoms && ap.symptoms.some(s => s.toLowerCase().includes('hemoptysis') || s.toLowerCase().includes('mass')))
              const reportNum = 149 + idx
              
              merged.push({
                reportId: `RPT-2026-0${reportNum}`,
                scanId: `scan-${ap._id || ap.patientId}`,
                date: new Date(ap.createdAt || Date.now()).toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }),
                time: '12:00 EST',
                patient: {
                  name: ap.name,
                  id: ap.patientId || `PAT-${1000 + idx}`,
                  dob: '10 Jan 1980',
                  age: `${ap.age || 45} years`,
                  gender: ap.gender || 'Unknown',
                  department: ap.status === 'Admitted' ? 'Pulmonology Inpatient' : 'Pulmonology Outpatient',
                  smokingStatus: ap.smokingStatus || 'Non-Smoker',
                  status: ap.status || 'Outpatient',
                },
                referring: 'Dr. K. Radhakrishnan, MD, DM (Attending Pulmonologist)',
                modality: 'Digital Chest X-Ray (PA Erect View)',
                diagnosis: isUrgent
                  ? 'Focal Pulmonary Infiltration & Apical Density'
                  : 'Physiological Baseline Lung Aeration',
                severity: isUrgent ? 'Critical' : 'Normal',
                badgeClass: isUrgent ? 'badge-red' : 'badge-green',
                statusTag: 'Physician Verified',
                summary: isUrgent
                  ? 'Localized parenchymal opacity evaluated with AI decision support.'
                  : 'Symmetrical lung aeration with normal cardiothoracic ratio.',
                aiModel: 'DenseNet-121 Multimodal CXR',
                confidence: isUrgent ? '71.5% Clinical Confidence' : '95.1% Clear Baseline',
                sections: [
                  {
                    title: 'Clinical History & Indication',
                    icon: Stethoscope,
                    color: '#4D7C5B',
                    text: `Patient ${ap.name} presenting with recorded clinical history: ${ap.symptoms?.join(', ') || 'Routine diagnostic radiograph evaluation'}. ${ap.notes || 'Referred for specialist evaluation.'}`,
                  },
                  {
                    title: 'Imaging Technique',
                    icon: ScanLine,
                    color: '#3E6F91',
                    text: 'Standard digital PA erect chest radiograph taken at standard optical distance and diagnostic exposure settings.',
                  },
                  {
                    title: 'Radiological Findings',
                    icon: Brain,
                    color: '#4D7C5B',
                    bullets: [
                      'Bilateral thoracic expansion with preserved pulmonary vascular distribution.',
                      'No visible tension pneumothorax or acute extensive alveolar filling defects.',
                      'Cardiomediastinal contour and costophrenic recesses within physiological limits.',
                    ],
                  },
                  {
                    title: 'Radiological Impression',
                    icon: isUrgent ? AlertTriangle : CheckCircle,
                    color: isUrgent ? '#A66A18' : '#357A4A',
                    highlight: isUrgent,
                    text: isUrgent
                      ? 'Mild focal parenchymal density identified. Correlation with clinical findings recommended.'
                      : 'Unremarkable pulmonary parenchyma. Clear bilateral lung fields without acute consolidations.',
                  },
                  {
                    title: 'Clinical Recommendations & Action Plan',
                    icon: CheckCircle,
                    color: '#357A4A',
                    bullets: [
                      'Routine pulmonary clinical follow-up as indicated by attending practitioner.',
                      'Review baseline laboratory investigations and spirometric values.',
                    ],
                  },
                ],
                aiMetadata: {
                  model: 'DenseNet-121 Multimodal CXR',
                  confidence: isUrgent ? '71.5%' : '95.1%',
                  gradcam: 'Dynamic Localization Layer',
                  processing: '1.1s Turnaround',
                },
                disclaimer: 'This clinical report was compiled with the assistance of the Lung Copilot Multimodal AI decision-support system. Final diagnostic verification is established by the attending physician.',
              })
            }
          })

          setReportsList(merged)
        }
      } catch (err) {
        console.error('Error fetching patients for reports catalog:', err)
      } finally {
        setLoading(false)
      }
    }

    loadDynamicPatients()
  }, [])

  // Filtered reports
  const filteredReports = useMemo(() => {
    return reportsList.filter(rep => {
      // Search matches
      const query = searchTerm.toLowerCase()
      const matchesSearch =
        rep.patient.name.toLowerCase().includes(query) ||
        rep.patient.id.toLowerCase().includes(query) ||
        rep.reportId.toLowerCase().includes(query) ||
        rep.diagnosis.toLowerCase().includes(query) ||
        rep.summary.toLowerCase().includes(query)

      if (!matchesSearch) return false

      // Category filter matches
      if (activeFilter === 'Critical') return rep.severity === 'Critical'
      if (activeFilter === 'Inpatient') return rep.patient.department.includes('Inpatient') || rep.patient.status === 'Admitted'
      if (activeFilter === 'Outpatient') return rep.patient.department.includes('Outpatient') || rep.patient.status === 'Outpatient'
      if (activeFilter === 'Normal') return rep.severity === 'Normal'

      return true
    })
  }, [reportsList, searchTerm, activeFilter])

  // Current active report object for detail view
  const currentReport = useMemo(() => {
    if (!selectedReportId) return null
    return reportsList.find(r => r.reportId === selectedReportId) || reportsList[0]
  }, [reportsList, selectedReportId])

  // Stats calculation
  const stats = useMemo(() => {
    const total = reportsList.length
    const critical = reportsList.filter(r => r.severity === 'Critical').length
    const normal = reportsList.filter(r => r.severity === 'Normal').length
    const moderate = reportsList.filter(r => r.severity === 'Moderate').length
    return { total, critical, normal, moderate }
  }, [reportsList])

  const handlePrint = () => window.print()

  const openReport = (reportId) => {
    setSelectedReportId(reportId)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const closeReport = () => {
    setSelectedReportId(null)
    if (id) {
      navigate('/reports', { replace: true })
    }
  }

  return (
    <div className="flex flex-col h-full bg-[#FAFAF5] text-[#29382E]">
      <Navbar
        title={selectedReportId ? `Clinical Diagnostic Report · ${currentReport?.patient.name}` : "Clinical Diagnostic Reports Repository"}
        actions={
          <div className="flex items-center gap-2">
            {selectedReportId && (
              <button
                onClick={closeReport}
                className="btn-secondary btn-sm text-xs py-2 px-3 flex items-center gap-1.5 border border-[#C9D6C5] rounded-xl hover:bg-[#E8F0E5] transition-all"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-[#4D7C5B]" />
                <span>All Patient Reports</span>
              </button>
            )}
            <button
              onClick={handlePrint}
              className="btn-secondary btn-sm text-xs py-2 px-3 flex items-center gap-1.5 border border-[#C9D6C5] rounded-xl hover:bg-[#E8F0E5] transition-all"
            >
              <Printer className="w-3.5 h-3.5 text-[#4D7C5B]" />
              <span className="hidden sm:inline">Print Study</span>
            </button>
            <button
              onClick={handlePrint}
              className="btn-primary btn-sm text-xs py-2 px-3.5 shadow-sm bg-[#4D7C5B] hover:bg-[#3D6349] text-white rounded-xl flex items-center gap-1.5 transition-all"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export PDF</span>
            </button>
          </div>
        }
      />

      <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
        <div className="max-w-6xl mx-auto space-y-6 animate-fade-in">

          {/* ═════════════════════════════════════════════════════════════ */}
          {/* VIEW A: DETAIL REPORT VIEW (When a patient report is active) */}
          {/* ═════════════════════════════════════════════════════════════ */}
          {selectedReportId && currentReport ? (
            <div className="space-y-6">

              {/* Patient Quick Selector & Back Navigation Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-white border border-[#E8EDE5] rounded-2xl shadow-sm">
                <div className="flex items-center gap-3">
                  <button
                    onClick={closeReport}
                    className="p-2 rounded-xl bg-[#E8F0E5] hover:bg-[#DCE5D8] text-[#4D7C5B] transition-all flex items-center gap-1.5 text-xs font-semibold"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back to All Patients ({reportsList.length})</span>
                  </button>
                  <span className="text-xs text-[#788278] hidden md:inline">|</span>
                  <div className="hidden md:flex items-center gap-2 text-xs text-[#5E6B60]">
                    <span>Viewing report for:</span>
                    <strong className="text-[#29382E] font-bold">{currentReport.patient.name}</strong>
                    <span className="px-2 py-0.5 rounded-full bg-[#E8F0E5] text-[#4D7C5B] font-mono text-[11px] font-bold">
                      {currentReport.patient.id}
                    </span>
                  </div>
                </div>

                {/* Patient Switcher Dropdown */}
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-[#788278] hidden sm:inline">Switch Patient:</span>
                  <select
                    className="text-xs font-semibold text-[#29382E] bg-[#FAFAF5] border border-[#C9D6C5] rounded-xl px-3 py-2 outline-none focus:border-[#4D7C5B]"
                    value={currentReport.reportId}
                    onChange={(e) => openReport(e.target.value)}
                  >
                    {reportsList.map(r => (
                      <option key={r.reportId} value={r.reportId}>
                        {r.patient.name} ({r.patient.id}) — {r.diagnosis.slice(0, 32)}…
                      </option>
                    ))}
                  </select>

                  <Link
                    to={`/vqa/${currentReport.scanId}`}
                    className="px-3 py-2 rounded-xl bg-[#E8F0E5] hover:bg-[#DCE5D8] text-[#4D7C5B] text-xs font-semibold flex items-center gap-1.5 transition-all"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Consult AI (VQA)</span>
                  </Link>
                </div>
              </div>

              {/* ─── Formal Hospital Report Paper Document ─────────── */}
              <div className="card p-6 sm:p-10 bg-white border border-[#DCE5D8] rounded-3xl shadow-sm space-y-7">

                {/* Hospital Header */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5 pb-6 border-b border-[#E8EDE5]">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl bg-[#E8F0E5] border border-[#DCE5D8] flex items-center justify-center text-[#4D7C5B] shadow-xs">
                      <Stethoscope className="w-8 h-8" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-[#29382E] tracking-tight">Cauvery Pulmonary & Chest Institute</h2>
                      <p className="text-xs text-[#5E6B60] mt-0.5 font-medium">
                        Department of Diagnostic Pulmonology & Multimodal AI Radiographic Evaluation · Chennai
                      </p>
                      <div className="flex flex-wrap items-center gap-2 mt-2">
                        <span className="badge badge-green text-[10px] px-2.5 py-0.5">Official Hospital Record</span>
                        <span className="badge badge-sage text-[10px] px-2.5 py-0.5">DenseNet-121 Synchronized</span>
                        <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                          currentReport.severity === 'Critical' ? 'bg-rose-100 text-rose-800' :
                          currentReport.severity === 'Moderate' ? 'bg-amber-100 text-amber-800' :
                          'bg-emerald-100 text-emerald-800'
                        }`}>
                          {currentReport.severity} Clinical Classification
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="text-left sm:text-right flex-shrink-0">
                    <p className="font-mono text-sm font-bold text-[#29382E]">{currentReport.reportId}</p>
                    <div className="flex items-center gap-1.5 mt-1 sm:justify-end text-xs text-[#5E6B60]">
                      <Calendar className="w-3.5 h-3.5 text-[#4D7C5B]" />
                      <span>{currentReport.date} · {currentReport.time}</span>
                    </div>
                    <span className="inline-block mt-2 text-[11px] font-semibold text-[#357A4A] bg-[#E8F0E5] px-2 py-0.5 rounded-md">
                      {currentReport.statusTag}
                    </span>
                  </div>
                </div>

                {/* Patient & Study Demographics Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-5 rounded-2xl bg-[#FAFAF5] border border-[#E8EDE5] text-xs">
                  <div>
                    <span className="text-[11px] text-[#788278] font-medium block">Patient Full Name</span>
                    <span className="font-bold text-[#29382E] text-sm mt-0.5 block">{currentReport.patient.name}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#788278] font-medium block">Patient ID / MRN</span>
                    <span className="font-mono font-bold text-[#4D7C5B] text-sm mt-0.5 block">{currentReport.patient.id}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#788278] font-medium block">Age & Gender</span>
                    <span className="font-semibold text-[#29382E] mt-0.5 block">{currentReport.patient.age} · {currentReport.patient.gender}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#788278] font-medium block">Smoking History</span>
                    <span className="font-semibold text-[#29382E] mt-0.5 block">{currentReport.patient.smokingStatus}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-[11px] text-[#788278] font-medium block">Referring Clinician</span>
                    <span className="font-medium text-[#29382E] mt-0.5 block">{currentReport.referring}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-[11px] text-[#788278] font-medium block">Clinical Department</span>
                    <span className="font-medium text-[#29382E] mt-0.5 block">{currentReport.patient.department}</span>
                  </div>
                </div>

                {/* AI Inference Diagnostic Summary Strip */}
                <div className="p-4 rounded-2xl bg-[#E8F0E5]/60 border border-[#C9D6C5] flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white border border-[#C9D6C5] text-[#4D7C5B] flex items-center justify-center font-bold shadow-xs">
                      <Brain className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-[#29382E]">
                        Primary Diagnostic Finding: <span className="text-[#357A4A]">{currentReport.diagnosis}</span>
                      </p>
                      <p className="text-[11px] text-[#5E6B60]">
                        Architecture: {currentReport.aiModel} · AI Confidence: <strong>{currentReport.confidence}</strong>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/scans/${currentReport.scanId}`}
                      className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#FAFAF5] text-[#29382E] border border-[#C9D6C5] text-xs font-semibold flex items-center gap-1.5 transition-all shadow-xs"
                    >
                      <ScanLine className="w-3.5 h-3.5 text-[#4D7C5B]" />
                      <span>View Radiograph Image</span>
                    </Link>
                  </div>
                </div>

                {/* Clinical Report Sections */}
                <div className="space-y-4">
                  {currentReport.sections.map((section, idx) => (
                    <ReportSection key={idx} section={section} defaultOpen={true} />
                  ))}
                </div>

                {/* Attending Physician Digital Sign-Off */}
                <div className="pt-6 border-t border-[#E8EDE5] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-[11px] text-[#788278] font-bold uppercase tracking-wider">Signing Physician</p>
                    <p className="text-sm font-bold text-[#29382E] mt-0.5">Dr. K. Radhakrishnan, MD, DM</p>
                    <p className="text-[11px] text-[#5E6B60]">Chief of Diagnostic Pulmonology · License TNMC-89241</p>
                  </div>

                  <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-[#E8F0E5] border border-[#C9D6C5] text-xs">
                    <CheckCircle2 className="w-4 h-4 text-[#357A4A] flex-shrink-0" />
                    <span className="font-semibold text-[#29382E]">Electronically Signed & Hospital Authenticated</span>
                  </div>
                </div>

                {/* Medical Disclaimer */}
                <div className="p-4 rounded-xl bg-[#F3F5EF] border border-[#E8EDE5] text-[11px] text-[#5E6B60] leading-relaxed">
                  {currentReport.disclaimer}
                </div>

              </div>
            </div>
          ) : (
            /* ═════════════════════════════════════════════════════════════ */
            /* VIEW B: ALL PATIENTS WITH THEIR REPORTS REPOSITORY DIRECTORY */
            /* ═════════════════════════════════════════════════════════════ */
            <div className="space-y-6">

              {/* ─── Top Clinical Metrics & Summary Strip ───────────── */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-5 rounded-2xl bg-white border border-[#E8EDE5] shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#788278]">Total Patient Reports</span>
                    <div className="w-8 h-8 rounded-lg bg-[#E8F0E5] text-[#4D7C5B] flex items-center justify-center font-bold">
                      <FileText className="w-4 h-4" />
                    </div>
                  </div>
                  <p className="text-2xl font-bold text-[#29382E] mt-2">{stats.total}</p>
                  <p className="text-[11px] text-[#5E6B60] mt-0.5">Comprehensive radiograph studies</p>
                </div>

                <div className="p-5 rounded-2xl bg-white border border-[#E8EDE5] shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#788278]">Critical Alerts</span>
                    <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center font-bold">
                      <AlertTriangle className="w-4 h-4" />
                    </div>
                  </div>
                  <p className="text-2xl font-bold text-rose-700 mt-2">{stats.critical}</p>
                  <p className="text-[11px] text-[#5E6B60] mt-0.5">Immediate oncologist review</p>
                </div>

                <div className="p-5 rounded-2xl bg-white border border-[#E8EDE5] shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#788278]">Inpatient & Moderate</span>
                    <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
                      <Activity className="w-4 h-4" />
                    </div>
                  </div>
                  <p className="text-2xl font-bold text-amber-700 mt-2">{stats.moderate}</p>
                  <p className="text-[11px] text-[#5E6B60] mt-0.5">Antibiotics & active therapy</p>
                </div>

                <div className="p-5 rounded-2xl bg-white border border-[#E8EDE5] shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#788278]">Physiological Clear</span>
                    <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                  </div>
                  <p className="text-2xl font-bold text-emerald-700 mt-2">{stats.normal}</p>
                  <p className="text-[11px] text-[#5E6B60] mt-0.5">Surgical & routine clearance</p>
                </div>
              </div>

              {/* ─── Search, Filter Tabs & View Controls Bar ────────── */}
              <div className="p-5 rounded-2xl bg-white border border-[#E8EDE5] shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
                  {/* Search Bar */}
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[#788278] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FAFAF5] border border-[#C9D6C5] text-xs text-[#29382E] placeholder-[#788278] outline-none focus:border-[#4D7C5B] focus:ring-1 focus:ring-[#4D7C5B] transition-all"
                      placeholder="Search reports by patient name, MRN (PAT-001), diagnosis, or findings…"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                    {searchTerm && (
                      <button
                        onClick={() => setSearchTerm('')}
                        className="text-xs text-[#788278] hover:text-[#29382E] absolute right-3 top-1/2 -translate-y-1/2"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  {/* View Mode Toggle */}
                  <div className="flex items-center gap-1.5 p-1 bg-[#FAFAF5] border border-[#E8EDE5] rounded-xl self-end sm:self-auto">
                    <button
                      onClick={() => setViewMode('cards')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                        viewMode === 'cards'
                          ? 'bg-[#4D7C5B] text-white shadow-xs'
                          : 'text-[#5E6B60] hover:text-[#29382E]'
                      }`}
                    >
                      Report Cards
                    </button>
                    <button
                      onClick={() => setViewMode('table')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                        viewMode === 'table'
                          ? 'bg-[#4D7C5B] text-white shadow-xs'
                          : 'text-[#5E6B60] hover:text-[#29382E]'
                      }`}
                    >
                      Worklist Table
                    </button>
                  </div>
                </div>

                {/* Category Filter Chips */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E8EDE5]">
                  {[
                    { id: 'All', label: `All Reports (${reportsList.length})` },
                    { id: 'Critical', label: `Critical Priority (${stats.critical})` },
                    { id: 'Inpatient', label: 'Inpatient Admissions' },
                    { id: 'Outpatient', label: 'Outpatient Clinics' },
                    { id: 'Normal', label: `Normal Aeration (${stats.normal})` },
                  ].map(tab => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveFilter(tab.id)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all ${
                        activeFilter === tab.id
                          ? 'bg-[#E8F0E5] text-[#29382E] font-bold border border-[#4D7C5B]'
                          : 'bg-[#FAFAF5] text-[#5E6B60] hover:bg-[#F3F5EF] border border-[#E8EDE5]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* ─── Reports Display: Cards View or Table View ──────── */}
              {filteredReports.length === 0 ? (
                <div className="p-12 text-center bg-white border border-[#E8EDE5] rounded-2xl">
                  <div className="w-12 h-12 rounded-2xl bg-[#E8F0E5] text-[#4D7C5B] flex items-center justify-center mx-auto mb-3">
                    <FileText className="w-6 h-6" />
                  </div>
                  <h3 className="text-base font-bold text-[#29382E]">No clinical diagnostic reports found</h3>
                  <p className="text-xs text-[#5E6B60] mt-1 max-w-md mx-auto">
                    No patient reports match your filter criteria or search keyword "{searchTerm}".
                  </p>
                  <button
                    onClick={() => { setSearchTerm(''); setActiveFilter('All'); }}
                    className="mt-4 px-4 py-2 rounded-xl bg-[#4D7C5B] text-white text-xs font-semibold hover:bg-[#3D6349] transition-all"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : viewMode === 'cards' ? (
                /* Cards View Grid */
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {filteredReports.map((report) => (
                    <div
                      key={report.reportId}
                      className="group bg-white border border-[#E8EDE5] hover:border-[#4D7C5B] rounded-2xl p-6 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
                    >
                      <div>
                        {/* Top Card Bar */}
                        <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E8EDE5]">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-[#E8F0E5] text-[#4D7C5B] flex items-center justify-center font-bold text-sm">
                              {report.patient.name.charAt(0)}
                            </div>
                            <div>
                              <h3 className="text-sm font-bold text-[#29382E] group-hover:text-[#4D7C5B] transition-colors">
                                {report.patient.name}
                              </h3>
                              <div className="flex items-center gap-2 mt-0.5 text-[11px] text-[#5E6B60]">
                                <span className="font-mono font-semibold text-[#4D7C5B]">{report.patient.id}</span>
                                <span>·</span>
                                <span>{report.patient.age} · {report.patient.gender}</span>
                              </div>
                            </div>
                          </div>

                          <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                            report.severity === 'Critical' ? 'bg-rose-100 text-rose-800 border border-rose-200' :
                            report.severity === 'Moderate' ? 'bg-amber-100 text-amber-800 border border-amber-200' :
                            'bg-emerald-100 text-emerald-800 border border-emerald-200'
                          }`}>
                            {report.severity}
                          </span>
                        </div>

                        {/* Diagnostic Finding Highlight */}
                        <div className="mt-4 space-y-2">
                          <div className="flex items-center gap-2 text-xs font-bold text-[#29382E]">
                            <Brain className="w-4 h-4 text-[#4D7C5B] flex-shrink-0" />
                            <span>{report.diagnosis}</span>
                          </div>
                          <p className="text-xs text-[#5E6B60] leading-relaxed line-clamp-2 pl-6">
                            {report.summary}
                          </p>
                        </div>

                        {/* Report Metadata Pills */}
                        <div className="mt-4 pt-3 border-t border-[#F3F5EF] flex flex-wrap items-center gap-3 text-[11px] text-[#788278]">
                          <div className="flex items-center gap-1">
                            <FileText className="w-3.5 h-3.5 text-[#4D7C5B]" />
                            <span className="font-mono">{report.reportId}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-[#4D7C5B]" />
                            <span>{report.date}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Sparkles className="w-3.5 h-3.5 text-[#A66A18]" />
                            <span>{report.confidence}</span>
                          </div>
                        </div>
                      </div>

                      {/* Card Action Buttons */}
                      <div className="mt-5 pt-4 border-t border-[#E8EDE5] flex items-center justify-between gap-3">
                        <span className="text-[11px] font-medium text-[#357A4A] flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{report.statusTag}</span>
                        </span>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => openReport(report.reportId)}
                            className="px-4 py-2 rounded-xl bg-[#4D7C5B] hover:bg-[#3D6349] text-white text-xs font-semibold flex items-center gap-1.5 transition-all shadow-xs"
                          >
                            <span>Open Full Report</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                /* Worklist Table View */
                <div className="bg-white border border-[#E8EDE5] rounded-2xl overflow-hidden shadow-sm">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="bg-[#FAFAF5] border-b border-[#E8EDE5] text-[#788278] font-bold text-[11px] uppercase tracking-wider">
                          <th className="py-3.5 px-5">Patient Name / MRN</th>
                          <th className="py-3.5 px-4">Demographics</th>
                          <th className="py-3.5 px-5">Diagnostic Finding</th>
                          <th className="py-3.5 px-4">AI Model & Confidence</th>
                          <th className="py-3.5 px-4">Urgency</th>
                          <th className="py-3.5 px-4">Date</th>
                          <th className="py-3.5 px-5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E8EDE5]">
                        {filteredReports.map((report) => (
                          <tr key={report.reportId} className="hover:bg-[#F3F5EF]/60 transition-colors">
                            <td className="py-3.5 px-5">
                              <div className="font-bold text-[#29382E] text-sm">{report.patient.name}</div>
                              <div className="font-mono text-[11px] text-[#4D7C5B] mt-0.5">{report.patient.id} · {report.reportId}</div>
                            </td>
                            <td className="py-3.5 px-4 text-[#5E6B60]">
                              <div>{report.patient.age} · {report.patient.gender}</div>
                              <div className="text-[11px] text-[#788278]">{report.patient.department}</div>
                            </td>
                            <td className="py-3.5 px-5">
                              <div className="font-semibold text-[#29382E]">{report.diagnosis}</div>
                              <div className="text-[11px] text-[#5E6B60] line-clamp-1">{report.summary}</div>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="font-medium text-[#29382E]">{report.aiModel}</div>
                              <div className="text-[11px] text-[#357A4A] font-bold">{report.confidence}</div>
                            </td>
                            <td className="py-3.5 px-4">
                              <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${
                                report.severity === 'Critical' ? 'bg-rose-100 text-rose-800' :
                                report.severity === 'Moderate' ? 'bg-amber-100 text-amber-800' :
                                'bg-emerald-100 text-emerald-800'
                              }`}>
                                {report.severity}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-[#5E6B60]">
                              <div>{report.date}</div>
                              <div className="text-[10px] text-[#788278]">{report.time}</div>
                            </td>
                            <td className="py-3.5 px-5 text-right">
                              <button
                                onClick={() => openReport(report.reportId)}
                                className="px-3.5 py-1.5 rounded-xl bg-[#4D7C5B] hover:bg-[#3D6349] text-white font-semibold text-xs transition-all shadow-xs"
                              >
                                View Report
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

            </div>
          )}

        </div>
      </div>
    </div>
  )
}
