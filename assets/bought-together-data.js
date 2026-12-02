/** Normalize accessory quantities while permitting zero (not selected). */
export function accessoryQuantity(value, minimum = 1, step = 1, maximum = 9999) {
  const quantity = Math.floor(Number(value));
  if (!Number.isFinite(quantity) || quantity <= 0 || maximum < minimum) return 0;
  const capped = Math.min(Math.max(quantity, minimum), maximum);
  return minimum + Math.floor((capped - minimum) / step) * step;
}

/**
 * Turn the existing product FormData into a multi-item request without losing
 * selling plans, line properties, uploaded files, or section-rendering fields.
 * @param {FormData} data
 * @param {Array<{variantId: string, quantity: number}>} accessories
 */
export function appendAccessories(data, accessories) {
  if (!accessories.length) return data;
  const copy = new FormData();
  for (const [key, value] of data) copy.append(key, value);
  data = copy;
  for (const key of [...new Set(data.keys())]) {
    if (['id', 'quantity', 'selling_plan'].includes(key) || key.startsWith('properties[')) {
      const values = data.getAll(key);
      data.delete(key);
      const itemKey = key.startsWith('properties[') ? `items[0][properties]${key.slice(10)}` : `items[0][${key}]`;
      for (const value of values) data.append(itemKey, value);
    }
  }
  accessories.forEach((item, index) => {
    data.append(`items[${index + 1}][id]`, item.variantId);
    data.append(`items[${index + 1}][quantity]`, String(item.quantity));
  });
  return data;
}
