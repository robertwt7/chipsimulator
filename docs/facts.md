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
| Apple A20 Pro: memory beside the processor, 6 CPU and 7 graphics cores | [Apple](https://www.apple.com/uk/newsroom/2026/09/apple-debuts-iphone-18-pro-and-iphone-18-pro-max/), [iFixit](https://ifixit.com/News/119329/inside-the-tiny-unfixable-eye-iphone-18-pro-and-pro-max-teardown). A [press report](https://nglobenews.com/en/article/us-apple-a20-pro-teardown-2nm-2026-10-31) of a teardown counts six LPDDR5X dies, 12 GB. No size is given for the package or the memory: 22 × 14 mm and 8 × 11.5 mm are estimates |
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

## Processes

One entry in `src/stages/nodes.ts` per row. SRAM is one bit in µm², pitches in nm.

| Process | Figures | Source |
| --- | --- | --- |
| Intel 18A | gate pitch 50, M0 pitch 32, cell height 160 and 180, SRAM 0.021, four ribbons, power from the back | [Tom's Hardware](https://www.tomshardware.com/tech-industry/semiconductors/intel-details-18a-process-technology-boosts-performance-by-25-percent-or-lowers-power-consumption-by-36-percent), [Intel](https://www.intel.com/content/www/us/en/foundry/process/18a.html) |
| TSMC 7 and 10 nm | fin pitch 30 / 36, fin height 52 / 42, gate pitch 57 / 66, metal 40 / 42, SRAM 0.027 at 7 nm | [WikiChip Fuse](https://fuse.wikichip.org/?p=2408), [WikiChip N7](https://en.wikichip.org/wiki/N7) |
| 16 nm | gate pitch 90, metal 64 | [WikiChip](https://en.wikichip.org/wiki/16_nm), [SemiWiki](https://semiwiki.com/semiconductor-manufacturers/tsmc/1789-16nm-finfet-versus-20nm-planar/) |
| Intel 22 and 14 nm | fin pitch 60 / 42, gate pitch 90 / 70, metal 80 / 52, fin height 34 / 42, SRAM 0.0588 at 14 nm | [Intel, 2014](https://people.eecs.berkeley.edu/~pister/147fa21/Resources/Intel14nm2014idf.pdf), [WikiChip](https://en.wikichip.org/wiki/14_nm_lithography_process) |
| 28 and 20 nm | gate pitch 114 / 90, metal 90 / 64 | [SemiWiki](https://semiwiki.com/semiconductor-manufacturers/tsmc/1789-16nm-finfet-versus-20nm-planar/) |
| 32 nm | gate pitch 112.5, gate 30, metals 112.5 to 566.5, trench 200 deep, SRAM 0.171 | [Intel, IEDM 2008](https://www.eet.bme.hu/~mizsei/Nanoelektronika,%20nanotechnol%c3%b3gia/Nanoelektronika/Intel_32nm/IEDM_2008_32nm_paper.pdf) |
| 45 nm | gate 35, gate pitch 160, metal 160, hafnium oxide worth 1.0 nm of glass | [UCSB lecture](https://www.ece.ucsb.edu/bears/class/ece124d/HiKMG_pres.pdf), [WikiChip](https://en.wikichip.org/wiki/45_nm) |
| 65 nm | gate 35, oxide 1.2, gate pitch 220, SRAM 0.57 | [Intel, 2004](https://www.intel.com/pressroom/archive/releases/2004/20040830net.htm) |
| 90 nm | gate 45 to 50, oxide 1.2, strained silicon, seven copper layers, SRAM 1.0 | [IEEE](https://ieeexplore.ieee.org/abstract/document/1175779) |
| 130 nm | gate 60, oxide 1.5, gate pitch 319, six copper layers 293 to 1143, SRAM 2.0 | [Intel Technology Journal, 2002](https://www.intel.com/content/dam/www/public/us/en/documents/research/2002-vol06-iss-2-intel-technology-journal.pdf) |
| 250 and 350 nm | oxide 4.1 / 6.0, metals from 640 / 880, SRAM 10.3 / about 20 | [Intel Technology Journal, 1998](https://www.intel.com/content/dam/www/public/us/en/documents/research/1998-vol02-iss-3-intel-technology-journal.pdf) |
| 1.5, 2 and 3 µm | HMOS III, II and I: oxide 25 / 40 / 70 nm, metal pitch 6.4 / 8 / 11 µm, one metal layer | [Ken Shirriff](https://www.righto.com/2020/06/die-shrink-how-intel-scaled-down-8086.html) |

Transistor density for 90 nm and below comes from [Wikipedia's table](https://en.wikipedia.org/wiki/Transistor_count). Copper replaced aluminium from 1998 and high-k gates arrived in 2007 with 45 nm; the first FinFET product was Intel's 22 nm chip in 2012.

**Representative, not checked against a source:** everything for 180 and 500 nm, 800 nm, 1 µm, 6 µm and 10 µm; the row heights of all flat processes; the 4004's 100 nm oxide and 15 V supply; SRAM cells for Intel 22 nm (0.092), 10 nm (0.042) and Samsung 3 nm; the depth of the source and drain; the number of steps in each build animation. Heights in stages marked "stretched" are multiplied as stated there.

## Every layer

`src/stages/floors.ts`, one core sample per process.

| Claim | Source or arithmetic |
| --- | --- |
| Pitches of the modern stack: 30, 50, 45, 50, 45, 60, 60, 84, 84 nm, then 280 nm, 1.08 µm and 4 µm at the top | Intel 4, from [AnandTech](https://www.anandtech.com/show/17448). [WikiChip](https://fuse.wikichip.org/news/6720/a-look-at-intel-4-process-technology/3) counts 18 floors. The six floors between 84 and 280 nm are interpolated |
| 18A: 15 floors in front, 6 behind, a carrier wafer left in place | [SemiAnalysis](https://newsletter.semianalysis.com/p/intel-panther-lake-teardown), which also puts the first back floor at about the row height. Its other back pitches are representative |
| Solder bump about 75 µm | Representative, as in the package stage |
| Wafers start more than half a millimetre thick | 0.775 mm at 300 mm across, about 0.525 mm at 100 mm: [Wikipedia](https://en.wikipedia.org/wiki/Wafer_(electronics)) |

**Representative:** wires as thick as their spacing and plugs 0.9 of that (0.6 for spacings over 900 nm); the seal and pad; pitches at processes other than Intel 4, which stretch the lower five by tightest metal / 30 and the rest by half as much; fewer floors for processes with metal wider than 45 nm. Flat processes use the stacks in the table above.

## Memory cells

Stages in `src/stages/memory/`, for the memory chips in the catalogue. `f` is the chip's smallest feature.

| Claim | Source or arithmetic |
| --- | --- |
| Intel 1103: three transistors a bit, 2,400 µm² cell | [All About Circuits](https://www.allaboutcircuits.com/news/intel-1103-the-dram-chip-that-dethroned-magnetic-core-memory/), [Wikipedia](https://en.wikipedia.org/wiki/Intel_1103). Drawn as 7.5 × 5 `f` at 8 µm |
| Modern DRAM cell about 0.0026 µm² at 20 nm, 0.00197 at 15.7 nm | [TechInsights, 2017](https://www.techinsights.com/ko/node/16542), [TechInsights on D1z](https://www.techinsights.com/blog/samsung-d1z-lpddr5-dram-euv-lithography-euvl-memory-techstream-blog). Drawn as 6.5 `f`²; features named below 17 nm are drawn at 17 |
| DRAM capacitor 1.5 µm tall below 60 nm | [Patent 8093641](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/8093641) gives 1.5 to 2 µm. Times as tall as wide: 1,500 / (1.98 `f`) |
| HBM3 stack 0.72 mm tall, core dies about 30 µm at twelve high | [Tom's Hardware](https://www.tomshardware.com/news/sk-hynix-samples-24-gb-hbm3-modules), [Semiconductor Engineering](https://semiengineering.com/hbm-options-..) |
| H100: 8 dies a stack; Rubin: 12 | Estimates: 80 GB over 5 stacks is 16 GB, or 8 × 16 Gb; 288 GB over 8 is 36 GB, or 12 × 24 Gb |
| Thickness of one die in a stack | (height − 60 µm base − 12 µm a joint) / (dies + 1.5), with a thicker top die. Base and joint are representative |
| Every row refreshed within about 64 ms | [Memory refresh](https://en.wikipedia.org/wiki/Memory_refresh) |
| 3D flash: 48 nm a layer at 232 layers, 56 nm at 176 | [TechInsights](https://www.techinsights.com/blog/comparison-latest-3d-nand-products-ymtc-samsung-sk-hynix-and-micron). The 232-layer figure is YMTC's, used for Micron too. Height is layers × spacing |
| Holes about 100 nm wide | [Semiconductor Engineering](https://semiengineering.com/cryogenic-etch-a-key-enabler-of-3d-nand/) |
| Glass under a floating gate about 10 nm | 8 to 12 nm in [patent 4958321](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/4958321) and its neighbours |
| Three or four bits a cell | eight or sixteen levels: 2³ and 2⁴ |

**Representative, not checked against a source:** cell areas of flat DRAM (14 `f`²), DRAM from 60 nm to 1 µm (8 `f`²), EPROM, NOR and ROM (9.6 `f`²) and flat NAND (4 `f`²); capacitor heights of 0.6 and 1 µm on those DRAMs; the films inside a 3D flash hole and the 145 nm between holes; layer counts of 64 and 92 where the name does not say; how the array is divided into patches and blocks. SRAM chips use the memory bit described below.

## The catalogue

`src/catalogue/data.json` is built by `scripts/catalogue` from Wikipedia list articles, read in December 2026 and used under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The sources are [Transistor count](https://en.wikipedia.org/wiki/Transistor_count), [Microprocessor chronology](https://en.wikipedia.org/wiki/Microprocessor_chronology), [Exynos](https://en.wikipedia.org/wiki/Exynos), [Xeon](https://en.wikipedia.org/wiki/Xeon), [HiSilicon](https://en.wikipedia.org/wiki/HiSilicon), [Apple silicon](https://en.wikipedia.org/wiki/Apple_silicon) and the lists of [Qualcomm](https://en.wikipedia.org/wiki/List_of_Qualcomm_Snapdragon_systems_on_chips), [MediaTek](https://en.wikipedia.org/wiki/List_of_MediaTek_systems_on_chips), [Nvidia](https://en.wikipedia.org/wiki/List_of_Nvidia_graphics_processing_units) and [AMD](https://en.wikipedia.org/wiki/List_of_AMD_graphics_processing_units) chips. More come from [SPARC](https://en.wikipedia.org/wiki/SPARC), [Loongson](https://en.wikipedia.org/wiki/Loongson), [DEC Alpha](https://en.wikipedia.org/wiki/DEC_Alpha), [PA-RISC](https://en.wikipedia.org/wiki/PA-RISC), [IBM Power](https://en.wikipedia.org/wiki/IBM_Power_microprocessors), [Zhaoxin](https://en.wikipedia.org/wiki/Zhaoxin), [Rockchip](https://en.wikipedia.org/wiki/Rockchip), [Amlogic](https://en.wikipedia.org/wiki/Amlogic), [OMAP](https://en.wikipedia.org/wiki/OMAP), [Tegra](https://en.wikipedia.org/wiki/Tegra), [Atom](https://en.wikipedia.org/wiki/Atom_(system_on_a_chip)), [Google Tensor](https://en.wikipedia.org/wiki/Google_Tensor), [TPU](https://en.wikipedia.org/wiki/Tensor_Processing_Unit) and [Raspberry Pi](https://en.wikipedia.org/wiki/Raspberry_Pi). Each record names its article in `src`. Corrections are in `fixes.json`.

It is not every chip ever made. It holds the chips those articles list, and is thin on analogue parts, microcontrollers and memory.

About a third of the records have a published area. The rest are filled in, and `guess` says how:

| Letter | What was missing | What is used |
| --- | --- | --- |
| `n` | process | the median of chips from the same year, one year either side |
| `t` | area | transistor count divided by the median density of similar chips |
| `a` | area | the median of similar chips from nearby years: per core for processors after 2004, less 40% for cheaper phone chips, 15 mm² for small embedded ones |

Estimated areas are held to 50 mm² before 1985, 110 mm² before 1990, 200 mm² for memory and 780 mm² otherwise. The page prints "not published" beside every filled value. A die's shape, package and floorplan are typical of its kind and year. When a graphics chip's unit count is unknown, the number drawn comes from its area. Published areas over 858 mm² are drawn as several equal dies, because that is the most one exposure can print.

## Packages and materials

| Figure | Source |
| --- | --- |
| Ryzen 7000 lid 3.42 mm above the die's level | [Igor's Lab](https://www.igorslab.de/en/amd-ryzen-7000-heatspreader-and-cooling-analysis-temperatures-hotspots-and-problems/1/) |
| Solder bumps 70 to 80 µm, 130 to 150 µm apart | US patent 8957516 |
| HBM4 stack 775 µm tall, about 12.8 × 11 mm, over 20,000 vertical wires | [ServeTheHome](https://www.servethehome.com/sk-hynix-hbm-packaging-at-hot-chips-2026/) |
| Sacrificial layers about 30% germanium | [PMC9920338](https://pmc.ncbi.nlm.nih.gov/articles/PMC9920338) |
| Inner spacer about 5 nm | [MDPI](https://mdpi.com/2079-4991/14/11/928) |

Representative: dies about half a millimetre thick, bond wires 25 µm, pins 2.54 mm apart, build-up layers 0.03 to 0.04 mm, about one loose bond per 100,000 atoms where glass meets silicon, doping of one atom in 100 to 1,000 in the source and drain.

## Representative

TSMC does not publish these for N2, so the interface says "about": gate pitch 48 nm, gate length 14 nm, sheet thickness 5 nm, three sheets, oxide 0.8 + 1.7 nm, tightest metal 24 nm, cell height 150 nm, supply 0.7 V, switching time of picoseconds. IBM reported 12 nm gates in its [2 nm test chip](https://researchweb.draco.res.ibm.com/blog/2-nm-chip).

For FinFET processes: gate lengths 16 to 20 nm, fins 6 to 7 nm wide and 50 nm tall, two per transistor. N5 metal pitch 28 nm and row height 0.21 µm. Everything for Samsung 8 nm (gate pitch 64, fin pitch 42, metal 44 nm, 61 million/mm²) is from memory, not checked. 4 nm chips use the 5 nm figures, which TSMC's 4 nm is derived from. Intel 18A's density, about 238 million/mm², is a third-party estimate.

The memory bit follows the usual small six-transistor layout: gates in one direction, two inverters turned half round from each other, bit lines above the fins and the word line across them. A cell is two gate pitches long and as wide as its published area then makes it, except where that would be more than 2.6 times its length. Transistor widths, the contacts and the wire heights are illustrations. FinFET cells are the densest kind, with one fin per transistor. On chips from before both transistor types were used, the pull-ups are always-on loads.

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
| Program in the core slowed about six billion times | 1.5 s a step / 0.25 ns a tick at 4 GHz. The program, the two-at-a-time width and the delays are an idealised example (`program.ts`) |
| Light in one 4 GHz tick: 7.5 cm | c × 0.25 ns |
| Adder: 40 gates, about 304 transistors | 8 bits × (2 XOR + 2 AND + 1 OR); 10, 6 and 6 transistors each in the usual complementary style, so 38 a bit |
| Logic transistors in the area of one bit | SRAM cell area × the process density |
| Atomic layers in a length | length / (0.5431 / 4 nm) |
| Atoms under a gate | gate length × sheet width (30 nm) or fin height (50 nm) × thickness × 50 per nm³ |
| Atoms along a gate | length / 0.192 nm, the row spacing along the channel (0.5431 / 2√2) |
| Transistors on a 10 µm square | 313 per µm² × (a tenth of the gate)² |
| Bench to atom, a billion | 215 mm / 0.235 nm |
| Nucleus 75,000 × smaller than the view | 560 pm / about 7.5 fm |
| Transistor on/off current | Smooth textbook model in `src/engine/fet.ts` |

## Making the wires

| Shown | Source or arithmetic |
|---|---|
| Copper: glass, hole, groove, lining, copper from a bath, polish, seal | Order from [TU Wien](https://www.iue.tuwien.ac.at/phd/orio/node10.html) and a [low-k dual damascene patent](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/6518171). The hole is shown first; some factories cut the groove first |
| Lining a few nanometres thick | General knowledge, not found in a source we could read. Drawn at 7% of the wire spacing, which is too thick on older chips |
| Light: 436, 365, 248, 193 and 13.5 nm | The sequence is from [Wikipedia](https://en.wikipedia.org/wiki/Extreme_ultraviolet_lithography). Which process gets which light (`lightOf`) is our own typical assignment: 13.5 up to 5 nm, 193 up to 90 nm, 248 up to 250 nm, 365 up to 800 nm, 436 above |
| Tin droplets hit tens of thousands of times a second | Repetition rate about 50 kHz, [Wikipedia](https://en.wikipedia.org/wiki/Extreme_ultraviolet_lithography) |
| Wire width | Half the tightest spacing of the process |
| Stretched heights on old processes | Chosen so that a wire is at least 0.35 of the spacing tall, rounded to a whole number |
| Acid until 3 µm, gas after; tungsten plugs and polishing from 800 nm | Typical, not tied to a particular factory |

## From sand to chips

| Shown | Source or arithmetic |
|---|---|
| Silicon pure to about one atom in a billion | 99.9999999%, [Wikipedia](https://en.wikipedia.org/wiki/Wafer_(electronics)) |
| Melted at more than 1,400 °C, blocks up to 2 m long, seed drawn up while turning | [Wikipedia](https://en.wikipedia.org/wiki/Czochralski_method) gives 1,425 °C in the crucible. The block is drawn 21 cm long |
| Rises a few centimetres an hour | [MKS](https://www.mks.com/n/crystal-silicon-wafer-manufacturing) |
| Wafers 0.775 mm thick; 25 mm in 1960, 300 mm since about 2000; wire saw; smooth to 0.1 or 0.2 nm | [Wikipedia](https://en.wikipedia.org/wiki/Wafer_(electronics)), whose table says 1999 and whose text says 2000 |
| Printed patch 26 × 33 mm; up to 200 wafers an hour, or 18 s each | [Wikipedia](https://en.wikipedia.org/wiki/Extreme_ultraviolet_lithography); 3600 / 200 |
| Three months, dozens of rounds, hundreds of steps | 11 to 13 weeks and over 300 steps, [Wikipedia](https://en.wikipedia.org/wiki/Semiconductor_device_fabrication); up to 50 printing rounds, [Wikipedia](https://en.wikipedia.org/wiki/Photolithography) |
| Chips that fit | Counted by `wafer-plan.ts`: whole squares inside a 3 mm rim, 0.1 mm apart, on a grid centred on a patch. The rim and the lane are typical values. A 10 mm chip gives fewer than the 640 in Wikipedia's table, which counts by area with an allowance for the edge |
| Chips that work | 71 flaws at fixed random places: 707 cm² × 0.1 per cm². The rate is an assumption, about right for a mature modern factory. Every flaw is taken to be fatal |
| Pencil 19 cm × 7 mm | A standard new pencil |

## Chips added by hand

`scripts/catalogue/extra.json` holds 65 records read from Wikipedia articles that have no usable table. `src` names the article. Figures from elsewhere:

| Chip | Figure | Source |
|---|---|---|
| Tesla FSD | 260 mm², 6 billion transistors | [Cadence on Hot Chips 31](https://community.cadence.com/cadence_blogs_8/b/breakfast-bytes/posts/hc19-tesla), read as quoted in a search result because the page refuses automated readers |
| AWS Graviton3 | 5 nm; the die with the cores is about 282 mm². Its memory and PCIe dies are left out | [eeNews Europe](https://www.eenewseurope.com/en/amazons-5nm-graviton3-has-55bn-transistors), [SemiAnalysis](https://newsletter.semianalysis.com/p/amazon-graviton-3-uses-chiplets-and) |
| AWS Graviton4 | 4 nm, read as quoted in a search result; WikiChip has 5 nm with a question mark. Area is an estimate | [The Next Platform](https://www.nextplatform.com/compute/2026/06/11/aws-tunes-up-graviton5-for-agentic-ai-boosts-bang-for-the-buck-bigtime/5254538) |
| Inmos T800 | 11.4 × 9.1 mm, 300,000 transistors, 1.5 µm | [transputer.net](https://transputer.net/gallery/gallery.asp) |
| Inmos T414 | 150,000 transistors, 1.5 µm. Wikipedia's 900,000 would need a die several times larger than any made then. Area worked back from the T800, which is 20% larger | [University of Edinburgh](https://homepages.inf.ed.ac.uk/rni/comp-arch/MessPass/t414.html), [Inmos note 6](https://transputer.net/tn/06/tn06.html) |
| Microcontroller dies | 10 mm², or 20 before 1990 | Not published. Our own typical values, marked as estimates |

## Bipolar chips

The 555, 741 and 7400 have their own stages, in `src/stages/bipolar/`. The number of parts is real. Where they sit, and the order they are wired in, are ours: the drawing is not a working schematic, and the page says it is simplified.

| Figure | Value | Source |
|---|---|---|
| 555 parts | 25 transistors, 2 diodes, 15 resistors; pin names; 1972 | [Wikipedia](https://en.wikipedia.org/wiki/555_timer_IC) |
| 555 divider and comparators | three 5 kΩ resistors, switching at one and two thirds of the supply | [Ken Shirriff](http://www.righto.com/2016/02/555-timer-teardown-inside-worlds-most.html) |
| 555 on and off times | ln 2 × (R1 + R2) × C and ln 2 × R2 × C, with R1 = 1 kΩ. The sliders are limited so it never flashes more than three times a second | Wikipedia, as above |
| 741 transistors | 20. Some makers used 24, and Texas Instruments 22 | [Ken Shirriff](http://www.righto.com/2015/10/inside-ubiquitous-741-op-amp-circuits.html) |
| 741 capacitor | 25 pF, the largest thing on the chip. Drawn near the middle | as above |
| 741 gain | 200,000 (200 V/mV typical). The output stops at about 13 V, from ±15 V supplies | [TI datasheet](https://www.ti.com/lit/gpn/UA741) |
| 741 resistors | 11 | TI µA741Y component count, read as quoted in a search result |
| 7400 | October 1964, four gates | [Wikipedia](https://en.wikipedia.org/wiki/7400-series_integrated_circuits) |
| 7400 gate | 4 transistors, one with two emitters, 1 diode, 4 resistors | Standard textbook circuit. The diodes that later protected the inputs are left out |
| Die size | 2 mm², 1.45 × 1.38 mm | Ours. A later 741 by ST is [1.07 × 0.99 mm](https://zeptobars.com/en/read/ST-UA741-opamp-operational-amplifier) |
| Emitter 2 µm deep, base 3 µm | The usual ranges are 0.5 to 2.5 µm and 1 to 3 µm | [Georgia Tech ECE 6450](https://alan.ece.gatech.edu/ECE6450/Lectures/ECE6450L15%20Process%20integration.pdf) |
| Base left under the emitter | 3 − 2 = 1 µm | |
| Lightly doped layer 10 µm, buried layer 4 µm | Representative. The lecture's 36 V example grows 17 µm, 8 of which the buried layer spreads into | as above |
| Phosphorus, about 1 atom in 500 | The lecture's 2 to 10 Ω per square over 2 µm is about 0.001 Ω·cm, or roughly 10²⁰ atoms per cm³. Silicon has 5 × 10²² | worked out |
| Boron, about 1 atom in 100,000 | 100 to 300 Ω per square over 3 µm is about 0.06 Ω·cm, or roughly 5 × 10¹⁷ per cm³ | worked out |
| Boron atoms in the slice | 36 × 12 × 0.77 nm × 50 per nm³ ÷ 100,000 = 0.17, so usually none | worked out |
| Share that crosses the base | 1 ÷ cosh(thickness ÷ 10 µm): 99.5% at 1 µm, a gain of about 200. The 10 µm is a representative distance to wander before meeting a hole. Other losses are ignored, so very thin bases look better than they are | textbook formula; Wikipedia gives [98 to 99.8%](https://en.wikipedia.org/wiki/Bipolar_junction_transistor) |
| Electrons crossing at 1 mA | 0.001 ÷ 1.6 × 10⁻¹⁹ = 6 × 10¹⁵ a second | worked out |
| Invented 1948 | The junction kind. The point-contact transistor came in December 1947 | Wikipedia, as above |

## Inside the atom

| Figure | Value | Source |
|---|---|---|
| Inner electrons, usual distance | 52.9 pm ÷ 13.7 = 3.9 pm | Bohr radius over the effective charge used for the atom |
| Inner electrons, speed | 14 ÷ 137 = 10% of the speed of light | charge times the fine-structure constant |
| X-ray from silicon | 1.74 keV | [LBL X-ray Data Booklet, table 1-2](https://xdb.lbl.gov/Section1/Table_1-2.pdf) |
| Nucleus drawn among the inner electrons | 0.15 pm ÷ 0.0036 pm = about 40 times too large | worked out |
| Silicon-28 across | 2 × 1.2 fm × ∛28 = 7.3 fm | Usual rule; [Wikipedia](https://en.wikipedia.org/wiki/Atomic_nucleus) gives the constant as 1.25 fm, give or take 0.2 |
| Proton across | 2 × 0.84 = 1.7 fm | [Wikipedia](https://en.wikipedia.org/wiki/Proton) |
| Volume filled by the nucleus | (117.5 pm ÷ 3.64 fm)³ = 3.4 × 10¹³, taking the atom as half a bond in radius | worked out |
| Share of the mass | 1 − 14 × 0.000549 ÷ 27.98 = 99.97% | worked out |
| Most common isotopes and their shares | All values under "Element" | [NIST](https://physics.nist.gov/cgi-bin/Compositions/stand_alone.pl) |
| Silicon-29 upsets quantum chips | It has a nuclear spin | [NIST](https://www.nist.gov/programs-projects/enriched-silicon-and-devices-quantum-information) |
| Neutrons at sea level | about 14 per cm² an hour (New York) | [Wikipedia](https://en.wikipedia.org/wiki/Soft_error) |
| Hits in a fingernail of chip, about 2 a year | A 4.4 fm target is 0.61 barn. Times 5 × 10²² atoms per cm³ and a working layer 5 µm deep gives 1.5 × 10⁻⁵ per neutron, so 14 × 8,766 × 1.5 × 10⁻⁵ = 1.9 a year for 1 cm². The 5 µm is representative, and most hits flip nothing | worked out |
| 1 in 1,100 hits | (8.9 ÷ 300)² | worked out |

Simplified: the X-ray is drawn as a dot although its wave is 0.7 nm long, 30 times wider than the view. Neutrons are slowed down enormously. A struck nucleus breaks in many ways; a light piece and a heavy rest is one of them.

## The printing machine

| Figure | Value | Source |
|---|---|---|
| Machine | About 10 m long and 180 tonnes, 100,000 parts | [Laser Focus World](https://laserfocusworld.com/blogs/article/14039015/how-does-the-laser-technology-in-euv-lithography-work) and [Rossetti](https://rossettisimone.github.io/blog/2026/the-most-insane-machine), read as quoted in a search result |
| One company sells them | ASML | [Wikipedia](https://en.wikipedia.org/wiki/Extreme_ultraviolet_lithography) |
| Drops of tin | 25 µm, 70 m/s, 50,000 a second, hit twice | [ASML](https://www.asml.com/en/technology/lithography-principles/light-and-lasers) |
| Gap between drops | 70 m/s ÷ 50,000 = 1.4 mm | worked out |
| Time slowed 300,000 times | One drop every 6 s here, every 20 µs there | worked out |
| Cloud of tin, over 200,000 °C | 20 to 50 eV is 230,000 to 580,000 K; the Sun's surface is 5,772 K | Wikipedia, as above |
| Cloud about 0.1 mm across, 250 W sent on, 5 to 6% of the laser light turned into it, mirror replaced about once a year, tin that has lost 8 to 13 electrons, hydrogen that carries off tin | | Wikipedia, as above |
| Mirrors | Over 100 layers, smoother than an atom, "the size of Germany" comparison | [ASML](https://www.asml.com/en/technology/lithography-principles/lenses-and-mirrors) |
| About 70% kept by each mirror, 11 reflections | 0.7¹¹ = 2% | [US patent 7,920,323](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/7920323), read as quoted in a search result |
| Collector | 200 mm from the tin at its middle and 1.1 m to where the light meets again, which makes it 0.65 m wide | The 200 mm is from [US patent 8,558,202](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/8558202), whose mirror is smaller; the rest is representative |
| Wafer table | Known to 60 pm, moved at up to 7 g, "faster than a fighter jet"; mask at up to 15 g, the opposite way | [ASML](https://www.asml.com/en/technology/lithography-principles/mechanics-and-mechatronics) |
| Patch 26 × 33 mm, four times larger on the mask | 104 × 132 mm on a plate 152 mm wide | Patch: [ASML](https://www.asml.com/en/products/euv-lithography-systems/twinscan-nxe3400c). The mask is the standard 6-inch plate |
| Real speed | 0.18 s for each of about 110 patches is 20 s a wafer | Near the 200 wafers an hour used elsewhere on the site |
| Flattened drop | 0.4 mm wide, hit again after 0.2 mm | Representative |
| Wafers in a carrier | 25 | Standard 300 mm carrier |

Simplified: the path between the mirrors, which is laid out so that every mirror faces the right way but is not a real design. The outside of the machine is generic.

## The edge of a chip

| Figure | Value | Source |
|---|---|---|
| A person's static | 100 pF behind 1,500 Ω. 2,000 V gives 1.3 A | The human body model, as given in [NYCU's ESD tutorial](https://alab.iee.nycu.edu.tw/~mdker/Referred%20Journal%20Papers/2026.03_ESD%20protection%20design%20fundamentals%20and%20advanced%20strategies.pdf) and patents, read as quoted in a search result |
| Less than a millionth of a second | 100 pF × 1,500 Ω = 0.15 µs, so it has all but gone after 0.75 µs | worked out |
| Two diodes and an emergency switch between the rails | | the same results |
| Most chips survive 2,000 V | The level parts are usually tested to. Many newer ones aim lower | Representative |
| Voltage that breaks a gate | About 1 V per nm of glass (10 MV per cm). 3 V stands for gates with hafnium oxide | textbook value |
| Seal ring 10 µm wide, trench 2 µm beside it | | [US patent 8,125,052](https://patents.google.com/patent/US8125052), read as quoted in a search result |
| Lane between chips | 10 to 100 µm; about 25 µm is left on each chip here | [US patent 12,625,109](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/12625109), read as quoted in a search result |
| Bumps 75 µm, 130 µm apart; bond wire 25 µm | | as in the package stages |

Chips older than CMOS do not have this stage, because their protection was simpler. The layout of pads, diodes and drivers is typical rather than traced.

## The mask, down to its atoms

| Figure | Value | Source |
|---|---|---|
| Layers of the mirror | 40 pairs, 7.03 nm each, as silicon, mixed, molybdenum and mixed, under about 5.6 nm of ruthenium and what it mixes with. The dark film is 62 nm. Thickness and optical constants are in `mirror.ts` | [The refined EUV mask model](https://arxiv.org/pdf/1912.09075), table 1, fitted to measurements |
| About 62% sent back at 13.5 nm, less than 1% by one pair, about 1% by the dark film, 1% more for 60 pairs | Worked out in `mirror.ts` from that table by adding up the waves at every surface. [US patent 7,700,245](https://patents.google.com/patent/US7700245B2/en) measured 65.7% on a real one, at 6° | worked out |
| Check of the method | Pure materials from the [Berkeley tables](https://henke.lbl.gov/optical_constants/) give 73%, the usual ideal value | worked out |
| Light leans 5.4° | | the mask model paper |
| Pellicle | About 50 nm thick, 10% lost at each crossing: 1 − 0.9² = 19%, "about a fifth" | [Advanced Optical Technologies, 2017](https://www.frontiersin.org/articles/10.1515/aot-2017-0023/pdf), read as quoted in a search result |
| Pellicle 2.5 mm above the mask | 2 to 3 mm | [US patent 11,086,213](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/11086213) and others, read as quoted in a search result |
| Light 0.4 mm wide at the film | Numerical aperture 0.33 ÷ 4 = 0.0825; 2 × 2.5 mm × tan 4.7° = 0.41 mm | worked out |
| A 50 µm speck hides 1.5% | (0.05 ÷ 0.41)² | worked out |
| The same speck on the mask | 50 ÷ 4 = 12.5 µm on the wafer. Wires 32 nm apart: about 390 | worked out |
| Silicon is glassy, molybdenum is crystalline, the mixed layer is like MoSi₂ | | [Optica, 1992](https://opg.optica.org/abstract.cfm?URI=PXRAYMS-1992-MB3), read as quoted in a search result |
| Molybdenum about eight atoms deep | 1.81 nm ÷ 0.2225 nm between its closest-packed planes | worked out from a cell of 0.3147 nm |

Simplified: light bends round the edges of the dark lines, which is left out. The ruthenium is drawn as one clean crystal. Which way the molybdenum crystals lie is assumed.

## The clock

| Figure | Value | Source |
|---|---|---|
| Flip-flop of about 24 transistors | Two doors (2 each), two rings of an inverter and a clocked inverter (2 + 4 each), inverters on the way in and out (2 each) and two for the clock (4): 4 + 12 + 4 + 4 = 24 | The usual complementary design, counted |
| Size of a flip-flop | 21 transistor columns by one row of the process | worked out, representative |
| One tick | 1 ÷ 5 GHz = 0.2 ns, 1 ÷ 500 MHz = 2 ns, 1 ÷ 25 MHz = 40 ns. The speed shown is typical of the process, not of the chip | worked out |
| Ticks arrive within about 10 trillionths of a second | Itanium, under 10 ps; its later version aimed for 6 ps | [Itanium processor clock design](https://www.academia.edu/10510728/Itanium_processor_clock_design) and [Montecito, ISSCC 2005](https://ewh.ieee.org/r5/denver/sscs/References/2005_02_Mahoney.pdf), read as quoted in a search result |
| The clock takes a large share of the power | About 40% in the global network of one design | [Stanford lecture on clocking](https://web.stanford.edu/class/ee380/Abstracts/ClockingInMicroprocessorsLecture2005-final.pdf), read as quoted in a search result |
| 1,024 ends | 4⁵, as drawn. A real core has many thousands of flip-flops | drawn |

Chips with only one type of transistor are left without a flip-flop stage, because they held bits in other ways.

## Sound, video and support chips

Years are when the chip was introduced where its article says so (SN76489, TMS9918, AY-3-8910, YM3526, YM3812, 8259, Clipper, NS32000, WTL 3167 and 4167, VR4200, VR4300, Ascend). Otherwise they are the year of the first product it was in: TIA with the Atari 2600 (1977), POKEY, ANTIC and CTIA with the Atari 400 and 800 (1979), GTIA (1981), VIC with the VIC-20 (1980), SID with the Commodore 64 (1982), TED with the Plus/4 (1984), YM2612 with the Mega Drive (1988), S-SMP and 5A22 with the Super Famicom (1990). The 8253 is dated by its first data sheet (1975), and the 16550A by its corrected version (1987).

Almost none of their die sizes are published there. Those are marked as typical on the page. Pin counts are the standard packages.

## How a chip makes a note

| Figure | Value | Source |
|---|---|---|
| Three voices, four waves each, 0 to 4 kHz, attack, decay, sustain and release | | [SID 6581 data sheet, transcribed](https://www.waitingforfriday.com/?p=661) |
| Pitch = number × clock ÷ 16,777,216, clock nominally 1 MHz, number of 16 bits | 7,382 gives 440 Hz; the largest gives 3,906 Hz, "just under 4,000" | the data sheet; worked out |
| Counter of 24 bits | 2²⁴ = 16,777,216 | follows from the formula |
| Random wave from a shift register of 23 bits, stepped 16 times a turn | | Standard description of the chip, not looked up |
| The tune | "Ode to Joy", Beethoven, 1824. Out of copyright | |

Simplified: the loudness curve is a smooth one with times we chose, the filter is left out, and the arrangement on the silicon is ours.

## The wiring close up

It shows the lowest floors of the stack listed under the layers of a chip, up to a height of about 1.1 µm, with the same spacings and thicknesses. Older flat processes show all of theirs.

## Picking out one element

Counts and shares are not quoted from anywhere: the page counts the atoms it drew. They depend on where the slice is cut, and say nothing about a whole chip. What each element is for restates the sections on the transistor, the older processes and the mask.

## Three chips made from whole wafers

| Figure | Value | Source |
|---|---|---|
| WSE-1 | 2019, 1.2 trillion transistors, 400,000 cores, 18 GB, 46,225 mm² | [arXiv 2503.11698](https://arxiv.org/html/2503.11698v1) |
| WSE-2 | 7 nm, 2.6 trillion transistors, 850,000 cores, 40 GB, same area | the same paper |
| WSE-1 process | 16 nm here, as in [IEEE Spectrum](https://spectrum.ieee.org/cerebras-giant-ai-chip-now-has-a-trillions-more-transistors). The paper above says 14 nm | sources disagree |
| More than fifty times the largest graphics chip of 2019 | 1.2 trillion ÷ 21.1 billion (NVIDIA GV100) = 57 | worked out |
| Core pitch | √(46,225 mm² ÷ cores) = 0.34, 0.23 and 0.23 mm | worked out |
| Memory per core | 18 GB ÷ 400,000 = 45 KB; 40 GB ÷ 850,000 = 47 KB; 48 KB published for the third | worked out |
| Cores on one die | cores ÷ 84 = 4,762, 10,119 and 10,714 | assumes 84 dies on all three |

The insides of a core are drawn alike on all three.

## Eighty more sound chips

Names, years, number of voices and what they were used in come from Wikipedia's [List of sound chips](https://en.wikipedia.org/wiki/List_of_sound_chips). Where one table lists operators, we show voices, since several operators make one. No list gives their size, and only one gives a process, so the pages say those are typical values. Left out: chips that were never sold, and names for a standard or for part of another chip.

Groq LPU: 14 nm, 25 × 29 mm = 725 mm² ([Wikipedia](https://en.wikipedia.org/wiki/Groq)), 2020 for its first use by customers. Two transistor counts are in circulation, 26.8 and 28.6 billion, so none is shown.

## A graphics core at work

The cube is really worked out in the page the way a graphics chip does it: corners first, then blocks of pixels, then a colour for each pixel. The numbers of triangles, blocks and rounds are counted from that. The picture is 64 × 40 pixels, and a block is 8 × 4, one pixel for each of a group's 32 lanes.

Simplified: a real core shades blocks of many triangles at once, keeps thousands of pixels waiting on memory, and takes far less than a millionth of a second over what is shown here in half a second. The pipeline of an older chip is drawn finishing 45 pixels a second.

## Racing the beam

| Figure | Value | Source |
|---|---|---|
| One line on an American TV | 1 ÷ 15,734 a second = 63.6 millionths of a second, "about 64" | [NTSC](https://en.wikipedia.org/wiki/NTSC); worked out |
| Figures and background made for every line from registers | the TIA had two players, two missiles, a ball and a playfield | [Television Interface Adaptor](https://en.wikipedia.org/wiki/Television_Interface_Adaptor) |
| Figures of 8 × 8 dots, one byte a row | TMS9918 | [Texas Instruments TMS9918](https://en.wikipedia.org/wiki/Texas_Instruments_TMS9918) |

One stage stands for the TIA, TMS9918, VIC-II and YM7101, which differ a great deal in detail. The screen is 64 × 40 dots, with one figure and one colour a row. The page says it is simplified. The figure and the background are ours.

## A matrix unit reading digits

The grid is simulated multiplier by multiplier. Its 640 weights (64 dots × 10 digits, whole numbers from -127 to 127) come from `scripts/digits/train.mjs`, which trains on noisy copies of our own ten shapes. It reads all ten, also with any one dot flipped, and 99% of them with a tenth of the dots flipped (`tests/systolic.test.ts`). One digit takes 64 + 10 - 1 = 73 beats from its first dot to its last score.

| Figure | Value | Source |
|---|---|---|
| Multipliers in the first TPU | 256 × 256 = 65,536, for 8-bit numbers | [In-Datacenter Performance Analysis of a Tensor Processing Unit](https://arxiv.org/pdf/1704.04760) |
| Weights wait in the grid, and the work crosses it as a slanting wave | "diagonal wavefront" | same paper, section 2 |
| Shares of the first TPU's die | matrix unit 24%, unified buffer 29%, control 2% | same paper, figure 2 |
| Unified buffer, accumulators | 24 MiB, 4 MiB | same paper |
| Its floorplan | block edges read off figure 2, which is 818 × 643 dots. The die is drawn in the same proportions | same paper, measured |

In the paper the dots enter from the left and the sums leave at the bottom. Here the grid is turned so that the dots enter at the back. A newer TPU opens onto the same page, because [Google describes its matrix units the same way](https://docs.cloud.google.com/tpu/docs/system-architecture): 128 × 128 before v6e, 256 × 256 since.

## A switch chip

The NVLink4 NVSwitch has 64 ports and arithmetic units of its own, from [Nvidia](https://developer.nvidia.com/blog/upgrading-multi-gpu-interconnectivity-with-the-third-generation-nvidia-nvswitch/). Where they lie on the die is our drawing.

## Image sensors

120 records: Sony's from the [list of Exmor sensors](https://en.everybodywiki.com/List_of_Sony_Exmor_image_sensors), which used to be a Wikipedia article (CC BY-SA), Samsung's from [ISOCELL](https://en.wikipedia.org/wiki/ISOCELL). Only colour sensors with a release date, a pixel count and a pixel size are in. The area that catches light is pixels × pixel size, such as 8,000 × 0.8 µm = 6.4 mm for the IMX586. The strip around it, the process and the layout are not published. The page says so.

| Figure | Value | Source |
|---|---|---|
| How deep light gets before 63% is caught | red (650 nm) 3.56 µm, green (550 nm) 1.56 µm, blue (450 nm) 0.39 µm | 1 ÷ the absorption coefficients 2,810, 6,390 and 25,500 per cm, from [PV Education](https://www.pveducation.org/pvcdrom/materials/optical-properties-of-silicon) |
| Caught in 3 µm | red 57%, green 85%, blue over 99% | 1 - e^(-3 ÷ depth) |
| Thickness of the light-catching silicon | about 3 µm | Typical. Patents give trenches [1 to 3 µm deep](https://patents.google.com/patent/US7838956) |
| Electrons a 0.8 µm pixel holds | about 6,000 | Samsung, IEDM 2019; OmniVision gives 5,000 for its own ([IISW 2019](https://imagesensors.org/Past%20Workshops/2019%20Workshop/2019%20Papers/R02.pdf)) |
| Error added by reading | 1.2 electrons | OmniVision, same paper |
| Grain | the square root of the number expected | Poisson statistics, tested in `tests/light.test.ts` |
| Pixels under one colour | 2 × 2, 3 × 3 or 4 × 4 | "Quad Bayer", "Nonapixel" and "Tetra²pixel" in the lists |
| One red, two green, one blue | the Bayer pattern | [Bayer filter](https://en.wikipedia.org/wiki/Bayer_filter) |

Filters 0.5 µm thick, the shape of the lenses, the wires and the transistors in the pixel are typical, not measured. That a Samsung sensor of more than 10 megapixels is stacked is our assumption, and the page says that too. The scene is ours. Its propeller turns 0.42 of the way round while the rows are read. Real cameras read all rows in a few hundredths of a second.

## Support chips at work

The 8253, 8259, Z80 SIO and 16550A each act out their job. The layouts are ours, and the arithmetic is tested in `tests/chores.test.ts`.

| Figure | Value | Source |
|---|---|---|
| Counters on an 8253 | 3, of 16 bits | [Intel 8253](https://en.wikipedia.org/wiki/Intel_8253) |
| Ticks a second in a PC | 1,193,182 | 105 ÷ 88 MHz, same article |
| Starting number for a note | ticks a second ÷ frequency, such as 2,712 for 440 Hz | Same article |
| High for the first half of the count, one tick longer if it is odd | square-wave mode | Same article |
| What the three counters did in an IBM PC | time of day, memory refresh, loudspeaker | Same article |
| Slower than the sound | 400 times | Our choice |
| Bits on the wire for a letter | 10: a start bit, eight bits with the smallest first, a stop bit | [UART](https://en.wikipedia.org/wiki/Universal_asynchronous_receiver-transmitter) |
| Looks at the wire | 16 for each bit | The usual choice for these chips |
| Drift that spoils a letter | about 5% | The last bit is judged 9.5 bits after the start, and half a bit is too much: 0.5 ÷ 9.5 = 5.3% |
| Slowed down | thousands of times | We send about 2 bits a second. A common speed was 9,600 |
| Letters a 16550A holds | 16 | [16550 UART](https://en.wikipedia.org/wiki/16550_UART) |
| Letters waiting in a Z80 SIO | 3, drawn but not stated | Early versions of its successor held [3 bytes](https://en.wikipedia.org/wiki/Zilog_SCC). We assume the same |
| Lines into an 8259 | 8, or up to 64 with chips chained | [Intel 8259](https://en.wikipedia.org/wiki/Intel_8259) |
| Who used which line | clock, keyboard, spare, serial 2, serial 1, hard disk, floppy disk, printer | [PC interrupt lines](https://en.wikipedia.org/wiki/Interrupt_request_(PC_architecture)). The hard disk on line 5 is how the PC XT had it |

## CCDs

13 records. Kodak's come from the table in [Kodak DCS](https://en.wikipedia.org/wiki/Kodak_DCS), with the year of the first camera that used each one. The rest were read by hand and are in `scripts/catalogue/extra.json`.

| Figure | Value | Source |
|---|---|---|
| KAF-1300 | 1986, 1,280 × 1,024 pixels of 16 µm | [IEEE Chip Hall of Fame](https://spectrum.ieee.org/chip-hall-of-fame-kodak-kaf1300-image-sensor) for the year, Kodak DCS for the pixels |
| KAF-16801 die | 38.60 × 37.76 mm | [Data sheet](https://www.onsemi.com/pdf/datasheet/kaf-16801-d.pdf) |
| KAF-3200ME | 2,184 × 1,472 pixels of 6.8 µm | [Data sheet of May 2002](https://vepp2k.inp.nsk.su/~inest/YankeeRobotics/KAF-3200ME.pdf). We use its year |
| KAF-10500 | 2006, 3,936 × 2,630 pixels of 6.8 µm | [Leica M8](https://en.wikipedia.org/wiki/Leica_M8) |
| CCD201 pixel | 40.6 × 30.5 µm | A grid of 100 by 100 on 0.12 × 0.16 inch gives 1.2 × 1.6 thousandths of an inch, or 1.92 square mils. The same text says 1.9. It is an article reprinted in the [Fairchild data book of 1981](http://bitsavers.informatik.uni-stuttgart.de/components/fairchild/_dataBooks/1981_Fairchild_CCD_and_Image_Processing.pdf), which does not name the chip. We assume the longer side lies across |
| CCD201 in the first digital camera | Steven Sasson at Kodak, 1975 | [Charge-coupled device](https://en.wikipedia.org/wiki/Charge-coupled_device) |
| CCD211 and CCD221 | 190 × 244 and 380 × 488 pixels, 30 µm across and 18 µm down | The same data book. Years: [list of early types](https://www.tvcameramuseum.org/earlyccd/ccd-list.html) and [Hoagland 1976](https://www.imagesensors.org/Past%20Workshops/Marvin%20White%20Collection/1976%20Papers/1976%2022%20Hoagland%20INCOMPLETE.pdf) |
| Share of those pixels that is open | 0.42 as drawn | 12 of 30 µm in the data book, 14 of 30 in Hoagland |
| Texas Instruments 800 × 800 | 1982, 12.2 mm square, three layers of gates | [NASA](https://ntrs.nasa.gov/citations/19820049044). 12.2 mm ÷ 800 = 15.25 µm |
| Charge left behind on each move | less than 0.001% | Data sheets of the [KAF-0402](https://www.onsemi.com/pdf/datasheet/kaf-0402-d.pdf) and KAF-1603: transfer efficiency above 0.99999 |
| Moves for the farthest charge | pixels across + pixels down | The arithmetic of rows, then line |
| Volts for one electron | 10 to 31 millionths | Data sheets: 10 (KAF-0402), 13 (KAF-16801), 20 (KAF-3200), 31 (KAF-16200) |
| Two sets of gates with a built-in step | Kodak, Fairchild | "True two-phase" and "2-phase" in the data sheets |

That the Texas Instruments chip is driven by three sets of gates is our reading of "three-level polysilicon gate". The depths, the spacing of the gates, the process and the strips around the pixels are typical. The floor in "From charge to voltage" is a drawing of the potential, not to scale, and the page says so. How the electrons run over it is tested in `tests/ccd.test.ts`.

## Signal processors

26 records, read by hand and kept in `scripts/catalogue/extra.json`. Years and processes of the early ones come from F. Charlot, [Digital signal processor evolution over the last 30 years](https://elupu.utcluj.ro/wp-content/uploads/2020/02/319549147-Digital-Signal-Processor-evolution-over-the-last-30-years-pdf.pdf), and [Digital signal processor](https://en.wikipedia.org/wiki/Digital_signal_processor). For later Texas Instruments chips they come from the data sheets named in the record, with the year of the first edition.

| Figure | Value | Source |
|---|---|---|
| TMS32010 | 57,000 transistors, 43.8 mm², 2.7 µm | Charlot. A TI guide of 1986 says 2.4 µm |
| First sold | April 1983 | [TMS320](https://en.wikipedia.org/wiki/TMS320) |
| All other die sizes | not published, drawn as 45 mm², or 110 mm² with several cores | The size of the TMS32010, rounded |
| TMS5100 in the Speak & Spell | 1978, 7 µm | Digital signal processor |
| Samples a second on a telephone line | 8,000 | The usual rate since digital telephony began |
| Multiplications for each sample | 16 | Our choice. Real filters use more or fewer |
| Multiplying took ordinary processors dozens of steps | 70 for a Motorola 68000 | Charlot |
| Single step | the TMS32010 multiplied in one instruction | Charlot |
| Width of the sum | 32 bits | 16 × 16 bits |
| Tune and whistle | whistle at 3,000 Hz | Ours |

The filter is a windowed sinc with whole numbers of 16 bits. `tests/fir.test.ts` checks what it lets through. The weights are drawn 2.2 times larger than life.
