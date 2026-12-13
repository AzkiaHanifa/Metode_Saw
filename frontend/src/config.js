// Semua permintaan lewat origin yang sama (proxy Vite / reverse proxy produksi),
// sehingga cookie session tidak perlu dikirim lintas situs.
export const API_URL = import.meta.env.VITE_API_URL || '/api/prodeo';
export const AUTH_URL = import.meta.env.VITE_AUTH_URL || '/api/auth';
export const WHATSAPP_NUMBER = import.meta.env.VITE_WHATSAPP_NUMBER || '6281121111522';
export const WHATSAPP_DEFAULT_TEXT =
  'Halo Admin PTSP PA Kota Cimahi, saya ingin bertanya mengenai layanan Prodeo.';

export const whatsappUrl = (text = WHATSAPP_DEFAULT_TEXT) =>
  `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;

export const whatsappPemohonUrl = (nomorHp, namaPemohon = '', status = '') => {
  let digits = String(nomorHp || '').replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) digits = `62${digits.slice(1)}`;
  else if (digits.startsWith('8')) digits = `62${digits}`;

  const sapaan = namaPemohon ? `Bapak/Ibu ${namaPemohon}` : 'Pemohon';
  const infoStatus = status ? ` dengan status hasil "${status}"` : '';
  const pesan = `Halo ${sapaan}, kami dari Admin PTSP Pengadilan Agama Kota Cimahi menginformasikan hasil layanan Prodeo Anda${infoStatus}.`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(pesan)}`;
};

// Dokumen hanya tersedia lewat endpoint ber-otorisasi, bukan URL statis.
export const fotoUrl = (id) => `${API_URL}/pemohon/${id}/foto`;
export const sktmUrl = (id) => `${API_URL}/pemohon/${id}/foto?jenis=sktm`;

export const rupiah = (value) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

export const tanggalWaktu = (value) => {
  if (!value) return '-';
  const date = new Date(String(value).replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
};

export const tanggal = (value) => {
  if (!value) return '-';
  const date = new Date(String(value).replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('id-ID', { dateStyle: 'medium' });
};
