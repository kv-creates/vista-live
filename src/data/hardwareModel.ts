export interface BomItem {
  component: string;
  suggestedModel: string;
  quantity: number;
  unitCostInr: number;
  totalCostInr: number;
  purpose: string;
  pricingAssumption: string;
  status: 'Essential' | 'Optional / Future';
}

export const VISTA_HARDWARE_BOM: BomItem[] = [
  {
    component: 'Edge AI Compute (Option A: Standalone)',
    suggestedModel: 'Raspberry Pi 5 (4GB) + Coral USB / Hailo-8L',
    quantity: 1,
    unitCostInr: 7200,
    totalCostInr: 7200,
    purpose: 'On-device vision perception, object tracking, risk fusion',
    pricingAssumption: 'Indicative Indian electronics distributor estimate (RPi 5 + basic NPU)',
    status: 'Essential',
  },
  {
    component: 'Real-Time Sensor MCU',
    suggestedModel: 'ESP32-S3-WROOM-1 Dual-Core',
    quantity: 1,
    unitCostInr: 550,
    totalCostInr: 550,
    purpose: 'Deterministic ultrasonic/ToF polling, IMU read, haptic PWM, BLE/NFC',
    pricingAssumption: 'Indicative single-unit retail estimate in INR',
    status: 'Essential',
  },
  {
    component: 'Wide-Angle Camera Module',
    suggestedModel: 'IMX219 / OV5647 120° Wide-Angle CSI',
    quantity: 1,
    unitCostInr: 950,
    totalCostInr: 950,
    purpose: 'Forward visual scene capture (78°+ effective FoV)',
    pricingAssumption: 'Indicative module estimate',
    status: 'Essential',
  },
  {
    component: 'Ultrasonic Rangefinders (4-Ch)',
    suggestedModel: 'JSN-SR04T / HC-SR04P (Waterproof/Industrial)',
    quantity: 4,
    unitCostInr: 220,
    totalCostInr: 880,
    purpose: 'Front (0°), Left (-35°), Right (+35°), Upper (overhead) distance sensing',
    pricingAssumption: '4 channels sequentially triggered to prevent cross-talk',
    status: 'Essential',
  },
  {
    component: 'Downward Time-of-Flight Sensor',
    suggestedModel: 'VL53L1X / VL53L5CX ToF Ranging',
    quantity: 1,
    unitCostInr: 450,
    totalCostInr: 450,
    purpose: 'Floor-level discontinuity & drop-off detection (up to 4m)',
    pricingAssumption: 'Indicative breakout board estimate',
    status: 'Essential',
  },
  {
    component: '6-Axis IMU',
    suggestedModel: 'MPU-6050 / ICM-20948',
    quantity: 1,
    unitCostInr: 250,
    totalCostInr: 250,
    purpose: 'Pitch/roll compensation for downward ToF & gait orientation',
    pricingAssumption: 'Indicative breakout module estimate',
    status: 'Essential',
  },
  {
    component: 'Dual Haptic Vibration Motors',
    suggestedModel: 'Coin ERM / LRA Motors + MOSFET Driver',
    quantity: 2,
    unitCostInr: 140,
    totalCostInr: 280,
    purpose: 'Left/right tactile directional & priority pattern feedback',
    pricingAssumption: '2x motors + passive driver components',
    status: 'Essential',
  },
  {
    component: 'Audio Output & Tactile Buttons',
    suggestedModel: 'Bone-conduction / Earphone Jack + 3x Tactile Switches',
    quantity: 1,
    unitCostInr: 350,
    totalCostInr: 350,
    purpose: 'Concise spoken alerts without blocking ambient hearing',
    pricingAssumption: 'Indicative transducer + switch estimate',
    status: 'Essential',
  },
  {
    component: 'NFC Reader & Passive Tags',
    suggestedModel: 'PN532 NFC Module + 5x NTAG215 Stickers',
    quantity: 1,
    unitCostInr: 420,
    totalCostInr: 420,
    purpose: 'Exact indoor landmark confirmation (labs, entrances, junctions)',
    pricingAssumption: 'Reader module + sample tag pack',
    status: 'Essential',
  },
  {
    component: 'Power Subsystem',
    suggestedModel: '10,000 mAh Li-Ion Protected Pack + 5V/3A BMS/Buck',
    quantity: 1,
    unitCostInr: 1100,
    totalCostInr: 1100,
    purpose: 'Regulated 5V supply with over-current/under-voltage protection',
    pricingAssumption: 'Indicative cell pack + BMS estimate',
    status: 'Essential',
  },
  {
    component: '3D-Printed Enclosure & Harness',
    suggestedModel: 'PETG Chest/Waist/Cane-Mount Clip',
    quantity: 1,
    unitCostInr: 450,
    totalCostInr: 450,
    purpose: 'Ergonomic wearable mounting',
    pricingAssumption: 'Local filament & fastener estimate',
    status: 'Essential',
  },
  {
    component: 'Smartphone Offload Variant (Cost-Reduced)',
    suggestedModel: 'Replaces RPi 5 with User Android Smartphone over USB/BLE',
    quantity: 1,
    unitCostInr: 0,
    totalCostInr: 0,
    purpose: 'Reduces standalone hardware BOM to ~INR 5,680 using existing phone NPU',
    pricingAssumption: 'Future affordability pathway (eliminates INR 7,200 SBC)',
    status: 'Optional / Future',
  },
];

export const BATTERY_MODEL = {
  nominalCapacityMah: 10000,
  nominalVoltageV: 3.7,
  rawEnergyWh: 37.0,
  conversionEfficiency: 0.85, // 5V boost regulator + BMS loss
  usableDepthOfDischarge: 0.9, // protect Li-ion longevity
  usableEnergyWh: Number((37.0 * 0.85 * 0.9).toFixed(2)), // 28.31 Wh
  powerBreakdownW: [
    { subsystem: 'Raspberry Pi 5 + Edge Vision (avg)', watts: 4.8 },
    { subsystem: 'ESP32-S3 + BLE/NFC', watts: 0.45 },
    { subsystem: '4x Ultrasonic + 1x ToF + IMU', watts: 0.35 },
    { subsystem: 'Camera Module', watts: 0.6 },
    { subsystem: 'Dual Haptic Motors + Audio (duty-cycled)', watts: 0.3 },
  ],
  totalAvgPowerW: 6.5,
  estimatedRuntimeHours: Number(((37.0 * 0.85 * 0.9) / 6.5).toFixed(2)), // ~4.35 hrs
  smartphoneOffloadPowerW: 1.4, // ESP32-S3 + sensors only
  smartphoneOffloadRuntimeHours: Number(((37.0 * 0.85 * 0.9) / 1.4).toFixed(2)), // ~20.2 hrs (sensor pod only)
};
