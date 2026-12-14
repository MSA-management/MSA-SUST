// lib/batches.js

// SUST's first batch started in 1991. Generates "1991-92", "1992-93", ... up to next year.
export function getBatches() {
  const startYear = 1991;
  const currentYear = new Date().getFullYear();
  const endYear = currentYear + 1; // include the upcoming admission year

  const batches = [];
  for (let year = endYear; year >= startYear; year--) {
    const nextTwoDigits = String((year + 1) % 100).padStart(2, "0");
    batches.push(`${year}-${nextTwoDigits}`);
  }
  return batches; // newest first
}