// Server-only: locked chapter text must never reach a client bundle.
// shortcut: dummy classes written in-house while Houpu's content is unknown;
// replace this file (or move it to D1) when real material arrives.

import type { Lang } from "../i18n";
import { CLASSES_EN } from "./catalog.en.server";

export type ClassCategory = "resume" | "interview" | "technical" | "workplace";

export type Chapter = {
  title: string;
  body: string;
  points: [string, string, string];
  videoUrl: string | null;
};

export type CareerClass = {
  id: string;
  title: string;
  category: ClassCategory;
  minutes: number;
  chapters: Chapter[];
};

/** The one place the lock rule lives. */
export const FREE_CHAPTERS = 2;

export const isChapterOpen = (n: number, signedIn: boolean) =>
  signedIn || n <= FREE_CHAPTERS;

const ch = (
  title: string,
  body: string,
  points: [string, string, string],
): Chapter => ({ title, body, points, videoUrl: null });

const course = (
  id: string,
  title: string,
  category: ClassCategory,
  chapters: Chapter[],
): CareerClass => ({
  id,
  title,
  category,
  minutes: chapters.length * 6,
  chapters,
});

export const CLASSES: CareerClass[] = [
  course(
    "cv-yang-dibaca-recruiter",
    "CV yang benar-benar dibaca recruiter",
    "resume",
    [
      ch(
        "Kenapa CV sering ditolak",
        "Recruiter biasanya hanya melihat sebuah CV selama beberapa detik. CV yang panjang, berantakan, atau tidak sesuai lowongan langsung disisihkan sebelum isinya dibaca.",
        [
          "Recruiter memindai, bukan membaca",
          "Kesan pertama ditentukan oleh tata letak",
          "CV umum kalah dari CV yang disesuaikan",
        ],
      ),
      ch(
        "Struktur CV yang rapi",
        "Urutan yang jelas memudahkan recruiter menemukan informasi penting. Mulailah dengan data diri, ringkasan, pengalaman, pendidikan, lalu keahlian.",
        [
          "Gunakan satu kolom yang mudah dibaca",
          "Judul bagian harus konsisten",
          "Usahakan satu sampai dua halaman",
        ],
      ),
      ch(
        "Menulis ringkasan profil",
        "Ringkasan profil adalah dua sampai tiga kalimat di bagian atas CV. Tulis siapa Anda, keahlian utama, dan posisi yang Anda incar.",
        [
          "Maksimal tiga kalimat",
          "Sebutkan posisi yang dituju",
          "Hindari kata klise seperti pekerja keras",
        ],
      ),
      ch(
        "Pengalaman kerja",
        "Tulis pengalaman dari yang terbaru. Untuk setiap posisi, tonjolkan hasil kerja, bukan sekadar daftar tugas harian.",
        [
          "Awali poin dengan kata kerja",
          "Sertakan angka bila ada",
          "Magang dan organisasi juga dihitung",
        ],
      ),
      ch(
        "Pendidikan dan sertifikat",
        "Cantumkan jenjang, jurusan, institusi, dan tahun lulus. Sertifikat yang relevan dengan lowongan bisa menjadi nilai tambah, terutama untuk lulusan baru.",
        [
          "Tulis IPK hanya jika baik",
          "Pilih sertifikat yang relevan",
          "Sertakan tahun terbit sertifikat",
        ],
      ),
      ch(
        "Menulis keahlian",
        "Pisahkan keahlian teknis dan keahlian umum. Tulis hanya keahlian yang benar-benar bisa Anda buktikan saat wawancara.",
        [
          "Gunakan istilah dari lowongan",
          "Sertakan tingkat kemahiran",
          "Jangan menulis keahlian yang tidak dikuasai",
        ],
      ),
      ch(
        "Menyesuaikan CV per lowongan",
        "Baca deskripsi lowongan dan tandai kata kunci yang penting. Sesuaikan ringkasan dan urutan pengalaman agar kata kunci itu terlihat jelas.",
        [
          "Satu lowongan, satu versi CV",
          "Ambil kata kunci dari persyaratan",
          "Simpan versi CV agar mudah dilacak",
        ],
      ),
      ch(
        "Cek akhir sebelum kirim",
        "Sebelum mengirim, periksa ejaan, format tanggal, dan kontak. Minta teman membaca CV Anda untuk menangkap kesalahan yang terlewat.",
        [
          "Periksa nomor telepon dan email",
          "Simpan sebagai PDF",
          "Beri nama file yang jelas",
        ],
      ),
    ],
  ),
  course("surat-lamaran", "Surat lamaran yang singkat dan kuat", "resume", [
    ch(
      "Fungsi surat lamaran",
      "Surat lamaran menjelaskan alasan Anda melamar dan mengapa Anda cocok. Surat ini melengkapi CV, bukan mengulanginya.",
      [
        "Fokus pada alasan dan kecocokan",
        "Jangan menyalin isi CV",
        "Satu halaman sudah cukup",
      ],
    ),
    ch(
      "Pembuka yang menarik",
      "Kalimat pertama harus langsung menyebut posisi yang dilamar dan satu hal yang membuat Anda menonjol.",
      [
        "Sebut posisi secara spesifik",
        "Hindari pembuka yang terlalu umum",
        "Tunjukkan antusiasme secukupnya",
      ],
    ),
    ch(
      "Isi yang relevan",
      "Pilih dua atau tiga pengalaman yang paling sesuai dengan kebutuhan lowongan. Jelaskan singkat apa yang Anda lakukan dan hasilnya.",
      [
        "Hubungkan pengalaman dengan lowongan",
        "Sertakan contoh nyata",
        "Paragraf pendek lebih mudah dibaca",
      ],
    ),
    ch(
      "Mengenal perusahaan",
      "Tunjukkan bahwa Anda tahu sedikit tentang perusahaan, misalnya produknya atau nilai yang mereka pegang.",
      [
        "Riset singkat sebelum menulis",
        "Sebut satu hal yang spesifik",
        "Jangan memuji berlebihan",
      ],
    ),
    ch(
      "Penutup dan ajakan",
      "Tutup dengan ucapan terima kasih dan kesediaan untuk wawancara. Sertakan kontak yang mudah dihubungi.",
      [
        "Ucapkan terima kasih",
        "Nyatakan kesediaan wawancara",
        "Cantumkan kontak",
      ],
    ),
    ch(
      "Kesalahan yang sering terjadi",
      "Surat yang terlalu panjang, salah nama perusahaan, atau penuh salah ketik membuat kesan buruk.",
      [
        "Periksa nama perusahaan",
        "Jaga panjang surat",
        "Baca ulang sebelum kirim",
      ],
    ),
  ]),
  course(
    "profil-linkedin",
    "Profil LinkedIn yang dilirik recruiter",
    "resume",
    [
      ch(
        "Foto dan headline",
        "Foto yang jelas dan headline yang spesifik membuat profil mudah dikenali. Headline sebaiknya menyebut peran dan keahlian utama.",
        [
          "Foto wajah dengan latar polos",
          "Headline lebih dari sekadar jabatan",
          "Gunakan kata kunci bidang Anda",
        ],
      ),
      ch(
        "Bagian tentang",
        "Bagian tentang adalah cerita singkat karier Anda. Tulis dengan bahasa yang hangat namun tetap profesional.",
        [
          "Tiga sampai lima kalimat",
          "Sebutkan minat karier",
          "Akhiri dengan cara menghubungi Anda",
        ],
      ),
      ch(
        "Pengalaman dan pencapaian",
        "Isi pengalaman seperti di CV, dengan poin pencapaian. Lampirkan contoh karya bila ada.",
        [
          "Konsisten dengan CV",
          "Tambahkan tautan karya",
          "Perbarui secara berkala",
        ],
      ),
      ch(
        "Keahlian dan rekomendasi",
        "Pilih keahlian yang paling relevan dan minta rekomendasi dari atasan atau rekan kerja.",
        [
          "Pilih keahlian utama",
          "Minta rekomendasi yang spesifik",
          "Balas dengan merekomendasikan juga",
        ],
      ),
      ch(
        "Membangun jaringan",
        "Terhubung dengan rekan, alumni, dan orang di bidang yang Anda minati. Kirim pesan perkenalan singkat saat terhubung.",
        [
          "Mulai dari orang yang dikenal",
          "Sertakan pesan saat terhubung",
          "Jaga jaringan tetap relevan",
        ],
      ),
      ch(
        "Aktif dengan sopan",
        "Berkomentar dan berbagi tulisan yang bermanfaat membuat profil Anda lebih terlihat.",
        [
          "Bagikan hal yang Anda pelajari",
          "Berkomentar dengan sopan",
          "Konsisten lebih penting dari sering",
        ],
      ),
      ch(
        "Mode terbuka untuk bekerja",
        "Fitur terbuka untuk bekerja memberi tahu recruiter bahwa Anda sedang mencari pekerjaan. Atur posisi dan lokasi yang diinginkan.",
        [
          "Isi posisi yang dicari",
          "Atur lokasi dan tipe kerja",
          "Pilih siapa yang bisa melihat",
        ],
      ),
    ],
  ),
  course(
    "wawancara-pertama",
    "Wawancara kerja pertama, langkah demi langkah",
    "interview",
    [
      ch(
        "Riset perusahaan",
        "Pelajari produk, layanan, dan berita terbaru perusahaan. Pengetahuan ini membantu Anda menjawab dan bertanya dengan tepat.",
        [
          "Baca situs resmi perusahaan",
          "Cari berita terbaru",
          "Pahami posisi yang dilamar",
        ],
      ),
      ch(
        "Pertanyaan yang sering muncul",
        "Sebagian besar wawancara menanyakan hal serupa, seperti alasan melamar dan kelebihan Anda. Siapkan jawaban singkat untuk masing-masing.",
        [
          "Latih jawaban dengan suara keras",
          "Jawaban satu sampai dua menit",
          "Siapkan contoh nyata",
        ],
      ),
      ch(
        "Metode STAR",
        "STAR adalah cara menjawab dengan urutan situasi, tugas, aksi, dan hasil. Metode ini membuat cerita Anda jelas dan terukur.",
        [
          "Situasi dan tugas secara singkat",
          "Fokus pada aksi Anda",
          "Akhiri dengan hasil",
        ],
      ),
      ch(
        "Ceritakan tentang diri Anda",
        "Jawab dengan ringkas: latar belakang, pengalaman yang relevan, dan alasan tertarik pada posisi ini.",
        [
          "Bukan riwayat hidup lengkap",
          "Hubungkan dengan posisi",
          "Sekitar satu menit",
        ],
      ),
      ch(
        "Kelebihan dan kekurangan",
        "Sebut kelebihan yang relevan dengan contoh. Untuk kekurangan, pilih yang nyata dan jelaskan upaya perbaikannya.",
        [
          "Kelebihan disertai bukti",
          "Kekurangan yang jujur",
          "Tunjukkan langkah perbaikan",
        ],
      ),
      ch(
        "Penampilan dan ketepatan waktu",
        "Datang lebih awal dan berpakaian sesuai budaya perusahaan. Persiapan kecil ini menunjukkan keseriusan Anda.",
        [
          "Datang sepuluh menit lebih awal",
          "Pakaian rapi dan sesuai",
          "Bawa salinan CV",
        ],
      ),
      ch(
        "Bahasa tubuh",
        "Kontak mata, postur tegak, dan senyum ramah membantu Anda terlihat percaya diri.",
        ["Jaga kontak mata", "Duduk tegak", "Hindari gerakan gelisah"],
      ),
      ch(
        "Menjawab pertanyaan sulit",
        "Jika tidak tahu jawabannya, akui dengan jujur dan jelaskan bagaimana Anda akan mencari tahu.",
        [
          "Tenang dan ambil jeda",
          "Jujur jika tidak tahu",
          "Tunjukkan cara berpikir",
        ],
      ),
      ch(
        "Pertanyaan untuk pewawancara",
        "Siapkan dua atau tiga pertanyaan tentang pekerjaan atau tim. Ini menunjukkan minat yang sungguh-sungguh.",
        [
          "Tanyakan tentang tim",
          "Tanyakan tantangan posisi",
          "Hindari bertanya gaji di awal",
        ],
      ),
      ch(
        "Follow-up setelah wawancara",
        "Kirim pesan terima kasih singkat dalam satu hari setelah wawancara. Sebut satu hal yang Anda ingat dari percakapan.",
        ["Kirim dalam 24 jam", "Singkat dan sopan", "Tegaskan minat Anda"],
      ),
    ],
  ),
  course("wawancara-online", "Wawancara online tanpa grogi", "interview", [
    ch(
      "Menyiapkan perangkat",
      "Uji kamera, mikrofon, dan aplikasi video sehari sebelumnya. Pastikan baterai penuh dan aplikasi sudah diperbarui.",
      [
        "Uji perangkat lebih awal",
        "Perbarui aplikasi",
        "Siapkan cadangan perangkat",
      ],
    ),
    ch(
      "Koneksi internet",
      "Koneksi yang stabil sangat penting. Siapkan paket data cadangan jika jaringan rumah bermasalah.",
      [
        "Cek kecepatan internet",
        "Siapkan hotspot cadangan",
        "Tutup aplikasi yang tidak perlu",
      ],
    ),
    ch(
      "Latar dan pencahayaan",
      "Pilih tempat yang tenang dengan latar rapi. Cahaya sebaiknya datang dari depan, bukan dari belakang.",
      ["Latar polos dan rapi", "Cahaya dari depan", "Kamera sejajar mata"],
    ),
    ch(
      "Berbicara di depan kamera",
      "Lihat ke kamera saat berbicara agar terasa seperti kontak mata. Bicara sedikit lebih pelan dari biasanya.",
      [
        "Lihat ke kamera",
        "Bicara jelas dan pelan",
        "Beri jeda saat bergantian bicara",
      ],
    ),
    ch(
      "Saat ada gangguan",
      "Jika koneksi putus atau ada suara bising, tetap tenang dan beri tahu pewawancara.",
      [
        "Tetap tenang",
        "Beri tahu dengan sopan",
        "Siapkan nomor telepon cadangan",
      ],
    ),
    ch(
      "Menutup wawancara online",
      "Ucapkan terima kasih, tanyakan langkah selanjutnya, dan tunggu pewawancara mengakhiri panggilan.",
      [
        "Ucapkan terima kasih",
        "Tanyakan langkah berikutnya",
        "Jangan keluar lebih dulu",
      ],
    ),
  ]),
  course("negosiasi-gaji", "Negosiasi gaji untuk pemula", "interview", [
    ch(
      "Riset kisaran gaji",
      "Cari tahu kisaran gaji untuk posisi dan kota yang sama. Informasi ini menjadi dasar negosiasi Anda.",
      [
        "Bandingkan beberapa sumber",
        "Perhatikan kota dan pengalaman",
        "Catat kisaran, bukan satu angka",
      ],
    ),
    ch(
      "Menentukan angka",
      "Tentukan angka ideal dan batas minimum yang masih bisa Anda terima sebelum negosiasi dimulai.",
      [
        "Tetapkan angka ideal",
        "Tetapkan batas minimum",
        "Hitung kebutuhan bulanan",
      ],
    ),
    ch(
      "Kapan membahas gaji",
      "Biarkan perusahaan membuka pembicaraan soal gaji. Jika ditanya lebih awal, sebutkan kisaran yang masuk akal.",
      ["Tunggu waktu yang tepat", "Sebut kisaran", "Tetap fleksibel"],
    ),
    ch(
      "Menanggapi tawaran",
      "Ucapkan terima kasih atas tawaran dan minta waktu untuk mempertimbangkannya bila perlu.",
      [
        "Jangan langsung menolak",
        "Minta waktu bila perlu",
        "Tanyakan rincian tunjangan",
      ],
    ),
    ch(
      "Lebih dari sekadar gaji",
      "Tunjangan, jam kerja, dan kesempatan belajar juga bisa dinegosiasikan.",
      [
        "Pertimbangkan tunjangan",
        "Tanyakan pelatihan",
        "Pertimbangkan fleksibilitas kerja",
      ],
    ),
    ch(
      "Menjaga hubungan baik",
      "Negosiasi yang sopan tidak merusak hubungan. Apa pun hasilnya, tutup dengan sikap positif.",
      ["Tetap sopan", "Fokus pada nilai Anda", "Tutup dengan positif"],
    ),
  ]),
  course("excel-kantor", "Excel untuk kerja kantor sehari-hari", "technical", [
    ch(
      "Mengenal antarmuka",
      "Kenali sel, baris, kolom, dan lembar kerja. Pahami juga pita menu tempat semua perintah berada.",
      [
        "Sel adalah pertemuan baris dan kolom",
        "Satu file bisa berisi banyak lembar",
        "Pita menu berisi semua perintah",
      ],
    ),
    ch(
      "Input dan format data",
      "Masukkan data dengan rapi dan gunakan format yang sesuai, seperti tanggal, angka, dan mata uang.",
      [
        "Satu jenis data per kolom",
        "Gunakan format tanggal yang konsisten",
        "Format mata uang untuk nilai rupiah",
      ],
    ),
    ch(
      "Rumus dasar",
      "Semua rumus diawali tanda sama dengan. Gunakan alamat sel agar hasil ikut berubah ketika data diperbarui.",
      [
        "Rumus diawali tanda sama dengan",
        "Gunakan alamat sel",
        "Periksa hasil dengan contoh kecil",
      ],
    ),
    ch(
      "SUM, AVERAGE, dan COUNT",
      "Fungsi ini paling sering dipakai untuk menjumlah, merata-ratakan, dan menghitung data.",
      [
        "SUM untuk menjumlah",
        "AVERAGE untuk rata-rata",
        "COUNT untuk menghitung sel berisi angka",
      ],
    ),
    ch(
      "Fungsi IF",
      "IF memberi hasil berbeda berdasarkan kondisi, misalnya menandai target tercapai atau belum.",
      [
        "Format: IF(kondisi; benar; salah)",
        "Bisa digabung dengan AND dan OR",
        "Uji dengan beberapa contoh",
      ],
    ),
    ch(
      "VLOOKUP dan XLOOKUP",
      "Fungsi pencarian mengambil data dari tabel lain berdasarkan kunci yang sama.",
      [
        "Kunci harus unik",
        "XLOOKUP lebih fleksibel",
        "Tangani data yang tidak ditemukan",
      ],
    ),
    ch(
      "Sort dan filter",
      "Urutkan dan saring data untuk menemukan informasi dengan cepat tanpa mengubah isi tabel.",
      [
        "Pilih seluruh tabel sebelum mengurutkan",
        "Filter untuk melihat sebagian data",
        "Hapus filter setelah selesai",
      ],
    ),
    ch(
      "Format sebagai tabel",
      "Mengubah rentang data menjadi tabel membuat rumus, filter, dan format lebih mudah dikelola.",
      [
        "Tabel otomatis meluas",
        "Header selalu terlihat",
        "Nama tabel memudahkan rumus",
      ],
    ),
    ch(
      "Pivot table",
      "Pivot table merangkum data besar menjadi laporan ringkas hanya dengan beberapa klik.",
      [
        "Data harus berupa tabel rapi",
        "Seret kolom ke baris dan nilai",
        "Perbarui saat data berubah",
      ],
    ),
    ch(
      "Membuat grafik",
      "Grafik membantu orang lain memahami data dengan cepat. Pilih jenis grafik yang sesuai dengan pesannya.",
      [
        "Batang untuk perbandingan",
        "Garis untuk tren",
        "Beri judul yang jelas",
      ],
    ),
    ch(
      "Conditional formatting",
      "Pewarnaan otomatis menyorot data penting, misalnya nilai di bawah target.",
      [
        "Sorot nilai di luar batas",
        "Gunakan warna secukupnya",
        "Pastikan tetap mudah dibaca",
      ],
    ),
    ch(
      "Mencetak dan berbagi",
      "Atur area cetak, orientasi, dan judul berulang sebelum mencetak atau mengirim file.",
      [
        "Atur area cetak",
        "Gunakan pratinjau cetak",
        "Simpan sebagai PDF bila perlu",
      ],
    ),
  ]),
  course("google-workspace", "Google Workspace untuk kerja tim", "technical", [
    ch(
      "Mengelola Google Drive",
      "Simpan file dalam folder yang terstruktur agar mudah ditemukan oleh tim.",
      [
        "Buat struktur folder yang jelas",
        "Beri nama file yang konsisten",
        "Hapus file yang tidak dipakai",
      ],
    ),
    ch(
      "Berbagi dan hak akses",
      "Atur siapa yang bisa melihat, berkomentar, atau mengedit setiap file.",
      [
        "Beri akses sesuai kebutuhan",
        "Periksa akses tautan",
        "Cabut akses yang tidak perlu",
      ],
    ),
    ch(
      "Google Docs bersama",
      "Beberapa orang bisa menulis di dokumen yang sama secara bersamaan.",
      [
        "Gunakan judul untuk struktur",
        "Lihat riwayat versi",
        "Gunakan mode saran",
      ],
    ),
    ch(
      "Komentar dan saran",
      "Komentar dan mode saran memudahkan diskusi tanpa mengubah isi dokumen secara langsung.",
      [
        "Tandai orang dengan @",
        "Selesaikan komentar yang beres",
        "Gunakan saran untuk perubahan",
      ],
    ),
    ch(
      "Google Sheets untuk tim",
      "Gunakan Sheets untuk daftar tugas, anggaran, atau data bersama.",
      [
        "Bekukan baris judul",
        "Gunakan validasi data",
        "Lindungi rentang penting",
      ],
    ),
    ch(
      "Google Calendar",
      "Jadwalkan rapat, undang peserta, dan lampirkan agenda dalam satu undangan.",
      ["Cek jadwal peserta", "Lampirkan agenda", "Atur pengingat"],
    ),
    ch(
      "Google Meet",
      "Rapat online bisa dimulai langsung dari kalender. Gunakan fitur berbagi layar untuk presentasi.",
      [
        "Masuk tepat waktu",
        "Matikan mikrofon saat tidak bicara",
        "Bagikan layar yang perlu saja",
      ],
    ),
    ch(
      "Kebiasaan kerja tim yang rapi",
      "Kebiasaan kecil seperti penamaan file dan pembaruan status membuat kerja tim lebih lancar.",
      [
        "Sepakati aturan penamaan",
        "Perbarui status pekerjaan",
        "Dokumentasikan keputusan",
      ],
    ),
  ]),
  course("presentasi-slide", "Dasar presentasi dengan slide", "technical", [
    ch(
      "Merencanakan pesan",
      "Tentukan satu pesan utama sebelum membuat slide. Semua isi presentasi harus mendukung pesan itu.",
      ["Satu pesan utama", "Kenali audiens", "Tentukan tujuan presentasi"],
    ),
    ch(
      "Struktur presentasi",
      "Gunakan alur pembuka, isi, dan penutup agar audiens mudah mengikuti.",
      [
        "Pembuka yang menarik perhatian",
        "Isi dengan tiga poin utama",
        "Penutup dengan kesimpulan",
      ],
    ),
    ch(
      "Desain slide sederhana",
      "Slide yang bersih lebih mudah dipahami. Gunakan sedikit teks dan ukuran huruf yang besar.",
      ["Satu ide per slide", "Huruf besar dan jelas", "Warna yang konsisten"],
    ),
    ch(
      "Menggunakan gambar dan grafik",
      "Gambar dan grafik membantu menjelaskan data atau ide dengan cepat.",
      [
        "Pilih gambar yang relevan",
        "Sederhanakan grafik",
        "Sebutkan sumber data",
      ],
    ),
    ch(
      "Latihan berbicara",
      "Berlatihlah beberapa kali dengan suara keras dan perhatikan waktu.",
      [
        "Latihan dengan timer",
        "Rekam dan dengarkan ulang",
        "Kenali transisi antar slide",
      ],
    ),
    ch(
      "Menghadapi pertanyaan",
      "Dengarkan pertanyaan sampai selesai, lalu jawab dengan singkat dan jujur.",
      [
        "Dengarkan dengan saksama",
        "Ulangi pertanyaan bila perlu",
        "Jujur jika belum tahu",
      ],
    ),
    ch(
      "Presentasi online",
      "Saat presentasi online, pastikan layar yang dibagikan sudah benar dan notifikasi dimatikan.",
      [
        "Matikan notifikasi",
        "Bagikan jendela yang tepat",
        "Sesekali cek audiens",
      ],
    ),
  ]),
  course("minggu-pertama", "Minggu pertama di kantor baru", "workplace", [
    ch(
      "Persiapan sebelum hari pertama",
      "Pastikan Anda tahu jam masuk, lokasi, dan dokumen yang perlu dibawa.",
      [
        "Konfirmasi jadwal dan lokasi",
        "Siapkan dokumen",
        "Rencanakan perjalanan",
      ],
    ),
    ch(
      "Hari pertama",
      "Perkenalkan diri dengan ramah dan catat nama rekan kerja yang Anda temui.",
      ["Datang lebih awal", "Perkenalkan diri", "Catat nama dan peran"],
    ),
    ch(
      "Memahami peran",
      "Tanyakan kepada atasan apa yang diharapkan dari Anda dalam bulan pertama.",
      ["Tanyakan target awal", "Pahami cara kerja tim", "Catat prioritas"],
    ),
    ch(
      "Belajar budaya kerja",
      "Amati cara tim berkomunikasi, mengambil keputusan, dan mengatur waktu.",
      ["Amati sebelum menilai", "Ikuti kebiasaan tim", "Tanyakan jika ragu"],
    ),
    ch(
      "Bertanya dengan tepat",
      "Bertanya itu wajar. Kumpulkan beberapa pertanyaan sekaligus agar tidak mengganggu rekan terlalu sering.",
      ["Coba cari jawaban dulu", "Kumpulkan pertanyaan", "Catat jawabannya"],
    ),
    ch(
      "Membangun hubungan",
      "Ikut makan siang atau obrolan santai membantu Anda lebih cepat akrab dengan tim.",
      ["Ikuti kegiatan tim", "Bersikap ramah", "Tawarkan bantuan"],
    ),
    ch(
      "Evaluasi minggu pertama",
      "Di akhir minggu, catat hal yang sudah dipelajari dan yang masih perlu diperjelas.",
      [
        "Tulis hal yang dipelajari",
        "Catat pertanyaan terbuka",
        "Diskusikan dengan atasan",
      ],
    ),
  ]),
  course("email-profesional", "Komunikasi email profesional", "workplace", [
    ch(
      "Subjek yang jelas",
      "Subjek email harus menggambarkan isi dan tujuan email dalam beberapa kata.",
      [
        "Singkat dan spesifik",
        "Sebutkan tindakan bila perlu",
        "Hindari subjek kosong",
      ],
    ),
    ch(
      "Salam pembuka",
      "Gunakan salam yang sopan dan sesuai dengan penerima.",
      [
        "Sesuaikan dengan penerima",
        "Sebut nama dengan benar",
        "Hindari salam terlalu santai",
      ],
    ),
    ch(
      "Isi yang ringkas",
      "Sampaikan inti di paragraf pertama. Pisahkan topik yang berbeda dengan paragraf baru.",
      ["Inti di awal", "Paragraf pendek", "Satu email, satu topik"],
    ),
    ch(
      "Nada yang tepat",
      "Tulisan bisa terdengar lebih keras dari maksudnya. Baca ulang untuk memastikan nadanya sopan.",
      [
        "Gunakan kata yang sopan",
        "Hindari huruf kapital semua",
        "Baca ulang sebelum kirim",
      ],
    ),
    ch(
      "Lampiran",
      "Sebut lampiran di isi email dan pastikan file sudah terlampir sebelum dikirim.",
      [
        "Sebut lampiran di isi email",
        "Beri nama file yang jelas",
        "Periksa ukuran file",
      ],
    ),
    ch(
      "Penutup dan tanda tangan",
      "Tutup dengan ucapan terima kasih dan tanda tangan yang berisi nama dan jabatan.",
      ["Ucapkan terima kasih", "Sertakan nama dan jabatan", "Tambahkan kontak"],
    ),
    ch(
      "Membalas dan meneruskan",
      "Gunakan balas semua hanya jika semua penerima perlu tahu. Saat meneruskan, beri konteks singkat.",
      [
        "Pikirkan sebelum balas semua",
        "Beri konteks saat meneruskan",
        "Balas dalam waktu wajar",
      ],
    ),
    ch(
      "Kesalahan yang perlu dihindari",
      "Salah penerima, lupa lampiran, dan salah ketik adalah kesalahan yang paling sering terjadi.",
      ["Periksa penerima", "Periksa lampiran", "Periksa ejaan"],
    ),
  ]),
  course(
    "manajemen-waktu",
    "Manajemen waktu untuk karyawan baru",
    "workplace",
    [
      ch(
        "Mengenali prioritas",
        "Pisahkan tugas yang penting dari yang sekadar mendesak. Kerjakan yang penting lebih dulu.",
        [
          "Penting berbeda dengan mendesak",
          "Tulis tiga prioritas harian",
          "Tanyakan prioritas kepada atasan",
        ],
      ),
      ch(
        "Membuat daftar tugas",
        "Daftar tugas membantu Anda tidak melupakan pekerjaan dan melihat kemajuan.",
        [
          "Tulis tugas yang spesifik",
          "Pecah tugas besar",
          "Coret yang sudah selesai",
        ],
      ),
      ch(
        "Menyusun jadwal harian",
        "Blok waktu untuk pekerjaan yang butuh fokus dan sisakan waktu untuk hal tak terduga.",
        ["Blok waktu fokus", "Sisakan waktu cadangan", "Jadwalkan istirahat"],
      ),
      ch(
        "Mengurangi gangguan",
        "Notifikasi dan obrolan bisa memecah fokus. Atur waktu khusus untuk memeriksa pesan.",
        [
          "Matikan notifikasi saat fokus",
          "Cek pesan pada jam tertentu",
          "Rapikan meja kerja",
        ],
      ),
      ch(
        "Berkata tidak dengan sopan",
        "Jika beban kerja penuh, sampaikan dengan sopan dan tawarkan alternatif waktu.",
        [
          "Jelaskan beban saat ini",
          "Tawarkan waktu lain",
          "Libatkan atasan bila perlu",
        ],
      ),
      ch(
        "Mengelola tenggat",
        "Catat semua tenggat dan beri tahu lebih awal jika ada risiko terlambat.",
        ["Catat semua tenggat", "Mulai lebih awal", "Kabari jika ada kendala"],
      ),
      ch(
        "Rapat yang efektif",
        "Datang dengan persiapan dan catat keputusan serta tindak lanjut di setiap rapat.",
        [
          "Baca agenda sebelum rapat",
          "Catat keputusan",
          "Tindak lanjuti tugas",
        ],
      ),
      ch(
        "Evaluasi mingguan",
        "Luangkan waktu di akhir minggu untuk melihat apa yang berjalan baik dan apa yang perlu diperbaiki.",
        ["Tinjau tugas selesai", "Catat hambatan", "Rencanakan minggu depan"],
      ),
    ],
  ),
];

export const findClass = (id: string) => CLASSES.find((c) => c.id === id);

/** A class with its text in `lang`; the Indonesian text is the source. */
export function inLang(c: CareerClass, lang: Lang): CareerClass {
  if (lang === "id") return c;
  const en = CLASSES_EN[c.id];
  return {
    ...c,
    title: en.title,
    chapters: c.chapters.map((ch, i) => {
      const [title, body, points] = en.chapters[i];
      return { ...ch, title, body, points };
    }),
  };
}
