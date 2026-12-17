import React from 'react';
import { BookOpen, FileText, ShieldAlert } from 'lucide-react';

const DOC_FILES = [
  { name: 'README.md', desc: 'Project overview, setup, run instructions, and project structure.' },
  { name: 'docs/PROBLEM_STATEMENT.md', desc: 'OVERCLOCK 2027 Domain 5 PS-02 interpretation, target users, and objectives.' },
  { name: 'docs/SYSTEM_ARCHITECTURE.md', desc: '5-sensor + camera + IMU architecture, ESP32-S3/RPi5 pipeline, and feedback.' },
  { name: 'docs/ALGORITHMS.md', desc: 'Kalman-style tracking, 2D CPA/TTC math, occupancy grid, and 7-tier risk engine.' },
  { name: 'docs/SENSOR_LIMITATIONS.md', desc: 'Soft curtains, transparent glass, angled walls, sunlight, occlusion, and mitigation.' },
  { name: 'docs/TESTING_AND_RESULTS.md', desc: '10 deterministic scenarios, 13 metric definitions, and baseline comparisons.' },
  { name: 'docs/SAFETY_AND_FAILURE_MODES.md', desc: 'UNKNOWN states, sensor faults, conservative corridor wording, white-cane complement.' },
  { name: 'docs/INDOOR_NAVIGATION.md', desc: 'BLE approach detection, passive NFC confirmation, and university waypoint graph.' },
  { name: 'docs/COST_AND_BATTERY.md', desc: 'Indicative INR BOM, smartphone-offload pathway, and Wh/W battery model.' },
  { name: 'docs/COMPETITOR_ANALYSIS.md', desc: 'Evidence-based comparison with smart canes, AI wearables, and indoor beacons.' },
  { name: 'docs/RESEARCH_REFERENCES.md', desc: 'Verifiable academic papers, WHO data, and sensor datasheets.' },
];

export const DocumentationPage: React.FC = () => {
  return (
    <div className="space-y-4">
      <div className="vl-surface rounded-xl p-4">
        <div className="flex items-center gap-2 mb-2">
          <BookOpen className="w-4 h-4 text-[#79C8CE]" />
          <h2 className="text-sm font-semibold text-[#F1F1EC]">
            VISTA LIVE — Engineering Documentation & Deliverables
          </h2>
        </div>
        <p className="text-xs text-[#A7B0B2] leading-relaxed">
          VISTA LIVE (Vision Intelligence, Spatial Tracking and Assistance) is an offline-first, uncertainty-aware
          predictive mobility simulation designed to complement a conventional white cane—never replace it.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {DOC_FILES.map((doc) => (
          <div key={doc.name} className="vl-surface rounded-xl p-3.5 flex items-start gap-3">
            <FileText className="w-4 h-4 text-[#62B8AB] shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-mono font-semibold text-[#79C8CE]">{doc.name}</div>
              <div className="text-xs text-[#A7B0B2] mt-0.5">{doc.desc}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="vl-surface rounded-xl p-4 border-[#E7B76A]/30 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-[#E7B76A] shrink-0 mt-0.5" />
        <div className="text-xs text-[#A7B0B2] leading-relaxed">
          <span className="font-semibold text-[#E7B76A]">Scope & Validation Honesty Statement:</span>{' '}
          This Round 1 submission is a software-based engineering simulation. No physical hardware prototype has been
          manufactured, and no field trials with visually impaired participants have been conducted yet.
        </div>
      </div>
    </div>
  );
};
