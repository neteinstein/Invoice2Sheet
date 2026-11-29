// Adds six made-up November invoices next to the scanned one, for the video's Home and History screens.
// Send it to driver.mjs as {"eval": "<this file>"}, then reload the page.
(() => {
  const list = JSON.parse(localStorage.invoices);
  const base = list[0];
  const day = 86400000, now = Date.now();
  const extra = [
    ['Hotel Ribeira', 'FR', 'FR 2026/1187', '2026-11-27', 'K7PQ2RXA-1187', 81.30, 4.88, 86.18, 1.4],
    ['Restaurante O Farol', 'FS', 'FS 2026/09312', '2026-11-26', 'M3TQ8VZD-9312', 37.40, 4.86, 42.26, 2.6],
    ['Táxis Alfama', 'FR', 'FR 2026/0431', '2026-11-24', 'Q9WD4KLE-0431', 13.68, 0.82, 14.50, 4.7],
    ['Papelaria Moderna', 'FS', 'FS 2026/2210', '2026-11-20', 'B2HN6CYU-2210', 22.36, 5.14, 27.50, 8.3],
    ['Combustíveis Sol', 'FS', 'FS 2026/77812', '2026-11-18', 'T5RE1MJP-7781', 52.03, 11.97, 64.00, 10.5],
    ['Café Aurora', 'FS', 'FS 2026/15520', '2026-11-12', 'H8LA3QSN-1552', 8.13, 0.97, 9.10, 16.2],
  ].map(([m, t, n, d, a, b, v, tot, ago], i) => ({ ...base, id: 'seed-' + i, merchantName: m, documentType: t, documentNumber: n,
     issueDate: d, atcud: a, nifEmitente: String(510000000 + i * 1111), taxBase: b, vat: v, total: tot, status: 'SYNCED',
     scannedAtEpochMillis: now - ago * day }));
  list[0].issueDate = '2026-11-28';
  list[0].scannedAtEpochMillis = now - 0.3 * day;
  localStorage.invoices = JSON.stringify([list[0], ...extra]);
  return localStorage.invoices.length;
})()
