# Where the numbers come from

Checked December 2026. "Representative" means a rounded value typical of the class, not a published figure for one product.

## Published

| Figure | Source |
| --- | --- |
| WSE-3: 46,225 mm², 4 trillion transistors, 900,000 cores, 44 GB, TSMC 5 nm | [arXiv 2503.11698](https://arxiv.org/html/2503.11698v1), [Cerebras](https://cerebras.ai/chip/) |
| WSE-3 has 84 dies | Press coverage, original not pinned down. The 12 × 7 grid drawn here is our reading of it |
| N2 SRAM cell about 0.0175 µm², about 38 Mb/mm² | [Tom's Hardware on the IEDM paper](https://www.tomshardware.com/tech-industry/sram-scaling-isnt-dead-after-all-tsmcs-2nm-process-tech-claims-major-improvements). IEEE Spectrum agrees on density but prints a different cell size |
| N2 logic about 313 million transistors/mm² | [Tech Centurion](https://www.techcenturion.com/intel-18a-vs-tsmc-n2), a third-party estimate for high-density cells |
| Apple A20 Pro on N2, about 98 mm², September 2026 | Teardown figures quoted in press (98.2 and 98.8 mm²) |
| Exynos 2600 first 2 nm phone chip, December 2025 | [MacRumors](https://www.macrumors.com/2025/12/19/samsung-exynos-2600-chip-2nm-process-apple/) |
| Intel 4004: 2,300 transistors, 10 µm, 3 × 4 mm, 740 kHz | [Intel](https://www.intel.com/content/www/us/en/history/museum-story-of-intel-4004.html), [WikiChip](https://en.wikichip.org/wiki/4004) |
| "2 nm" matches no physical feature | [Wikipedia](https://www.wikipedia.org/wiki/2_nm) |

Standard reference values, not looked up again: H100 (814 mm², 80 billion transistors, 4N), reticle 26 × 33 mm, silicon lattice 0.5431 nm, bond 0.235 nm, 50 atoms/nm³, B-DNA 2 nm wide with a 3.4 nm turn, red blood cell 7.5 µm, hair about 80 µm, coronavirus about 100 nm, EUV 13.5 nm, bank card 85.6 × 54 mm.

## Representative

TSMC does not publish these for N2, so the interface says "about": gate pitch 48 nm, gate length 14 nm, sheet thickness 5 nm, three sheets, oxide 0.8 + 1.7 nm, tightest metal 24 nm, cell height 150 nm, supply 0.7 V, switching time of picoseconds. IBM reported 12 nm gates in its [2 nm test chip](https://researchweb.draco.res.ibm.com/blog/2-nm-chip).

The phone floorplan, core layout, 4004 layout and wiring are illustrations. Heights on the die, core and 1971 gate oxide are exaggerated.

## Worked out

| Claim | Arithmetic |
| --- | --- |
| WSE-3 side 21.5 cm | √46,225 mm² = 215 mm |
| 57 × an H100 | 46,225 / 814 |
| 10,700 cores per die, 0.23 mm pitch | 900,000 / 84; √(46,225 / 900,000) |
| 48 KB per core | 44 GB / 900,000 |
| 4004 area in N2: 3.8 billion | 12 mm² × 313 M |
| 78,000 transistors on a 1971 gate | 10 × 25 µm × 313 per µm² (25 µm width is representative) |
| 14,000 under a blood cell | π × 3.75² µm² × 313 |
| 1.5 million on a hair's end | π × 40² µm² × 313 |
| Light in one 4 GHz tick: 7.5 cm | c × 0.25 ns |
| 15 layers in 2 nm, 37 in 5 nm | layer spacing 0.5431 / 4 nm |
| 100,000 atoms under a gate, per sheet | 14 × 30 × 5 nm × 50 per nm³ |
| Bench to atom, a billion | 215 mm / 0.235 nm |
| Nucleus 75,000 × smaller than the view | 560 pm / about 7.5 fm |
| Transistor on/off current | Smooth textbook model in `src/engine/fet.ts` |
