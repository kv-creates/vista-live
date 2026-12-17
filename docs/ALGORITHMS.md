# Algorithms & Mathematical Models

## 1. Constant-Velocity Object Tracking (`src/simulator/tracking/tracker.ts`)
Each tracked object maintains state $\mathbf{x} = [x, y, v_x, v_y]^T$ updated via an alpha-beta (steady-state Kalman) filter:
- **Predict**: $\hat{x}_k = x_{k-1} + v_{x,k-1}\Delta t$, $\hat{y}_k = y_{k-1} + v_{y,k-1}\Delta t$; confidence decays by $0.94$ per missed frame.
- **Update**: When camera and ultrasonic observe the same object ID, physical ultrasonic distance refines the monocular visual position weighted by modality confidence.
- **Lifecycle**: `confirmed` -> `occluded` (if `missedFrames >= 2`) -> `stale` (after `1.5s`) -> `lost` (expired after `3.3s`).

## 2. 2D Closest Point of Approach (CPA) & TTC (`src/simulator/prediction/collision.ts`)
Given relative position $\mathbf{r} = \mathbf{p}_{obs} - \mathbf{p}_{user}$ and relative velocity $\mathbf{v}_{rel} = \mathbf{v}_{obs} - \mathbf{v}_{user}$:
- Closing speed: $v_{close} = -\frac{\mathbf{r} \cdot \mathbf{v}_{rel}}{\|\mathbf{r}\|}$
- Time to CPA: $t_{cpa} = \max\left(0, -\frac{\mathbf{r} \cdot \mathbf{v}_{rel}}{\|\mathbf{v}_{rel}\|^2}\right)$
- Predicted closest distance: $d_{cpa} = \|\mathbf{r} + \mathbf{v}_{rel} t_{cpa}\|$
- Path overlap occurs when $d_{cpa} \le w_{corridor} + r_{obj}$ within the user's projected time horizon.
- TTC is computed only when $v_{close} > 0.05\text{ m/s}$ and path overlap is true; diverging or stationary non-overlapping objects yield `ttcSec = null`.

## 3. Local Semantic Occupancy & Sensor Fusion (`src/simulator/mapping/occupancy.ts`)
- Cells (`0.5m × 0.5m`) store `OCCUPIED`, `MEASURED_CLEAR`, `UNKNOWN`, `POSSIBLE_HAZARD`, `DROP_OFF`, or `STALE_OBSERVATION`.
- Unobserved cells remain `UNKNOWN`. Missing echoes from `DEGRADED` or `DISCONNECTED` sensors never produce `CLEAR`.
- **Walkable-Space Assessment**: Evaluates Left, Center, Right corridors. Recommends only `CLEAR` corridors with $\ge 1.5\text{ m}$ measured clearance using conservative wording (*"Right-side passage has greater measured clearance."*).

## 4. IMU-Compensated Floor Drop-Off Logic
Raw ToF slant distance $d_{raw}$ is compensated by IMU pitch $\theta$:
$$d_{floor} = d_{raw} \cos(\theta)$$
A drop-off is classified only after `dropoffConfirmFrames = 3` consecutive frames where $d_{floor} > d_{nominal} + 0.35\text{ m}$, preventing single-frame gait noise from triggering false stop alerts.

## 5. 7-Tier Safety Priority Engine (`src/simulator/risk/riskEngine.ts`)
1. Confirmed/suspected drop-off (Priority 1)
2. Imminent frontal collision (Priority 2)
3. Imminent moving-object collision (Priority 3)
4. Head-level, chest-level hazards & sensor faults (Priority 4)
5. Side obstacles & camera occlusion notices (Priority 5)
6. Indoor navigation route cues (Priority 6)
7. General scene status (Priority 7)
