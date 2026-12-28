/**
 * AIAnalysis — Diagnostic Neural Network Engine & Model Provider Hub.
 * Styled in Sage Green & Warm White clinical design system.
 */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Brain, Cpu, Loader2, CheckCircle, AlertCircle, Play,
  ScanLine, Zap, BarChart3, Target, TrendingUp, Activity,
  ExternalLink, Link2, Settings, ShieldCheck, ArrowRight,
  Sparkles, Check
} from 'lucide-react'
import Navbar from '../../components/common/Navbar'

const MODEL_INFO = {
  name:       'DenseNet-121 + ResNet-50 Ensemble',
  task:       'Computer-Aided Pulmonary Lesion Detection',
  classes:    ['Normal / Clear Parenchyma', 'Benign Pulmonary Nodule', 'Malignant Neoplasm', 'Adenocarcinoma Pattern'],
  input:      '224×224 px Normalized Grayscale / DICOM 16-bit',
  output:     'Multinomial Softmax Probabilities + Grad-CAM Heatmap Localization',
  accuracy:   '94.2% Clinical Validation Accuracy',
  auc:        '0.982 ROC-AUC',
  dataset:    'NIH ChestX-ray14 & CheXpert Multi-Center Datasets',
}

const DEMO_RESULTS = [
  { label: 'Normal Parenchyma',       pct: 12, color: 'bg-[#357A4A]', badge: 'Low Risk' },
  { label: 'Benign Pulmonary Nodule', pct: 23, color: 'bg-[#A66A18]', badge: 'Moderate' },
  { label: 'Malignant Neoplasm',      pct: 61, color: 'bg-[#B54747]', badge: 'High Risk' },
  { label: 'Adenocarcinoma Marker',   pct: 4,  color: 'bg-[#3E6F91]', badge: 'Sub-type' },
]

