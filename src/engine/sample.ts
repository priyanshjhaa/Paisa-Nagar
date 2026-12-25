import type { Month, Town } from './types'

/** Made-up numbers. Real data never goes in this file. */
export const sampleTown: Town = {
  chowk: 6000, wall: 40000, sip: 96000, stocks: 44000, epf: 140000, vault: 30000, loan: 240000, card: 0,
}

export const sampleMonth: Month = {
  label: 'January',
  salary: 84000,
  epfContribution: 9600,
  bills: [
    { id: 'rent', name: 'Rent Rakshas', amount: 22000, expected: true },
    { id: 'delivery', name: 'Delivery Swarm', amount: 6200, expected: true },
    { id: 'groceries', name: 'Angry Onion', amount: 8500, expected: true },
    { id: 'power', name: 'Bijli Bhoot', amount: 3300, expected: true },
    { id: 'wedding', name: "Cousin's Baraat", amount: 7000, expected: false },
    { id: 'emi', name: 'EMI-zilla', amount: 12000, expected: true },
  ],
  sipReturn: 0.011,
  stocksReturn: -0.04,
  vaultReturn: 0.005,
  epfAnnualRate: 0.0825,
  loanAnnualRate: 0.105,
  inflationAnnualRate: 0.05,
}
