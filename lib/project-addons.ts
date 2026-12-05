export const projectAddons = {
  estimate: { name: "Kosztorys kuchni", amount: 3999, points: 2 },
  workshop: { name: "Pakiet do samodzielnego montażu", amount: 7999, points: 4 },
} as const;

export type Addon = keyof typeof projectAddons;

export function addonPrice(addon: Addon) {
  return new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" })
    .format(projectAddons[addon].amount / 100);
}

export function addonPriceAndPoints(addon: Addon) {
  return `${addonPrice(addon)} · ${projectAddons[addon].points} pkt`;
}
