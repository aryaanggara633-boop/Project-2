export const formatRupiah = (value: number | string | null | undefined): string => {
  const n = Number(value ?? 0);
  return `Rp ${n.toLocaleString('id-ID', { maximumFractionDigits: 0 })}`;
};

export const BULAN_LIST = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export const formatTanggal = (iso: string): string => {
  const d = new Date(`${iso}T00:00:00`);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
};

export const formatTanggalPanjang = (iso: string): string => {
  const d = new Date(`${iso}T00:00:00`);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
};

export const formatJam = (t: string | null | undefined): string => {
  if (!t) return '';
  return t.slice(0, 5);
};

export const pad2 = (n: number) => String(n).padStart(2, '0');

export const monthYearLabel = (month: number, year: number) =>
  `${BULAN_LIST[month - 1]} ${year}`;
