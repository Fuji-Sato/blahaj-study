// Blåhaj's wardrobe: three slots, unlocked by lifetime study snacks
// (every fish fed in any game). Free items are unlocked from the start.

export const SLOTS = [
  { id: 'top', label: 'Tops' },
  { id: 'head', label: 'Hats' },
  { id: 'accessory', label: 'Accessories' },
];

export const ITEMS = [
  { id: 'sailor', slot: 'top', name: 'Sailor Shirt', cost: 0 },
  { id: 'hoodie', slot: 'top', name: 'Cozy Hoodie', cost: 15 },
  { id: 'labcoat', slot: 'top', name: 'Lab Coat', cost: 30 },
  { id: 'vest', slot: 'top', name: 'Safety Vest', cost: 45 },
  { id: 'sailorcap', slot: 'head', name: 'Sailor Cap', cost: 0 },
  { id: 'hardhat', slot: 'head', name: 'Hard Hat', cost: 10 },
  { id: 'flowers', slot: 'head', name: 'Flower Crown', cost: 25 },
  { id: 'gradcap', slot: 'head', name: 'Grad Cap', cost: 60 },
  { id: 'bowtie', slot: 'accessory', name: 'Bow Tie', cost: 0 },
  { id: 'heart', slot: 'accessory', name: 'Heart Sticker', cost: 5 },
  { id: 'glasses', slot: 'accessory', name: 'Round Glasses', cost: 20 },
  { id: 'scarf', slot: 'accessory', name: 'Red Scarf', cost: 35 },
];

export const STARTER_ITEMS = { top: null, head: null, accessory: null };
export const isUnlocked = (item, snacks, unlocked = []) => unlocked.includes(item.id) || (snacks ?? 0) >= item.cost;
export const nextUnlock = (snacks) => ITEMS.filter((i) => i.cost > (snacks ?? 0)).sort((a, b) => a.cost - b.cost)[0] ?? null;
