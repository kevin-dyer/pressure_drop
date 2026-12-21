// Public-facing catalog preview transcribed from the December 18, 2026 Square export.
const catalog = [
  {
    name: 'King Tubby - 3/4 HP Wine and Beverage RO Unit',
    category: 'equipment',
    images: ['DCZKDQT2YQCPGDP7RTRYP4QQ', 'DEPSFJUJVLNIC4HHTADVHS3O', 'QKLNSMMOPVOWKOBN55AKAIIU'],
    description: 'Portable reverse osmosis filtration with a choice of two 4040 membrane configurations.',
    url: 'https://www.pressuredropfiltration.com/product/king-tubby-3-4-hp-wine-and-beverage-ro-unit/5',
    variants: [{ name: 'XLP - High Throughput (18 GPH)', price: 4400 }, { name: 'BW - High Selectivity (11 GPH)', price: 4600 }]
  },
  {
    name: 'BW 4040 RO Membrane - High Selectivity',
    category: 'membranes',
    description: 'A high-selectivity membrane option for the King Tubby RO system.',
    url: 'https://www.pressuredropfiltration.com/product/bw-4040-ro-membrane-high-selectivity/14',
    variants: [{ name: 'Single', price: 300 }, { name: '2 pack', price: 500 }]
  },
  {
    name: 'XLP 4040 RO Membrane - High Throughput',
    category: 'membranes',
    description: 'A high-throughput membrane option for the King Tubby RO system.',
    url: 'https://www.pressuredropfiltration.com/product/xlp-4040-ro-membrane-high-throughput/13',
    variants: [{ name: 'Single', price: 200 }, { name: '2 pack', price: 380 }]
  },
  {
    name: 'Acidity Adjustment Kit - 0.5 cu.ft.',
    category: 'treatment',
    images: ['SOCWJ42VZGQ7VVWXNJXWWP3S'],
    description: 'A weak acid cation resin tank and granular activated carbon post-filter.',
    url: 'https://www.pressuredropfiltration.com/product/acidity-adjustment-kit-0-5-cu-ft-/7',
    variants: [{ name: 'Regular', price: 1400 }]
  },
  {
    name: 'Granular Activated Carbon Filter - 0.5 cu.ft',
    category: 'treatment',
    images: ['4QB4ZOMUOIA4CRRS5BDYQ3ML', '2BE2N2KTORE752DUSRV3WCFE'],
    description: 'Granular activated carbon for treating reverse osmosis permeate.',
    url: 'https://www.pressuredropfiltration.com/product/granular-activated-carbon-filter-0-5-cu-ft/12',
    variants: [{ name: 'Regular', price: 775 }]
  },
  {
    name: 'Granular Activated Carbon Filter - 4.5 x 20"',
    category: 'treatment',
    images: ['W76RBNCHXUGFOJV56XMT3HDH', '4PIE6ZUPA7LKSOQ4L3WDAHWV'],
    description: 'A cartridge-size activated carbon option for treating reverse osmosis permeate.',
    url: 'https://www.pressuredropfiltration.com/product/granular-activated-carbon-filter-4-5-x-20-/11',
    variants: [{ name: 'Regular', price: 450 }]
  },
  {
    name: 'Volatile Acidity Filtration Kit - 0.5 cu.ft.',
    category: 'treatment',
    images: ['BC2CMZJAOYAF2OLVSUXLAAP5', 'A6OIENX3VW67LOVSK6OULRGV', 'CZDB6DJ2YNPFHR6JAGOWORM3'],
    description: 'An anion resin tank and granular activated carbon filter for volatile acidity treatment.',
    url: 'https://www.pressuredropfiltration.com/product/volatile-acidity-filtration-kit-0-5-cu-ft-/6',
    variants: [{ name: 'Regular', price: 1400 }]
  },
  {
    name: 'Volatile Acidity Filtration Kit - 1.0 cu.ft.',
    category: 'treatment',
    images: ['NQF3YO63T5CNW5YAIQXEUPPM', 'ZULAPKGXOTFEUDRP56EJFHH6'],
    description: 'A larger anion resin and activated carbon combination for volatile acidity treatment.',
    url: 'https://www.pressuredropfiltration.com/product/volatile-acidity-filtration-kit-1-0-cu-ft-/8',
    variants: [{ name: 'Regular', price: 2200 }]
  },
  {
    name: 'Volatile Acidity Ion Exchange Filter - 4.5" x 20"',
    category: 'treatment',
    images: ['local-va-housing', 'local-va-cartridge'],
    imageNotice: 'Local reference photos; confirm product match.',
    description: 'An anion exchange filter for use with reverse osmosis permeate.',
    url: 'https://www.pressuredropfiltration.com/s/shop',
    variants: [{ name: 'Filter housing & Cartridge', price: 500 }, { name: 'Cartridge Only', price: 400 }]
  },
  {
    name: 'Weak Acid Cation Resin Tank - 0.5 cu.ft.',
    category: 'treatment',
    images: ['5PBZ43DY5SEAMOKUGNIMCANO', '5XAAJAALZ2Q5DTJ2J24AQ5XM'],
    description: 'A cation resin tank for processing the permeate stream downstream of an RO unit.',
    url: 'https://www.pressuredropfiltration.com/product/weak-acid-cation-resin-tank-0-5-cu-ft-/10',
    variants: [{ name: 'Regular', price: 826 }]
  },
  {
    name: 'Weak Base Anion Exchange Tank - 0.5 cu.ft.',
    category: 'treatment',
    images: ['3RVBVIYDUF24PXQQQZ7FE5AB', 'ENMVNJ7NOCTKCNDUH3CFRU2H'],
    description: 'An anion exchange tank for treating volatile acidity in RO permeate.',
    url: 'https://www.pressuredropfiltration.com/product/weak-base-anion-exchange-tank-0-5-cu-ft-/4',
    variants: [{ name: 'Regular', price: 1150 }]
  },
  {
    name: 'Weak Base Anion Exchange Tank - 1.0 cu.ft.',
    category: 'treatment',
    images: ['GPOCSSTZDTFKTMPIIJCPKCWJ', '7XI6Q7YLH3KSKSYL6T7VG5WX', 'X2B37HCSZWZJYC3E7BLYRVPJ'],
    description: 'A larger anion exchange tank for treating volatile acidity in RO permeate.',
    url: 'https://www.pressuredropfiltration.com/product/weak-base-anion-exchange-tank-1-0-cu-ft-/9',
    variants: [{ name: 'Regular', price: 1650 }]
  }
];
