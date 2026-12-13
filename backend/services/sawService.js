/**
 * Service perhitungan Simple Additive Weighting (SAW).
 *
 * Algoritma dipertahankan dari implementasi sebelumnya:
 * 1. Matriks Keputusan (X)
 * 2. Matriks Normalisasi (R)
 * 3. Nilai Preferensi (V = Σ w × r)
 * 4. Perangkingan
 *
 * Aturan konversi:
 * - Nilai boolean dikonversi ke angka SAW: true = 2, false = 1.
 * - Penghasilan 0 dikonversi menjadi minimal 1 sebelum normalisasi cost.
 * - Kriteria inti C1–C5 memakai data pemohon. Kriteria tambahan memakai
 *   nilai penilaian manual (default 1).
 */

const round = (value, digits = 4) => {
  const factor = 10 ** digits;
  return Math.round((Number(value) + Number.EPSILON) * factor) / factor;
};

const booleanToScore = (value) => {
  if (value === true || value === 1 || value === '1' || value === 'true') return 2;
  return 1;
};

const positiveOrOne = (value) => {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 1;
  return num;
};

const labelRekomendasi = (nilaiV) => {
  if (nilaiV >= 0.75) return 'Sangat Layak';
  if (nilaiV >= 0.5) return 'Layak';
  return 'Kurang Layak';
};

/**
 * Ambil nilai mentah untuk satu kriteria.
 * Kriteria inti memakai aturan lama, tanpa perubahan.
 */
function nilaiMentah(kriteria, pemohon, penilaianMap) {
  switch (kriteria.kode) {
    case 'C1':
      return positiveOrOne(pemohon.penghasilan);
    case 'C2':
      return booleanToScore(pemohon.punya_kartu_bansos);
    case 'C3':
      return positiveOrOne(pemohon.jumlah_tanggungan);
    case 'C4':
      return positiveOrOne(pemohon.nilai_skor_pekerjaan);
    case 'C5':
      return booleanToScore(pemohon.dokumen_lengkap);
    default: {
      const manual = penilaianMap?.[pemohon.id]?.[kriteria.kode];
      return positiveOrOne(manual);
    }
  }
}

function urutKriteria(kriteria) {
  return [...kriteria].sort(
    (a, b) =>
      Number(a.urutan || 0) - Number(b.urutan || 0) || String(a.kode).localeCompare(String(b.kode))
  );
}

function hitungSAW(kriteria, pemohonList, penilaianMap = {}) {
  const daftarKriteria = urutKriteria(kriteria);
  const kodeList = daftarKriteria.map((k) => k.kode);
  const totalBobot = round(
    daftarKriteria.reduce((sum, k) => sum + Number(k.bobot), 0),
    2
  );

  if (pemohonList.length === 0 || daftarKriteria.length === 0) {
    return {
      kriteria: daftarKriteria,
      total_bobot: totalBobot,
      data_mentah: pemohonList,
      matriks_x: [],
      batas: {},
      matriks_r: [],
      nilai_preferensi: [],
      hasil_perangkingan: [],
    };
  }

  // 1. Matriks Keputusan (X)
  const matriksX = pemohonList.map((p) => {
    const nilai = {};
    kodeList.forEach((kode, index) => {
      nilai[kode] = round(nilaiMentah(daftarKriteria[index], p, penilaianMap), 2);
    });
    return {
      id: p.id,
      nama_pemohon: p.nama_pemohon,
      nik_atau_perkara: p.nik_atau_perkara,
      nomor_hp: p.nomor_hp || '',
      nilai,
    };
  });

  // 2. Nilai min (cost) dan max (benefit) tiap kriteria
  const batas = {};
  daftarKriteria.forEach((k) => {
    const kolom = matriksX.map((row) => row.nilai[k.kode]);
    batas[k.kode] = {
      atribut: k.atribut,
      min: Math.min(...kolom),
      max: Math.max(...kolom),
    };
  });

  // 3. Matriks Normalisasi (R)
  const matriksR = matriksX.map((row) => {
    const nilai = {};
    daftarKriteria.forEach((k) => {
      const x = row.nilai[k.kode];
      const { min, max } = batas[k.kode];
      if (k.atribut === 'cost') {
        nilai[k.kode] = min > 0 && x > 0 ? round(min / x, 4) : 0;
      } else {
        nilai[k.kode] = max > 0 ? round(x / max, 4) : 0;
      }
    });
    return {
      id: row.id,
      nama_pemohon: row.nama_pemohon,
      nik_atau_perkara: row.nik_atau_perkara,
      nomor_hp: row.nomor_hp,
      nilai,
    };
  });

  // 4. Nilai preferensi V = Σ (bobot × r)
  const nilaiPreferensi = matriksR.map((row) => {
    const nilaiV = daftarKriteria.reduce(
      (sum, k) => sum + Number(k.bobot) * row.nilai[k.kode],
      0
    );
    return {
      id: row.id,
      nama_pemohon: row.nama_pemohon,
      nik_atau_perkara: row.nik_atau_perkara,
      nomor_hp: row.nomor_hp,
      nilai_v: round(nilaiV, 4),
    };
  });

  // 5. Perangkingan dari V tertinggi ke terendah
  const hasilPerangkingan = [...nilaiPreferensi]
    .sort((a, b) => b.nilai_v - a.nilai_v || a.id - b.id)
    .map((item, index) => ({
      peringkat: index + 1,
      ...item,
      label: labelRekomendasi(item.nilai_v),
    }));

  return {
    kriteria: daftarKriteria,
    total_bobot: totalBobot,
    data_mentah: pemohonList,
    matriks_x: matriksX,
    batas,
    matriks_r: matriksR,
    nilai_preferensi: nilaiPreferensi,
    hasil_perangkingan: hasilPerangkingan,
  };
}

module.exports = {
  hitungSAW,
  booleanToScore,
  positiveOrOne,
  labelRekomendasi,
  round,
  urutKriteria,
};
