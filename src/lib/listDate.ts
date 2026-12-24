/**
 * The day Wattch downloaded the state's plan list and read the labels (data/plans.json and data/plans-dallas.json
 * `builtAt`, in Texas time). "The lowest advertised price" always means the lowest on THAT list, bill-credit plans included — never today's prices.
 * Kept as a constant so client components don't load the data files; listDate.test.ts checks it against both files.
 */
export const LIST_DATE = { en: "Dec 22", es: "22 de dic" } as const;