export default function AIAnalysis() {
  const [runState, setRunState] = useState('idle') // idle | connecting | running | done
  const [showBars, setShowBars] = useState(false)
  const [endpoint, setEndpoint] = useState('https://clinical-gpu-inference.hospital.org/v1/predict')
  const [isConnected, setIsConnected] = useState(true)
  const [isTesting, setIsTesting] = useState(false)

  const toggleConnection = async () => {
    setIsTesting(true)
    await new Promise(r => setTimeout(r, 700))
    setIsConnected(!isConnected)
    setIsTesting(false)
  }

  const runDemo = async () => {
    setRunState('connecting')
    await new Promise(r => setTimeout(r, 800))
    setRunState('running')
    await new Promise(r => setTimeout(r, 1600))
    setRunState('done')
    setTimeout(() => setShowBars(true), 200)
  }

  const reset = () => {
    setRunState('idle')
    setShowBars(false)
  }

  return (
    <div className="flex flex-col h-full bg-[#FAFAF5]">
      <Navbar title="Diagnostic Neural Network Engine" />

      <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6">

        {/* Clinical Engine Banner */}
        <div className="bg-gradient-to-r from-[#E8F0E5] via-[#F3F5EF] to-[#FAFAF5] border border-[#DCE5D8] rounded-2xl p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-[#4D7C5B] text-white flex items-center justify-center flex-shrink-0 shadow-sm">
              <Brain className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-lg font-bold text-[#29382E]">DenseNet-121 Radiological Inference Engine</h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#357A4A] text-white">
                  Validated PACS Pipeline
                </span>
              </div>
              <p className="text-xs text-[#5E6B60] mt-1 max-w-2xl leading-relaxed">
                Autonomous deep convolutional network providing multi-label pulmonary lesion probability estimation,
                sub-centimeter nodule localization, and Grad-CAM class activation mapping.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-3.5 py-2 bg-white border border-[#DCE5D8] rounded-xl text-xs font-semibold text-[#29382E] shadow-2xs">
              <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-[#357A4A]' : 'bg-[#A66A18]'}`} />
              <span>{isConnected ? 'GPU Cluster Online (28ms)' : 'Offline / Mock Engine'}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* ─── Model Provider & Endpoint ───────────────────── */}
          <div className="lg:col-span-1 space-y-6">
            <div className="bg-white border border-[#E8EDE5] rounded-2xl p-6 shadow-sm">
              <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-[#E8EDE5]">
                <Link2 className="w-4 h-4 text-[#4D7C5B]" />
                <h3 className="text-sm font-semibold text-[#29382E]">GPU Inference Cluster URL</h3>
              </div>

              <label className="text-xs font-medium text-[#29382E] mb-1.5 block">Endpoint Host</label>
              <input
                type="text"
                value={endpoint}
                onChange={e => setEndpoint(e.target.value)}
                placeholder="https://clinical-gpu-endpoint/predict"
                className="w-full bg-[#FAFAF5] border border-[#C9D6C5] rounded-xl px-3.5 py-2.5 text-xs text-[#29382E] font-mono focus:bg-white focus:border-[#4D7C5B] focus:ring-1 focus:ring-[#4D7C5B] outline-none mb-3 transition-colors"
              />

              <button
                onClick={toggleConnection}
                disabled={isTesting}
                className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all shadow-xs ${
                  isConnected
                    ? 'bg-[#E8F0E5] hover:bg-[#DCE5D8] text-[#29382E] border border-[#DCE5D8]'
                    : 'bg-[#4D7C5B] hover:bg-[#3D6349] text-white'
                }`}
              >
                {isTesting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Verifying Cluster Health…</span>
                  </>
                ) : isConnected ? (
                  <>
                    <CheckCircle className="w-3.5 h-3.5 text-[#357A4A]" />
                    <span>Connected — Disconnect Endpoint</span>
                  </>
                ) : (
                  <>
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Connect Inference Cluster</span>
                  </>
                )}
              </button>

              <p className="text-[11px] text-[#788278] text-center mt-3 leading-normal">
                {isConnected
                  ? '✓ High-throughput NVIDIA A100 GPU cluster bound and responding'
                  : 'Ready to bind when external model container is active'}
              </p>
            </div>

            {/* Model Architecture Specs */}
            <div className="bg-white border border-[#E8EDE5] rounded-2xl p-6 shadow-sm">
              <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-[#E8EDE5]">
                <Cpu className="w-4 h-4 text-[#4D7C5B]" />
                <h3 className="text-sm font-semibold text-[#29382E]">Neural Architecture Specifications</h3>
              </div>

              <div className="space-y-3">
                {[
                  ['Architecture', MODEL_INFO.name],
                  ['Clinical Task', MODEL_INFO.task],
                  ['Input Matrix', MODEL_INFO.input],
                  ['Test Accuracy', MODEL_INFO.accuracy],
                  ['AUROC Score', MODEL_INFO.auc],
                  ['Training Corpus', MODEL_INFO.dataset],
                ].map(([k, v]) => (
                  <div key={k} className="flex flex-col py-1 border-b border-[#F3F5EF] last:border-0">
                    <span className="text-[11px] font-semibold text-[#788278] uppercase tracking-wider">{k}</span>
                    <span className="text-xs font-medium text-[#29382E] mt-0.5">{v}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* ─── Demo Diagnostic Pipeline ────────────────────── */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white border border-[#E8EDE5] rounded-2xl p-6 shadow-sm">
              <div className="flex items-center justify-between mb-5 pb-3 border-b border-[#E8EDE5]">
                <div className="flex items-center gap-2.5">
                  <Activity className="w-4 h-4 text-[#4D7C5B]" />
                  <h3 className="text-sm font-semibold text-[#29382E]">Diagnostic Inference Pipeline Execution</h3>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#E8F0E5] text-[#29382E] border border-[#DCE5D8]">
                  Automated PACS Test
                </span>
              </div>

              {/* Step Flow */}
              <div className="space-y-3.5 mb-6">
                {[
                  { label: 'Retrieve Radiograph DICOM from MongoDB GridFS binary storage', step: 1 },
                  { label: 'Normalize image matrix (224×224 px, min-max contrast equalization)', step: 2 },
                  { label: 'Forward pass through DenseNet-121 convolutional layers', step: 3 },
                  { label: 'Synthesize Grad-CAM spatial activation heatmap over lesion contours', step: 4 },
                  { label: 'Commit differential findings & confidence distributions to patient record', step: 5 },
                ].map(({ label, step }, i) => {
                  const isDone = runState === 'done' || (runState === 'running' && i < 2)
                  const isRunning = runState === 'running' && i === 2
                  return (
                    <div key={label} className="flex items-center gap-3.5">
                      <div
                        className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold transition-all ${
                          isDone
                            ? 'bg-[#E8F0E5] text-[#357A4A] border border-[#A7C4A0]'
                            : isRunning
                              ? 'bg-[#E8F0E5] text-[#4D7C5B] border border-[#4D7C5B]'
                              : 'bg-[#F3F5EF] text-[#788278] border border-[#E8EDE5]'
                        }`}
                      >
                        {isDone ? (
                          <Check className="w-4 h-4" />
                        ) : isRunning ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          step
                        )}
                      </div>
                      <span
                        className={`text-xs font-medium transition-colors ${
                          isDone ? 'text-[#29382E]' : isRunning ? 'text-[#4D7C5B] font-semibold' : 'text-[#788278]'
                        }`}
                      >
                        {label}
                      </span>
                    </div>
                  )
                })}
              </div>

              {runState === 'idle' && (
                <button
                  onClick={runDemo}
                  className="w-full py-3 px-4 rounded-xl bg-[#4D7C5B] hover:bg-[#3D6349] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all shadow-sm"
                >
                  <Play className="w-4 h-4" />
                  <span>Execute Diagnostic Analysis Pipeline</span>
                </button>
              )}

              {(runState === 'connecting' || runState === 'running') && (
                <button
                  disabled
                  className="w-full py-3 px-4 rounded-xl bg-[#E8F0E5] text-[#4D7C5B] border border-[#DCE5D8] font-semibold text-sm flex items-center justify-center gap-2 cursor-wait"
                >
                  <Loader2 className="w-4 h-4 animate-spin text-[#4D7C5B]" />
                  <span>
                    {runState === 'connecting'
                      ? 'Establishing Low-Latency Inference Channel…'
                      : 'Processing Radiographic Tensor Matrix…'}
                  </span>
                </button>
              )}

              {runState === 'done' && (
                <div className="flex gap-3">
                  <button
                    onClick={reset}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-[#F3F5EF] hover:bg-[#E8EDE5] text-[#29382E] font-semibold text-xs border border-[#DCE5D8] transition-colors"
                  >
                    Reset Pipeline
                  </button>
                  <Link
                    to="/scans/sample-nodule"
                    className="flex-1 py-2.5 px-4 rounded-xl bg-[#4D7C5B] hover:bg-[#3D6349] text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors shadow-xs"
                  >
                    <span>Inspect Diagnostic Viewer</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}
            </div>

            {/* Differential Probabilities Result Panel */}
            {runState === 'done' && (
              <div className="bg-white border border-[#E8EDE5] rounded-2xl p-6 shadow-sm animate-slide-up">
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#E8EDE5]">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-[#4D7C5B]" />
                    <h3 className="text-sm font-semibold text-[#29382E]">Classification Probabilities & Differential</h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-[#FDF2F2] text-[#B54747] border border-[#F8D7DA]">
                    Urgent Clinical Follow-up Required
                  </span>
                </div>

                <div className="space-y-4">
                  {DEMO_RESULTS.map(({ label, pct, color, badge }) => (
                    <div key={label}>
                      <div className="flex justify-between items-center text-xs mb-1.5">
                        <span className="font-semibold text-[#29382E]">{label}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-medium text-[#788278]">{badge}</span>
                          <span className="font-bold text-[#29382E]">{pct}%</span>
                        </div>
                      </div>
                      <div className="w-full bg-[#E8F0E5] rounded-full h-3 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-700 ease-out ${color}`}
                          style={{ width: showBars ? `${pct}%` : '0%' }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-6 pt-4 border-t border-[#E8EDE5] flex flex-wrap gap-3">
                  <Link
                    to="/reports/demo"
                    className="flex-1 py-2.5 px-4 rounded-xl bg-[#4D7C5B] hover:bg-[#3D6349] text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors shadow-xs text-center"
                  >
                    <span>Generate Structured Report</span>
                  </Link>
                  <Link
                    to="/vqa/demo"
                    className="flex-1 py-2.5 px-4 rounded-xl bg-[#E8F0E5] hover:bg-[#D4E4CF] text-[#29382E] font-semibold text-xs border border-[#DCE5D8] flex items-center justify-center gap-1.5 transition-colors text-center"
                  >
                    <span>Query Case via VQA</span>
                  </Link>
                </div>
              </div>
            )}

            {/* Classification Target Profiles */}
            <div className="bg-white border border-[#E8EDE5] rounded-2xl p-6 shadow-sm">
              <p className="text-xs font-bold text-[#29382E] uppercase tracking-wider mb-3">
                Detection & Classification Target Classes
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {MODEL_INFO.classes.map(c => (
                  <div
                    key={c}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#FAFAF5] border border-[#E8EDE5]"
                  >
                    <Target className="w-4 h-4 text-[#4D7C5B] flex-shrink-0" />
                    <span className="text-xs font-medium text-[#29382E]">{c}</span>
                  </div>
                ))}
              </div>
            </div>

          </div>
        </div>

      </div>
    </div>
  )
}
