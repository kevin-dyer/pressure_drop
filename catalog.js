// Public-facing catalog preview transcribed from the December 18, 2026 Square export.
const catalog = [
  {
    name: 'King Tubby - 3/4 HP Wine and Beverage RO Unit',
    category: 'equipment',
    images: ['king-tubby-front.webp', 'king-tubby-top.webp', 'king-tubby-angle.webp'],
    description: 'Portable reverse osmosis filtration with a choice of two 4040 membrane configurations.',
    details: ['3/4 HP, 120 V motor with thermal protection and a stainless rotary-vane pump.', 'Two 4 × 40 inch membranes; choose XLP for higher flow or BW for higher selectivity.', 'Stainless sediment prefilter, 1.5-inch tri-clamp inlet and concentrate ports, and 3/8-inch permeate connection.', 'Permeate flow depends on the wine and operating conditions. Follow the current King Tubby manual.'],
    url: 'https://www.pressuredropfiltration.com/product/king-tubby-3-4-hp-wine-and-beverage-ro-unit/5',
    variants: [{ name: 'XLP - High Throughput (18 GPH)', price: 4400 }, { name: 'BW - High Selectivity (11 GPH)', price: 4600 }]
  },
  {
    name: 'Volatile Acidity Filtration Kit - 1.0 cu.ft.',
    category: 'treatment',
    images: ['NQF3YO63T5CNW5YAIQXEUPPM', 'ZULAPKGXOTFEUDRP56EJFHH6'],
    description: 'A larger anion resin and activated carbon combination for volatile acidity treatment.',
    details: ['Includes a 1.0 cu. ft. weak-base anion tank and a 0.5 cu. ft. activated-carbon tank.', 'The existing listing estimates about 60 gallons of wine per regeneration; actual capacity depends on the wine and treatment.'],
    url: 'https://www.pressuredropfiltration.com/product/volatile-acidity-filtration-kit-1-0-cu-ft-/8',
    variants: [{ name: 'Regular', price: 2200 }]
  },
  {
    name: 'Volatile Acidity Filtration Kit - 0.5 cu.ft.',
    category: 'treatment',
    images: ['BC2CMZJAOYAF2OLVSUXLAAP5', 'A6OIENX3VW67LOVSK6OULRGV', 'CZDB6DJ2YNPFHR6JAGOWORM3'],
    description: 'An anion resin tank and granular activated carbon filter for volatile acidity treatment.',
    details: ['Includes a 0.5 cu. ft. weak-base anion tank and a 4.5 × 20 inch activated-carbon filter.', 'Use with an RO unit to treat permeate during VA reduction.', 'The existing listing estimates about 30 gallons of wine per regeneration; actual capacity depends on the wine and treatment.'],
    url: 'https://www.pressuredropfiltration.com/product/volatile-acidity-filtration-kit-0-5-cu-ft-/6',
    variants: [{ name: 'Regular', price: 1400 }]
  },
  {
    name: 'BW 4040 RO Membrane - High Selectivity',
    category: 'membranes',
    images: ['4040-ro-membrane.png'],
    description: 'A high-selectivity membrane option for the King Tubby RO system.',
    details: ['4 × 40 inch reverse osmosis element designed for higher selectivity.', 'King Tubby listing specifies approximately 11 gallons per hour of permeate; actual performance varies.', 'Clean and store according to the current equipment instructions.'],
    url: 'https://www.pressuredropfiltration.com/product/bw-4040-ro-membrane-high-selectivity/14',
    variants: [{ name: 'Single', price: 300 }, { name: '2 pack', price: 500 }]
  },
  {
    name: 'XLP 4040 RO Membrane - High Throughput',
    category: 'membranes',
    images: ['4040-ro-membrane.png'],
    description: 'A high-throughput membrane option for the King Tubby RO system.',
    details: ['4 × 40 inch reverse osmosis element intended for higher permeate throughput.', 'King Tubby listing specifies approximately 18 gallons per hour of permeate; actual performance varies.', 'Clean and store according to the current equipment instructions.'],
    url: 'https://www.pressuredropfiltration.com/product/xlp-4040-ro-membrane-high-throughput/13',
    variants: [{ name: 'Single', price: 200 }, { name: '2 pack', price: 380 }]
  },
  {
    name: 'NF 4040 Membrane - Nano Filtration',
    category: 'membranes',
    images: ['4040-ro-membrane.png'],
    description: 'A 4040 nanofiltration membrane described as equivalent to NF90. Contact us to confirm specifications and availability.',
    details: ['4 × 40 inch nanofiltration membrane, offered individually or as a two-pack.', 'NF90 equivalence is owner-provided; confirm operating specifications and compatibility before purchase.'],
    url: 'contact.html',
    priceLabel: 'PROPOSED PRICE',
    variants: [{ name: 'Single', price: 400 }, { name: '2 pack', price: 650 }]
  },
  {
    name: 'MF Microfiltration Membrane',
    category: 'membranes',
    images: [],
    description: 'Microfiltration for wine clarification and microbial control before bottling.',
    details: [
      'Clarification: helps remove suspended particles and reduce haze before bottling.',
      'Sterile filtration: an appropriately rated and validated membrane can help retain spoilage yeast and bacteria before bottling.',
      'Microbial retention depends on the membrane rating and process. Verify filter integrity and use hygienic bottling practices to prevent recontamination.',
      'Contact us to confirm specifications, equipment compatibility, availability, and pricing.'
    ],
    url: 'contact.html',
    quoteOnly: true,
    variants: []
  },
  {
    name: 'Weak Base Anion Exchange Tank - 1.0 cu.ft.',
    category: 'treatment',
    images: ['GPOCSSTZDTFKTMPIIJCPKCWJ', '7XI6Q7YLH3KSKSYL6T7VG5WX', 'X2B37HCSZWZJYC3E7BLYRVPJ'],
    description: 'A larger anion exchange tank for treating volatile acidity in RO permeate.',
    details: ['1.0 cu. ft. weak-base anion resin tank for RO permeate treatment.', 'The existing listing recommends a downstream activated-carbon filter before returning permeate to the wine.', 'Resin can be regenerated for repeated use. Carbonated beverages can exhaust the resin and are not suitable for this filter.'],
    url: 'https://www.pressuredropfiltration.com/product/weak-base-anion-exchange-tank-1-0-cu-ft-/9',
    variants: [{ name: 'Regular', price: 1650 }]
  },
  {
    name: 'Weak Base Anion Exchange Tank - 0.5 cu.ft.',
    category: 'treatment',
    images: ['3RVBVIYDUF24PXQQQZ7FE5AB', 'ENMVNJ7NOCTKCNDUH3CFRU2H'],
    description: 'An anion exchange tank for treating volatile acidity in RO permeate.',
    details: ['0.5 cu. ft. weak-base anion resin tank for RO permeate treatment.', 'The existing listing recommends a downstream activated-carbon filter before returning permeate to the wine.', 'Resin can be regenerated for repeated use. Carbonated beverages can exhaust the resin and are not suitable for this filter.'],
    url: 'https://www.pressuredropfiltration.com/product/weak-base-anion-exchange-tank-0-5-cu-ft-/4',
    variants: [{ name: 'Regular', price: 1150 }]
  },
  {
    name: 'Granular Activated Carbon Filter - 0.5 cu.ft',
    category: 'treatment',
    images: ['activated-carbon-tank-white.png', '4QB4ZOMUOIA4CRRS5BDYQ3ML', '2BE2N2KTORE752DUSRV3WCFE'],
    description: 'Granular activated carbon for treating reverse osmosis permeate.',
    details: ['0.5 cu. ft. granular activated carbon tank.', 'Can help reduce smoke- and Brett-related odors in RO permeate, or remove undesirable odors and flavors downstream of ion exchange.', 'Carbon can also affect desirable compounds; results vary. Monitor the wine and replace exhausted media as appropriate.'],
    url: 'https://www.pressuredropfiltration.com/product/granular-activated-carbon-filter-0-5-cu-ft/12',
    variants: [{ name: 'Regular', price: 775 }]
  },
  {
    name: 'Acidity Adjustment Kit - 0.5 cu.ft.',
    category: 'treatment',
    images: ['SOCWJ42VZGQ7VVWXNJXWWP3S'],
    description: 'A cation resin tank and carbon post-filter for lowering wine pH without acid additions.',
    details: ['Includes a 0.5 cu. ft. weak-acid cation resin tank and a 4.5 × 20 inch activated-carbon filter.', 'Designed to treat RO permeate for acidity adjustment. Monitor wine characteristics during treatment.'],
    url: 'https://www.pressuredropfiltration.com/product/acidity-adjustment-kit-0-5-cu-ft-/7',
    variants: [{ name: 'Regular', price: 1400 }]
  },
  {
    name: 'Weak Acid Cation Resin Tank - 0.5 cu.ft.',
    category: 'treatment',
    images: ['5PBZ43DY5SEAMOKUGNIMCANO', '5XAAJAALZ2Q5DTJ2J24AQ5XM'],
    description: 'A cation resin tank for lowering wine pH by treating RO permeate without acid additions.',
    details: ['0.5 cu. ft. weak-acid cation resin tank for acidity adjustment of RO permeate.', 'The existing product listing recommends an activated-carbon filter downstream before returning permeate to the wine.'],
    url: 'https://www.pressuredropfiltration.com/product/weak-acid-cation-resin-tank-0-5-cu-ft-/10',
    variants: [{ name: 'Regular', price: 826 }]
  }
];

function productImagePath(image) {
  return `assets/products/${image}${/\.(?:jpe?g|png|webp)$/i.test(image) ? '' : '.webp'}`;
}

if (typeof module !== 'undefined') module.exports = catalog;
