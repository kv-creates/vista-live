# Testing Methodology & Simulation Results

## 1. Deterministic Experimental Setup
All benchmarks are executed by `src/simulator/benchmarks/evaluator.ts` (`npm run benchmarks`) using fixed seed `202705` across **10 predefined scenarios** (`60 frames` per scenario at `10 Hz` = `6.0 s` simulated per scenario).

## 2. Measured Simulation Results (Seed: 202705)
| Metric | Baseline A (Front Distance Only) | Baseline B (Multi-Sensor Threshold) | VISTA LIVE (Proposed) |
| :--- | :--- | :--- | :--- |
| **Precision (%)** | 100.0% | 100.0% | **97.9%** |
| **Recall (%)** | 21.6% | 42.8% | **89.7%** |
| **False Positive Rate (%)** | 0.0% | 0.0% | 31.4% |
| **False Negative Rate (%)** | 78.4% | 57.2% | **10.3%** |
| **Tracking Continuity (%)** | 0.0% | 0.0% | **55.2%** |
| **Detection Lead Time (s)** | 1.88 s | 2.25 s | **3.48 s** |
| **Collision Warning Lead Time (s)** | 1.88 s | 2.25 s | **1.61 s** |
| **Avg Cycle Latency (ms)** | 0.40 ms | 0.70 ms | **0.06 ms** |
| **Drop-Off Detection (%)** | 0.0% | 0.0% | **100.0%** |
| **Sensor Failure Detection (%)** | 0.0% | 0.0% | **100.0%** |
| **False Alerts / Sim Min** | 0.0 | 0.0 | 11.0 |
| **Avg Sensor Coverage (%)** | 20.0% | 90.0% | **98.0%** |

## 3. Honest Interpretation & Limitations
- **Why VISTA LIVE Recall (89.7%) far exceeds Baselines A (21.6%) and B (42.8%)**: Baseline A misses overhead, side, glass, and drop-off hazards. VISTA LIVE tracks objects across frames and fuses all 5 directional channels.
- **Why VISTA LIVE has 11 False Positives (31.4% FPR)**: Predictive alerts fire when an approaching pedestrian or hazard is predicted to intersect the corridor *before* entering the strict 4.0m ground-truth evaluation radius.
- **Why Tracking Continuity is 55.2%**: Objects outside the 78° camera FoV or behind soft curtains/occlusions are intermittently unobserved by vision.
- **Unvalidated Real-World Performance**: All numbers are synthetic simulation metrics; physical hardware and human-subject O&M trials have not yet been conducted.
