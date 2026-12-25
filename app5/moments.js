// Sample days in the field, spread across Prayagraj. [hour, minute, tag, caterer, note, lat, lng]
const DAYS = {
  full: [[10, 40, 'call', '', 'Called 14 leads, 3 want a visit', 25.4546, 81.8340], [11, 55, 'meet', 'YP-L0002', 'Owner agreed, dates by Monday', 25.3930, 81.8710], [13, 35, 'visit', '', 'Checked space for the canopy', 25.4010, 81.8930], [15, 10, 'meet', 'YP-L0003', 'Wants to see one event first', 25.4320, 81.9312], [16, 50, 'stock', '', 'Dropped 2 cartons and the canopy', 25.4640, 81.8530]],
  good: [[11, 5, 'meet', 'YP-L0005', 'Asked for a call next week', 25.5105, 81.8660], [12, 45, 'meet', 'YP-L0001', '', 25.4480, 81.8610], [14, 30, 'travel', '', '', 25.4190, 81.8800], [15, 40, 'visit', '', 'Two gardens on the Naini road', 25.3860, 81.8620], [17, 15, 'call', '', 'Follow-up calls', 25.4546, 81.8340]],
  thin: [[12, 20, 'meet', 'YP-L0004', 'Not available, left a card', 25.2948, 81.9521], [15, 45, 'call', '', '', 25.4300, 81.8450]],
  rushed: [[17, 2, 'meet', 'YP-L0006', '', 25.6010, 81.8510], [17, 9, 'visit', '', '', 25.6014, 81.8522], [17, 21, 'call', '', '', 25.6006, 81.8501], [17, 34, 'other', '', '', 25.6012, 81.8515]],
};
const PLAN = { ravi: { 1: 'full', 2: 'good', 3: 'thin', 5: 'good', 6: 'full' }, neha: { 1: 'thin', 2: 'rushed', 4: 'full', 5: 'good' } };
export function sampleMoments(back, photo) {
  const out = {}, now = Date.now();
  for (const [acc, days] of Object.entries(PLAN)) for (const [n, kind] of Object.entries(days)) DAYS[kind].forEach(([h, m, tag, leadId, note, lat, lng], i) => {
    const date = back(+n), [y, mo, d] = date.split('-').map(Number), at = new Date(y, mo - 1, d, h, m).getTime(); if (at > now) return;
    out[`${acc}${n}${i}`] = { acc, date, at, tag, leadId, note, photo: { ...photo(i), at, taken: at, lat, lng, src: 'phone', acc: 12 } };
  });
  return out;
}
