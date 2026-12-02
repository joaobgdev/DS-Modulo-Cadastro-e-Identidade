export const studentPeriods = [
  '1º',
  '2º',
  '3º',
  '4º',
  '5º',
  '6º',
  '7º',
  '8º',
  '9º',
  '10º',
] as const;

export type StudentPeriod = typeof studentPeriods[number];
