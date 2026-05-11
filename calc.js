export function truncateAvg(value) {
  if (!Number.isFinite(value)) return null;
  return Math.floor(value * 100 + 1e-9) / 100;
}

export function parseNumber(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function enumerateAvgMatches(avg, maxSlots = 300, maxQuantity = 150) {
  const target = parseNumber(avg);
  const slotsLimit = Math.max(1, Math.floor(parseNumber(maxSlots) ?? 300));
  const quantityLimit = Math.max(1, Math.floor(parseNumber(maxQuantity) ?? 150));
  if (target === null) return [];

  const rows = [];
  for (let quantity = 1; quantity <= quantityLimit; quantity += 1) {
    for (let slots = 1; slots <= slotsLimit; slots += 1) {
      const actual = slots / quantity;
      if (truncateAvg(actual) === target) {
        rows.push({
          slots,
          quantity,
          actualAvg: actual,
          shownAvg: truncateAvg(actual),
        });
      }
    }
  }
  return rows;
}

export function quantitiesForSlotsAndAvg(slots, avg, maxQuantity = 150) {
  const slotsValue = Math.floor(parseNumber(slots) ?? 0);
  if (slotsValue <= 0) return [];
  const target = parseNumber(avg);
  const quantityLimit = Math.max(1, Math.floor(parseNumber(maxQuantity) ?? 150));
  if (target === null) return [];

  const rows = [];
  for (let quantity = 1; quantity <= quantityLimit; quantity += 1) {
    const actual = slotsValue / quantity;
    if (truncateAvg(actual) === target) {
      rows.push({
        slots: slotsValue,
        quantity,
        actualAvg: actual,
        shownAvg: truncateAvg(actual),
      });
    }
  }
  return rows;
}

export function slotsForQuantityAndAvg(quantity, avg, maxSlots = 300) {
  const quantityValue = Math.floor(parseNumber(quantity) ?? 0);
  if (quantityValue <= 0) return [];
  const target = parseNumber(avg);
  const slotsLimit = Math.max(1, Math.floor(parseNumber(maxSlots) ?? 300));
  if (target === null) return [];

  const rows = [];
  for (let slots = 1; slots <= slotsLimit; slots += 1) {
    const actual = slots / quantityValue;
    if (truncateAvg(actual) === target) {
      rows.push({
        slots,
        quantity: quantityValue,
        actualAvg: actual,
        shownAvg: truncateAvg(actual),
      });
    }
  }
  return rows;
}

export function completeTriple(input, options = {}) {
  const maxSlots = options.maxSlots ?? 300;
  const slots = parseNumber(input.slots);
  const quantity = parseNumber(input.quantity);
  const avg = parseNumber(input.avg);
  const result = {
    slots: slots === null ? null : Math.round(slots),
    quantity: quantity === null ? null : Math.round(quantity),
    avg: avg === null ? null : avg,
  };

  if (result.slots !== null && result.quantity !== null && result.quantity > 0) {
    result.avg = truncateAvg(result.slots / result.quantity);
    return result;
  }

  if (result.slots !== null && result.avg !== null && result.avg > 0) {
    const matches = quantitiesForSlotsAndAvg(result.slots, result.avg, options.maxQuantity ?? 150);
    if (matches.length === 1) {
      result.quantity = matches[0].quantity;
    }
    result.possibleQuantities = matches.map((row) => row.quantity);
    return result;
  }

  if (result.quantity !== null && result.avg !== null && result.avg > 0) {
    const matches = slotsForQuantityAndAvg(result.quantity, result.avg, maxSlots);
    if (matches.length === 1) {
      result.slots = matches[0].slots;
    }
    result.possibleSlots = matches.map((row) => row.slots);
    return result;
  }

  return result;
}

export function deriveRedFromKnown(input) {
  const total = completeTriple(input.total ?? {});
  const qualities = ["greenWhite", "blue", "purple", "gold"];
  const known = Object.fromEntries(
    qualities.map((name) => [name, completeTriple(input[name] ?? {})])
  );

  const messages = [];
  let knownSlots = 0;
  let knownQuantity = 0;

  for (const [name, row] of Object.entries(known)) {
    if (row.slots !== null) knownSlots += row.slots;
    if (row.quantity !== null) knownQuantity += row.quantity;
    if (row.slots === null || row.quantity === null) {
      messages.push(`${name} 信息不足，红色只能部分推断`);
    }
  }

  const red = { slots: null, quantity: null, avg: null };
  if (total.slots !== null) red.slots = total.slots - knownSlots;
  if (total.quantity !== null) red.quantity = total.quantity - knownQuantity;
  if (red.slots !== null && red.quantity !== null && red.quantity > 0) {
    red.avg = truncateAvg(red.slots / red.quantity);
  }

  if (red.slots !== null && red.slots < 0) messages.push("红色总格为负，约束矛盾");
  if (red.quantity !== null && red.quantity < 0) messages.push("红色数量为负，约束矛盾");

  return {
    ok: messages.length === 0,
    total,
    ...known,
    red,
    messages,
  };
}

export function solveRedCandidates(input, options = {}) {
  const maxSlots = options.maxSlots ?? 300;
  const maxQuantity = options.maxQuantity ?? 150;
  const total = completeTriple(input.total ?? {}, { maxSlots, maxQuantity });
  if (total.quantity === null) {
    return { candidates: [], messages: ["需要先给出总数量。若还给出总格数，就能同时推红色总格和均格。"] };
  }

  const names = ["greenWhite", "blue", "purple", "gold"];
  const choices = names.map((name) => {
    const row = completeTriple(input[name] ?? {}, { maxSlots, maxQuantity });
    if (row.slots !== null && row.quantity !== null) return [{ name, slots: row.slots, quantity: row.quantity }];
    if (row.quantity !== null) return [{ name, slots: null, quantity: row.quantity }];
    if (row.slots !== null) return [{ name, slots: row.slots, quantity: null }];
    if (row.avg !== null) {
      return enumerateAvgMatches(row.avg, Math.min(maxSlots, total.slots ?? maxSlots), Math.min(maxQuantity, total.quantity))
        .map((match) => ({ name, slots: match.slots, quantity: match.quantity }));
    }
    return [{ name, slots: null, quantity: 0, unknown: true }];
  });

  const candidates = [];
  function walk(index, picked) {
    if (index === choices.length) {
      const usedSlotsKnown = total.slots !== null && picked.every((row) => row.slots !== null);
      const usedQuantityKnown = picked.every((row) => row.quantity !== null);
      if (!usedQuantityKnown) return;
      const usedSlots = picked.reduce((sum, row) => sum + (row.slots ?? 0), 0);
      const minUsedSlots = picked.reduce(
        (sum, row) => sum + (row.slots ?? row.quantity ?? 0),
        0,
      );
      const usedQuantity = picked.reduce((sum, row) => sum + row.quantity, 0);
      const redSlots = usedSlotsKnown ? total.slots - usedSlots : null;
      const redQuantity = total.quantity - usedQuantity;
      if ((redSlots !== null && redSlots < 0) || redQuantity < 0 || redQuantity > 150) return;
      const redMinSlots = redSlots ?? redQuantity;
      candidates.push({
        rows: picked,
        totalSlots: total.slots,
        minTotalSlots: total.slots ?? (minUsedSlots + redMinSlots),
        red: {
          slots: redSlots,
          minSlots: redMinSlots,
          quantity: redQuantity,
          avg: redSlots !== null && redQuantity > 0 ? truncateAvg(redSlots / redQuantity) : null,
        },
      });
      return;
    }
    for (const choice of choices[index]) {
      walk(index + 1, [...picked, choice]);
    }
  }
  walk(0, []);

  candidates.sort((a, b) => {
    if (a.red.quantity !== b.red.quantity) return a.red.quantity - b.red.quantity;
    return a.red.slots - b.red.slots;
  });
  return { candidates: candidates.slice(0, options.limit ?? 500), messages: [] };
}
