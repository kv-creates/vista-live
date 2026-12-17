import React from 'react';
import { BatteryCharging, Cpu, Download, Layers } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BATTERY_MODEL, VISTA_HARDWARE_BOM } from '../data/hardwareModel';

const PIPELINE_STAGES = [
  '1. Env Capture',
  '2. Recognition',
  '3. Tracking',
  '4. Distance Est.',
  '5. Local Model',
  '6. Trajectory',
  '7. Risk Engine',
  '8. Walkable Space',
  '9. Haptics/Audio',
  '10. Continuous',
];

export const SystemArchitecturePage: React.FC = () => {
  const totalEssentialInr = VISTA_HARDWARE_BOM.filter((b) => b.status === 'Essential').reduce(
    (sum, b) => sum + b.totalCostInr,
    0
  );

  const exportBomCsv = () => {
    const header =
      'Component,Suggested Model/Class,Quantity,Estimated Unit Cost (INR),Estimated Total Cost (INR),Purpose,Source/Pricing Assumption,Status';
    const rows = VISTA_HARDWARE_BOM.map((b) =>
      [
        `"${b.component}"`,
        `"${b.suggestedModel}"`,
        b.quantity,
        b.unitCostInr,
        b.totalCostInr,
        `"${b.purpose}"`,
        `"${b.pricingAssumption}"`,
        `"${b.status}"`,
      ].join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'VISTA_LIVE_BOM.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="vl-surface rounded-xl p-4">
        <div className="flex items-center gap-2 mb-3">
          <Layers className="w-4 h-4 text-[#79C8CE]" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#A7B0B2]">
            10-Stage Real-Time Perception Pipeline
          </h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {PIPELINE_STAGES.map((stage) => (
            <div
              key={stage}
              className="bg-[#111518] border border-white/10 rounded-lg px-2.5 py-2 text-xs font-mono text-[#79C8CE] text-center"
            >
              {stage}
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 vl-surface rounded-xl p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[#62B8AB]" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A7B0B2]">
              Proposed Future Hardware Architecture
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="bg-[#111518] rounded-lg p-3">
              <div className="text-[#79C8CE] font-semibold mb-1">Edge AI Compute</div>
              <p className="text-[#A7B0B2]">Raspberry Pi 5 + NPU standalone, or Android smartphone offload (~INR 5,780 BOM).</p>
            </div>
            <div className="bg-[#111518] rounded-lg p-3">
              <div className="text-[#79C8CE] font-semibold mb-1">Real-Time MCU (ESP32-S3)</div>
              <p className="text-[#A7B0B2]">Sequential 4x ultrasonic polling, ToF, IMU, MOSFET haptic PWM, BLE/NFC.</p>
            </div>
            <div className="bg-[#111518] rounded-lg p-3">
              <div className="text-[#79C8CE] font-semibold mb-1">5-Direction Sensing</div>
              <p className="text-[#A7B0B2]">Front (0°), Left (-35°), Right (+35°), Upper (head), Downward ToF + 120° cam.</p>
            </div>
            <div className="bg-[#111518] rounded-lg p-3">
              <div className="text-[#79C8CE] font-semibold mb-1">Non-Visual Feedback</div>
              <p className="text-[#A7B0B2]">Dual L/R vibration motors + bone-conduction audio preserving ambient hearing.</p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 vl-surface rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BatteryCharging className="w-4 h-4 text-[#8DBA9C]" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A7B0B2]">
                Battery Runtime Model (10,000 mAh)
              </h3>
            </div>
            <span className="text-xs font-mono text-[#8DBA9C]">
              {BATTERY_MODEL.estimatedRuntimeHours} hrs (Standalone)
            </span>
          </div>
          <p className="text-[11px] text-[#A7B0B2] font-mono">
            Usable: {BATTERY_MODEL.usableEnergyWh} Wh · Avg Load: {BATTERY_MODEL.totalAvgPowerW} W
          </p>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={BATTERY_MODEL.powerBreakdownW} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#2C363C" />
                <XAxis type="number" stroke="#A7B0B2" fontSize={10} unit="W" />
                <YAxis type="category" dataKey="subsystem" stroke="#A7B0B2" fontSize={10} width={165} />
                <Tooltip contentStyle={{ backgroundColor: '#1B2226', borderColor: '#2C363C', fontSize: 11 }} />
                <Bar dataKey="watts" fill="#62B8AB" radius={[0, 3, 3, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="vl-surface rounded-xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A7B0B2]">
              Indicative Bill of Materials (Estimated INR)
            </h3>
            <p className="text-[11px] text-[#A7B0B2]">
              Standalone: <span className="text-[#79C8CE] font-mono">INR {totalEssentialInr.toLocaleString('en-IN')}</span> · Smartphone-Offload: <span className="text-[#8DBA9C] font-mono">~INR {(totalEssentialInr - 7200).toLocaleString('en-IN')}</span>
            </p>
          </div>
          <button
            onClick={exportBomCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111518] border border-white/10 text-xs text-[#F1F1EC] hover:border-[#79C8CE]/50 transition"
          >
            <Download className="w-3.5 h-3.5" /> Export BOM CSV
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="text-[10px] uppercase text-[#A7B0B2] border-b border-white/10 font-mono">
              <tr>
                <th className="py-2 pr-3">Component</th>
                <th className="py-2 pr-3">Suggested Class</th>
                <th className="py-2 pr-2">Qty</th>
                <th className="py-2 pr-2">Unit (INR)</th>
                <th className="py-2 pr-2">Total (INR)</th>
                <th className="py-2 pr-3">Purpose</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {VISTA_HARDWARE_BOM.map((b) => (
                <tr key={b.component}>
                  <td className="py-2 pr-3 font-medium text-[#F1F1EC]">{b.component}</td>
                  <td className="py-2 pr-3 font-mono text-[#A7B0B2]">{b.suggestedModel}</td>
                  <td className="py-2 pr-2 font-mono">{b.quantity}</td>
                  <td className="py-2 pr-2 font-mono">₹{b.unitCostInr}</td>
                  <td className="py-2 pr-2 font-mono text-[#79C8CE]">₹{b.totalCostInr}</td>
                  <td className="py-2 pr-3 text-[#A7B0B2]">{b.purpose}</td>
                  <td className="py-2 font-mono text-[10px]">
                    <span className={b.status === 'Essential' ? 'text-[#8DBA9C]' : 'text-[#E7B76A]'}>
                      {b.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
