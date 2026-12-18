import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildCartItemKey,
  computeConfiguredUnitPrice,
  extractCategories,
  filterProducts,
  getEffectiveProductPrice,
  hasActiveDiscount,
  normalizeSearchText,
  sortProducts,
} from './catalog.ts';

const SAMPLE_ITEMS = [
  {
    id: 1,
    name: 'ساندوتش شاورما فراخ سوري',
    description: 'دجاج متبل مع الثومية والمخلل والبطاطس',
    category: 'الشاورما السوري',
    categoryId: 1,
    price: 120,
    discountPrice: 99,
    imageUrl: '/a.jpg',
    isAvailable: true,
    isBestSeller: true,
    isNew: false,
    sortOrder: 2,
  },
  {
    id: 2,
    name: 'وجبة شاورما عربي',
    description: 'قطع شاورما مع بطاطس وثومية',
    category: 'الوجبات السوري',
    categoryId: 5,
    price: 180,
    discountPrice: null,
    imageUrl: '/b.jpg',
    isAvailable: true,
    isBestSeller: false,
    isNew: true,
    sortOrder: 1,
  },
  {
    id: 3,
    name: 'ثومية إضافية',
    description: 'صوص ثومية كريمي طازج',
    category: 'الصوصات والإضافات',
    categoryId: 12,
    price: 25,
    discountPrice: 25, // not lower than price => inactive discount
    imageUrl: '/c.jpg',
    isAvailable: true,
    isBestSeller: false,
    isNew: false,
    sortOrder: 3,
  },
];

test('normalizeSearchText unifies Arabic alef, ta marbuta, and diacritics', () => {
  assert.equal(normalizeSearchText('أَحْمَد ثومية'), 'احمد ثوميه');
  assert.equal(normalizeSearchText('  الشاورما   السورى '), 'الشاورما السوري');
});

test('extractCategories returns unique categories in encounter order', () => {
  assert.deepEqual(extractCategories(SAMPLE_ITEMS), [
    'الشاورما السوري',
    'الوجبات السوري',
    'الصوصات والإضافات',
  ]);
});

test('filterProducts filters by exact category', () => {
  const result = filterProducts(SAMPLE_ITEMS, { category: 'الوجبات السوري' });
  assert.equal(result.length, 1);
  assert.equal(result[0].id, 2);
});

test('filterProducts matches forgiving Arabic search across name, description, and category', () => {
  const byName = filterProducts(SAMPLE_ITEMS, { query: 'ثوميه' });
  assert.equal(byName.length, 3);
  const byCat = filterProducts(SAMPLE_ITEMS, { query: 'اضافات' });
  assert.equal(byCat.length, 1);
  assert.equal(byCat[0].id, 3);
});

test('hasActiveDiscount and getEffectiveProductPrice respect valid discount bounds', () => {
  assert.equal(hasActiveDiscount(SAMPLE_ITEMS[0]), true);
  assert.equal(getEffectiveProductPrice(SAMPLE_ITEMS[0]), 99);
  assert.equal(hasActiveDiscount(SAMPLE_ITEMS[1]), false);
  assert.equal(getEffectiveProductPrice(SAMPLE_ITEMS[1]), 180);
  assert.equal(hasActiveDiscount(SAMPLE_ITEMS[2]), false);
  assert.equal(getEffectiveProductPrice(SAMPLE_ITEMS[2]), 25);
});

test('computeConfiguredUnitPrice uses variant price when selected and adds addon prices', () => {
  const noVariant = computeConfiguredUnitPrice({
    basePrice: 120,
    discountPrice: 99,
    addons: [{ price: 15 }, { price: 10.5 }],
  });
  assert.equal(noVariant, 124.5);

  const withVariant = computeConfiguredUnitPrice({
    basePrice: 120,
    discountPrice: 99,
    variantPrice: 150,
    addons: [{ price: 20 }],
  });
  assert.equal(withVariant, 170);
});

test('buildCartItemKey differentiates variants and deduplicates/sorts addon IDs', () => {
  assert.equal(buildCartItemKey(3, 1, [5, 2, 5]), '3:v1:a2-5');
  assert.equal(buildCartItemKey(3, 1, [2, 5]), '3:v1:a2-5');
  assert.notEqual(buildCartItemKey(3, 1, [2]), buildCartItemKey(3, 2, [2]));
  assert.equal(buildCartItemKey(3, null, []), '3:v0:a0');
});

test('sortProducts supports price_asc, price_desc, best_seller, and default sortOrder', () => {
  assert.deepEqual(
    sortProducts(SAMPLE_ITEMS, 'price_asc').map((p) => p.id),
    [3, 1, 2],
  );
  assert.deepEqual(
    sortProducts(SAMPLE_ITEMS, 'price_desc').map((p) => p.id),
    [2, 1, 3],
  );
  assert.deepEqual(
    sortProducts(SAMPLE_ITEMS, 'best_seller').map((p) => p.id),
    [1, 2, 3],
  );
  assert.deepEqual(
    sortProducts(SAMPLE_ITEMS, 'default').map((p) => p.id),
    [2, 1, 3],
  );
});
