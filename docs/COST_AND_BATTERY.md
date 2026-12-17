# Proposed Hardware Cost & Battery Runtime Model

> **Disclaimer**: All costs below are indicative estimates in INR for future prototyping, **not** verified supplier quotations.

## 1. Indicative BOM Summary
- **Standalone Essential Variant (Raspberry Pi 5 + ESP32-S3 + 5 Sensors + IMU + Haptics + BLE/NFC + 10,000mAh Pack)**: **~INR 12,980** (see `deliverables/VISTA_LIVE_BOM.csv`).
- **Cost-Reduced Smartphone-Offload Variant**: Offloads vision/fusion to the user's existing Android smartphone via USB/BLE, eliminating the INR 7,200 SBC and reducing hardware BOM to **~INR 5,780**.

## 2. Battery Runtime Model
Using a `10,000 mAh @ 3.7 V` Li-Ion pack (`37.0 Wh` nominal):
- DC-DC boost/BMS efficiency: `85%`
- Usable Depth of Discharge (DoD): `90%`
- **Usable Energy**: $37.0 \times 0.85 \times 0.90 = 28.31\text{ Wh}$
- **Standalone Average Load**: $4.8\text{ W (RPi 5)} + 0.45\text{ W (ESP32-S3)} + 0.35\text{ W (Sensors)} + 0.60\text{ W (Cam)} + 0.30\text{ W (Haptics)} = 6.50\text{ W}$
- **Estimated Standalone Runtime**: $28.31\text{ Wh} / 6.50\text{ W} \approx \mathbf{4.35\text{ hours}}$ (honestly does *not* claim full-day life).
- **Smartphone-Offload Sensor Pod Runtime**: $28.31\text{ Wh} / 1.40\text{ W} \approx \mathbf{20.2\text{ hours}}$.
