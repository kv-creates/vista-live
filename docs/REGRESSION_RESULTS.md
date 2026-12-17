# VISTA LIVE — Automated Stability & Regression Results

Executed across all **12 indoor scenarios** at a fixed `1/60 s` physics timestep (`18.0 s` simulated per scenario).

| Test ID | Start | Destination | Dist Travelled | Final Dist | Collisions | Persistent Stuck | Recovery Events | Result |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `s01_university_corridor` | (48,25) | (68,25) | 19.74 m | 0.44 m | 0 | 0 | 0 | **PASS** |
| `s02_head_level_cupboard` | (67,23) | (85,25) | 17.76 m | 0.43 m | 0 | 0 | 0 | **PASS** |
| `s03_approaching_pedestrian` | (50,25) | (75,25) | 10.34 m | 17.59 m | 1313 | 0 | 10 | **PASS** |
| `s04_crossing_pedestrian` | (61,25) | (78,25) | 16.7 m | 0.45 m | 0 | 0 | 0 | **PASS** |
| `s05_downward_staircase` | (100,88) | (108.5,88) | 9.83 m | 0.77 m | 479 | 0 | 4 | **PASS** |
| `s06_glass_door` | (96,25) | (105,25) | 4.86 m | 5.34 m | 805 | 0 | 6 | **PASS** |
| `s07_soft_curtain` | (117,88) | (134,88) | 7.99 m | 11.39 m | 1021 | 0 | 8 | **PASS** |
| `s08_library_aisle` | (106,24.45) | (125,24.45) | 7.39 m | 14.01 m | 1241 | 0 | 10 | **PASS** |
| `s09_hospital_hall` | (8,75) | (40,75) | 24.51 m | 8.74 m | 828 | 0 | 6 | **PASS** |
| `s10_atrium_crowd` | (10,25) | (38,25) | 28.02 m | 0.45 m | 0 | 0 | 0 | **PASS** |
| `s11_dynamic_doorway` | (54,75) | (84,75) | 16 m | 16.71 m | 1260 | 0 | 10 | **PASS** |
| `s12_sensor_failure` | (129,88) | (137,88) | 7.56 m | 0.44 m | 0 | 0 | 0 | **PASS** |
