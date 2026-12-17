import React, { useEffect, useRef } from 'react';
import { SimulationSnapshot } from '../types/simulation';
import { degToRad, radToDeg } from '../simulator/utils/rng';

interface Props {
  snapshot: SimulationSnapshot;
  showOccupancy: boolean;
  showSensorCones: boolean;
  showPredictions: boolean;
  onHeadingClick?: (headingDeg: number) => void;
}

export const SimulationCanvas: React.FC<Props> = ({
  snapshot,
  showOccupancy,
  showSensorCones,
  showPredictions,
  onHeadingClick,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldW = 16;
  const worldH = 10;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    const scaleX = W / worldW;
    const scaleY = H / worldH;
    const toPxX = (x: number) => x * scaleX;
    const toPxY = (y: number) => y * scaleY;

    // Clear background
    ctx.fillStyle = '#070d1a';
    ctx.fillRect(0, 0, W, H);

    // 1. Metric grid (1m major, 0.5m minor)
    ctx.lineWidth = 1;
    for (let x = 0; x <= worldW; x += 0.5) {
      ctx.strokeStyle = x % 1 === 0 ? 'rgba(30, 58, 95, 0.42)' : 'rgba(30, 58, 95, 0.16)';
      ctx.beginPath();
      ctx.moveTo(toPxX(x), 0);
      ctx.lineTo(toPxX(x), H);
      ctx.stroke();
    }
    for (let y = 0; y <= worldH; y += 0.5) {
      ctx.strokeStyle = y % 1 === 0 ? 'rgba(30, 58, 95, 0.42)' : 'rgba(30, 58, 95, 0.16)';
      ctx.beginPath();
      ctx.moveTo(0, toPxY(y));
      ctx.lineTo(W, toPxY(y));
      ctx.stroke();
    }

    // Axis labels
    ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.font = '10px "JetBrains Mono", monospace';
    for (let x = 2; x < worldW; x += 2) {
      ctx.fillText(`${x}m`, toPxX(x) + 3, 12);
    }
    for (let y = 2; y < worldH; y += 2) {
      ctx.fillText(`${y}m`, 4, toPxY(y) - 3);
    }

    // 2. Local Semantic Occupancy Grid
    if (showOccupancy) {
      const cellPxW = 0.5 * scaleX;
      const cellPxH = 0.5 * scaleY;
      for (const cell of snapshot.occupancyGrid) {
        let color = 'rgba(100, 116, 139, 0.12)';
        if (cell.state === 'MEASURED_CLEAR') color = 'rgba(16, 185, 129, 0.13)';
        else if (cell.state === 'OCCUPIED') color = 'rgba(239, 68, 68, 0.30)';
        else if (cell.state === 'DROP_OFF') color = 'rgba(220, 38, 38, 0.45)';
        else if (cell.state === 'POSSIBLE_HAZARD') color = 'rgba(245, 158, 11, 0.28)';
        else if (cell.state === 'STALE_OBSERVATION') color = 'rgba(148, 163, 184, 0.14)';

        ctx.fillStyle = color;
        ctx.fillRect(
          toPxX(cell.worldX - 0.25),
          toPxY(cell.worldY - 0.25),
          cellPxW,
          cellPxH
        );
      }
    }

    // 3. BLE Beacons (subtle landmark rings)
    for (const b of snapshot.navigation.availableBeacons) {
      const bx = toPxX(b.x);
      const by = toPxY(b.y);
      ctx.save();
      ctx.strokeStyle = b.enabled ? 'rgba(56, 189, 248, 0.25)' : 'rgba(239, 68, 68, 0.25)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(bx, by, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = b.enabled ? 'rgba(56, 189, 248, 0.75)' : 'rgba(239, 68, 68, 0.75)';
      ctx.font = '9px "JetBrains Mono", monospace';
      ctx.fillText(b.id.toUpperCase(), bx + 12, by + 3);
      ctx.restore();
    }

    const ux = toPxX(snapshot.user.x);
    const uy = toPxY(snapshot.user.y);
    const headingRad = degToRad(snapshot.user.headingDeg);

    // 4. Sensor Cones (Camera + 4 Ultrasonic + Downward ToF)
    if (showSensorCones) {
      // Camera FOV wedge
      if (!snapshot.faults.cameraOccluded) {
        ctx.save();
        ctx.fillStyle = snapshot.faults.poorLighting
          ? 'rgba(245, 158, 11, 0.06)'
          : 'rgba(6, 182, 212, 0.07)';
        ctx.strokeStyle = 'rgba(6, 182, 212, 0.28)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(ux, uy);
        ctx.arc(
          ux,
          uy,
          6.5 * scaleX,
          headingRad - degToRad(39),
          headingRad + degToRad(39)
        );
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Ultrasonic cones
      const usList: Array<{
        id: 'front_ultrasonic' | 'left_ultrasonic' | 'right_ultrasonic' | 'upper_ultrasonic';
        color: string;
        dashed?: boolean;
      }> = [
        { id: 'front_ultrasonic', color: 'rgba(34, 211, 238, 0.22)' },
        { id: 'left_ultrasonic', color: 'rgba(45, 212, 191, 0.16)' },
        { id: 'right_ultrasonic', color: 'rgba(45, 212, 191, 0.16)' },
        { id: 'upper_ultrasonic', color: 'rgba(251, 146, 60, 0.18)', dashed: true },
      ];

      for (const item of usList) {
        const r = snapshot.sensorReadings[item.id];
        const dirRad = headingRad + degToRad(r.directionDeg);
        const halfFovRad = degToRad(r.fovDeg / 2);
        const drawDist =
          r.sensorHealth === 'DISCONNECTED'
            ? r.maxRange
            : r.measuredDistance !== null
            ? r.measuredDistance
            : r.maxRange;

        ctx.save();
        if (r.sensorHealth === 'DISCONNECTED') {
          ctx.fillStyle = 'rgba(239, 68, 68, 0.08)';
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
          ctx.setLineDash([5, 5]);
        } else {
          ctx.fillStyle = item.color;
          ctx.strokeStyle = item.color.replace(/0\.\d+\)/, '0.65)');
          if (item.dashed) ctx.setLineDash([4, 3]);
        }
        ctx.beginPath();
        ctx.moveTo(ux, uy);
        ctx.arc(ux, uy, drawDist * scaleX, dirRad - halfFovRad, dirRad + halfFovRad);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Downward ToF probe marker
      const tof = snapshot.sensorReadings.downward_tof;
      const probeX = toPxX(snapshot.user.x + Math.cos(headingRad) * 0.95);
      const probeY = toPxY(snapshot.user.y + Math.sin(headingRad) * 0.95);
      ctx.save();
      ctx.strokeStyle =
        tof.sensorHealth === 'DISCONNECTED'
          ? '#ef4444'
          : snapshot.zoneStates.floor === 'BLOCKED'
          ? '#ef4444'
          : '#10b981';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(probeX, probeY, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = '8px "JetBrains Mono", monospace';
      ctx.fillText('ToF', probeX - 8, probeY - 12);
      ctx.restore();
    }

    // 5. Projected Walking Corridor
    const horizonDist = snapshot.user.speedMps * snapshot.user.projectedHorizonSec;
    if (horizonDist > 0.2) {
      ctx.save();
      ctx.translate(ux, uy);
      ctx.rotate(headingRad);
      const halfW = snapshot.user.corridorHalfWidthM * scaleY;
      const len = horizonDist * scaleX;
      ctx.fillStyle =
        snapshot.zoneStates.center === 'BLOCKED'
          ? 'rgba(239, 68, 68, 0.09)'
          : snapshot.zoneStates.center === 'UNKNOWN'
          ? 'rgba(245, 158, 11, 0.09)'
          : 'rgba(16, 185, 129, 0.08)';
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.setLineDash([6, 4]);
      ctx.fillRect(0, -halfW, len, halfW * 2);
      ctx.strokeRect(0, -halfW, len, halfW * 2);
      ctx.restore();
    }

    // 6. User Trail
    if (snapshot.user.trail.length > 1) {
      ctx.save();
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      snapshot.user.trail.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(toPxX(pt.x), toPxY(pt.y));
        else ctx.lineTo(toPxX(pt.x), toPxY(pt.y));
      });
      ctx.stroke();
      ctx.restore();
    }

    // 7. Obstacles
    for (const obs of snapshot.obstacles) {
      const ox = toPxX(obs.x);
      const oy = toPxY(obs.y);
      const ow = obs.width * scaleX;
      const oh = obs.height * scaleY;

      ctx.save();
      ctx.translate(ox, oy);
      if (obs.angleRad) ctx.rotate(obs.angleRad);

      if (obs.category === 'ground_hazard') {
        ctx.fillStyle = 'rgba(220, 38, 38, 0.25)';
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 3]);
      } else if (obs.category === 'overhead') {
        ctx.fillStyle = 'rgba(249, 115, 22, 0.22)';
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
      } else if (obs.material === 'glass') {
        ctx.fillStyle = 'rgba(103, 232, 249, 0.18)';
        ctx.strokeStyle = '#67e8f9';
        ctx.lineWidth = 2;
        ctx.setLineDash([3, 3]);
      } else if (obs.material === 'fabric') {
        ctx.fillStyle = 'rgba(168, 85, 247, 0.24)';
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 2;
        ctx.setLineDash([2, 3]);
      } else if (obs.category === 'dynamic') {
        ctx.fillStyle = 'rgba(245, 158, 11, 0.28)';
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
      } else if (obs.objectClass === 'wall') {
        ctx.fillStyle = 'rgba(51, 65, 85, 0.85)';
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1;
      } else {
        ctx.fillStyle = 'rgba(59, 130, 246, 0.28)';
        ctx.strokeStyle = '#60a5fa';
        ctx.lineWidth = 1.5;
      }

      ctx.fillRect(-ow / 2, -oh / 2, ow, oh);
      ctx.strokeRect(-ow / 2, -oh / 2, ow, oh);

      // Velocity vector for moving obstacles
      if (obs.vx !== 0 || obs.vy !== 0) {
        ctx.setLineDash([]);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(obs.vx * scaleX * 0.9, obs.vy * scaleY * 0.9);
        ctx.stroke();
      }
      ctx.restore();

      if (obs.objectClass !== 'wall') {
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '10px Inter, sans-serif';
        ctx.fillText(obs.label, ox - ow / 2, oy - oh / 2 - 5);
      }
    }

    // 8. Tracked Object Overlays & Collision Prediction Lines
    if (showPredictions) {
      for (const trk of snapshot.trackedObjects) {
        if (trk.visibilityStatus === 'lost') continue;
        const tx = toPxX(trk.x);
        const ty = toPxY(trk.y);

        ctx.save();
        ctx.strokeStyle =
          trk.visibilityStatus === 'confirmed'
            ? '#22d3ee'
            : trk.visibilityStatus === 'occluded'
            ? '#f59e0b'
            : '#94a3b8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(tx, ty, 15, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#22d3ee';
        ctx.font = '9px "JetBrains Mono", monospace';
        ctx.fillText(`${trk.id} (${Math.round(trk.confidence * 100)}%)`, tx + 16, ty + 12);
        ctx.restore();
      }

      for (const pred of snapshot.predictions) {
        if (!pred.pathOverlap || pred.riskScore < 35) continue;
        const trk = snapshot.trackedObjects.find((t) => t.id === pred.objectId);
        if (!trk) continue;
        ctx.save();
        ctx.strokeStyle = pred.riskScore > 65 ? 'rgba(239, 68, 68, 0.75)' : 'rgba(245, 158, 11, 0.65)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(ux, uy);
        ctx.lineTo(toPxX(trk.x), toPxY(trk.y));
        ctx.stroke();
        ctx.restore();
      }
    }

    // 9. User Entity
    ctx.save();
    ctx.translate(ux, uy);
    ctx.rotate(headingRad);

    // User body circle
    ctx.fillStyle = '#06b6d4';
    ctx.strokeStyle = '#cffafe';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Direction arrow
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(20, 0);
    ctx.stroke();

    // White cane symbolic arc
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(8, 2);
    ctx.lineTo(26, Math.sin(snapshot.imu.caneMotionPhase) * 10);
    ctx.stroke();
    ctx.restore();
  }, [snapshot, showOccupancy, showSensorCones, showPredictions]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!onHeadingClick || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const clickX = ((e.clientX - rect.left) / rect.width) * worldW;
    const clickY = ((e.clientY - rect.top) / rect.height) * worldH;
    const dx = clickX - snapshot.user.x;
    const dy = clickY - snapshot.user.y;
    const deg = Math.round(radToDeg(Math.atan2(dy, dx)));
    onHeadingClick(deg);
  };

  return (
    <canvas
      ref={canvasRef}
      width={960}
      height={600}
      onClick={handleCanvasClick}
      title="Click anywhere on the floor plan to point the user's walking heading"
      className="w-full h-auto rounded-lg border border-slate-800 bg-[#070d1a] cursor-crosshair shadow-inner"
    />
  );
};
