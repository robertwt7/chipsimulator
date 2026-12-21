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
| Exynos 2600, about 141 mm² | [Notebookcheck](https://www.notebookcheck.net/Samsung-Exynos-2600-Processor-Benchmarks-and-Specs.1270874.0.html) |
| Snapdragon 8 Elite Gen 5, 126.2 mm², N3P; Gen 6 top version about 134 mm², TSMC 2 nm class | Press reports and leaks ([Gizmochina](https://www.gizmochina.com/2026/07/28/snapdragon-8-elite-gen-6-pro-details-leaked-larger-than-8-elite-gen-5-despite-2nm-process/)). Not confirmed by Qualcomm |
| Dimensity 9500, 140.8 mm² | [Notebookcheck](https://www.notebookcheck.net/MediaTek-Dimensity-9500-die-shot-showcases-noticeably-larger-chip-and-incremental-upgrades-to-CPU-and-NPU.1128763.0.html) |
| Panther Lake compute die 14.32 × 8.04 mm, Intel 18A, 16 cores | [TechPowerUp](https://www.techpowerup.com/347141/intel-core-ultra-series-3-panther-lake-h-die-annotated) |
| EPYC Venice: 12-core 76 mm² dies on N2, up to eight, two I/O dies | [TechPowerUp](https://www.techpowerup.com/review/amd-zen-6-technical-deep-dive/7.html). The area traces to a leak |
| Apple M5, 154 to 158 mm² | [AppleInsider](https://forums.appleinsider.com/discussion/245947/how-apple-039-s-m6-chip-gets-more-performance-at-a-smaller-scale) and die-shot measurements |
| Core Ultra 9 285K compute die about 117 mm², N3B, 8 + 16 cores | [Tom's Hardware](https://www.tomshardware.com/pc-components/cpus/asus-shares-official-die-shots-of-the-core-ultra-9-285k-in-depth-annotations-break-down-intels-disaggregated-approach) |
| Rubin: two reticle-sized dies, eight HBM4 stacks, TSMC 3 nm | Trade press; see [Wikipedia](https://en.wikipedia.org/wiki/Rubin_(microarchitecture)) |
| Ryzen 9000 die 70.6 mm², 8.6 billion transistors, N4P; I/O die 122 mm², 6 nm | [Wccftech](https://wccftech.com/review/amd-ryzen-9-9950x-ryzen-9-9900x-cpus-review/7/). TechPowerUp lists 69 mm² |
| RTX 5090: 750 mm², 92.2 billion, 4N | [TechPowerUp](https://techpowerup.com/review/msi-geforce-rtx-5090-suprim/2.html) |
| N3E: gate pitch 48, fin pitch 26, metal pitch 23 nm; 143 nm cell, about 216 million/mm² | [WikiChip Fuse](https://fuse.wikichip.org/?p=7375) |
| N5: gate pitch 51, fin pitch 28 nm, about 138 million/mm² | [SemiAnalysis](https://newsletter.semianalysis.com/p/tsmcs-3nm-conundrum-does-it-even), [Wikipedia](https://www.Wikipedia.org/wiki/5nm) |
| Exynos 2600 first 2 nm phone chip, December 2025 | [MacRumors](https://www.macrumors.com/2025/12/19/samsung-exynos-2600-chip-2nm-process-apple/) |
| Intel 4004: 2,300 transistors, 10 µm, 3 × 4 mm, 740 kHz | [Intel](https://www.intel.com/content/www/us/en/history/museum-story-of-intel-4004.html), [WikiChip](https://en.wikichip.org/wiki/4004) |
| "2 nm" matches no physical feature | [Wikipedia](https://www.wikipedia.org/wiki/2_nm) |

Standard reference values, not looked up again: H100 (814 mm², 80 billion transistors, 4N), RTX 3080 (628 mm², 28.3 billion, Samsung 8 nm), Apple M1 (119 mm², 16 billion, 5 nm), reticle 26 × 33 mm, silicon lattice 0.5431 nm, bond 0.235 nm, 50 atoms/nm³, B-DNA 2 nm wide with a 3.4 nm turn, red blood cell 7.5 µm, hair about 80 µm, coronavirus about 100 nm, EUV 13.5 nm, bank card 85.6 × 54 mm.

## Representative

TSMC does not publish these for N2, so the interface says "about": gate pitch 48 nm, gate length 14 nm, sheet thickness 5 nm, three sheets, oxide 0.8 + 1.7 nm, tightest metal 24 nm, cell height 150 nm, supply 0.7 V, switching time of picoseconds. IBM reported 12 nm gates in its [2 nm test chip](https://researchweb.draco.res.ibm.com/blog/2-nm-chip).

For FinFET processes: gate lengths 16 to 20 nm, fins 6 to 7 nm wide and 50 nm tall, two per transistor. N5 metal pitch 28 nm and row height 0.21 µm. Everything for Samsung 8 nm (gate pitch 64, fin pitch 42, metal 44 nm, 61 million/mm²) is from memory, not checked. 4 nm chips use the 5 nm figures, which TSMC's 4 nm is derived from. Panther Lake reuses the TSMC 2 nm model, although Intel's 18A differs and is less dense (about 238 million/mm² by the same third-party estimate).

Package sizes on the bench and the proportions of dies known only by area are approximate. Graphics unit counts match the full dies of the H100, RTX 5090 and RTX 3080 (144, 192, 84); Rubin's is a guess.

The floorplans, core layouts, 4004 layout and wiring are illustrations. Heights on the die, core and 1971 gate oxide are exaggerated.

## Worked out

| Claim | Arithmetic |
| --- | --- |
| WSE-3 side 21.5 cm | √46,225 mm² = 215 mm |
| 57 × an H100 | 46,225 / 814 |
| 10,700 cores per die, 0.23 mm pitch | 900,000 / 84; √(46,225 / 900,000) |
| 48 KB per core | 44 GB / 900,000 |
| 4004 area in N2: 3.8 billion | 12 mm² × 313 M |
| 78,000 transistors on a 1971 gate | 10 × 25 µm × 313 per µm² (25 µm width is representative) |
| Transistors under a blood cell | π × 3.75² µm² × the process density |
| Transistors on a hair's end | π × 40² µm² × the process density |
| Light in one 4 GHz tick: 7.5 cm | c × 0.25 ns |
| Atomic layers in a length | length / (0.5431 / 4 nm) |
| Atoms under a gate | gate length × sheet width (30 nm) or fin height (50 nm) × thickness × 50 per nm³ |
| Bench to atom, a billion | 215 mm / 0.235 nm |
| Nucleus 75,000 × smaller than the view | 560 pm / about 7.5 fm |
| Transistor on/off current | Smooth textbook model in `src/engine/fet.ts` |
