import type { EvidenceGroup } from '@/lib/evidence'

/**
 * Highlight colours per evidence group. Chosen to stay distinct from the risk colours
 * (green/amber/red) and the raises/lowers colours (red/blue). Each mark also carries a
 * title and the legend names the groups, so colour is never the only cue.
 */
export const EVIDENCE_STYLES: Record<EvidenceGroup, { label: string; mark: string; swatch: string }> = {
  troponin: { label: 'Troponin', mark: 'bg-rose-100 decoration-rose-400', swatch: 'bg-rose-200 border-rose-400' },
  ecg: { label: 'ECG', mark: 'bg-fuchsia-100 decoration-fuchsia-400', swatch: 'bg-fuchsia-200 border-fuchsia-400' },
  symptoms: { label: 'Symptoms', mark: 'bg-orange-100 decoration-orange-400', swatch: 'bg-orange-200 border-orange-400' },
  history: { label: 'History', mark: 'bg-sky-100 decoration-sky-400', swatch: 'bg-sky-200 border-sky-400' },
  labs: { label: 'Labs', mark: 'bg-teal-100 decoration-teal-500', swatch: 'bg-teal-200 border-teal-500' },
  vitals: { label: 'Vitals', mark: 'bg-indigo-100 decoration-indigo-400', swatch: 'bg-indigo-200 border-indigo-400' },
  demographics: { label: 'Demographics', mark: 'bg-slate-200/80 decoration-slate-400', swatch: 'bg-slate-200 border-slate-400' },
  'not-used': {
    label: 'Not used by model',
    mark: 'bg-transparent decoration-slate-400 decoration-dashed',
    swatch: 'bg-white border-slate-400 border-dashed',
  },
}

export const LEGEND_ORDER: EvidenceGroup[] = ['troponin', 'ecg', 'symptoms', 'history', 'labs', 'vitals', 'demographics', 'not-used']
