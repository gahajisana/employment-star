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
  /** The big word on the class card. */
  cover: string;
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
): Omit<Chapter, "videoUrl"> => ({ title, body, points });

// One YouTube video id per chapter, in chapter order; null means text only.
const VIDEOS: Record<string, (string | null)[]> = {
  "cv-yang-dibaca-recruiter": [
    "IWA88NjNBEs",
    "ujPEb8f8huQ",
    "t3KWY6sFhWQ",
    "3L3yK39m4cQ",
    "eYlfOmM06pQ",
    "lYqA8FamZjQ",
    "Q_rim0W-IEM",
    "srts1sB7lEE",
  ],
  "wawancara-pertama": [
    "Kdr4SWsjLSQ",
    "NpR_AmBRvME",
    "RXCOo71qC7M",
    "9WsRvH1BSJQ",
    "wdLqyvoJd2I",
    "h2R4PMtBXuc",
    "fkBZIbRKpcQ",
    "ZqNorUIgIe8",
    "4Whs8sEeVUU",
    "9Ok-wpP7Fqc",
  ],
  "wawancara-online": [
    "w_oQ6FqMOqY",
    "IKtKzVEGEFI",
    "rGcAM1CNEU0",
    "n1yILT7-8F0",
    null,
    "8-7mOeIM138",
  ],
  "wawancara-bahasa-inggris": [
    "B9UNAiB-wDA",
    "w-LsGZM6WcM",
    "4qdidHXNsuY",
    "2cXmvZRtG0s",
    "1TM45-wUS_Q",
    "Ln_3AVoBRLk",
  ],
  "surat-lamaran": [
    "reKUp084xig",
    "Rd_VPIdWykY",
    "mN_Tcdxu8XI",
    "3etzKSdtvxE",
    "rLJD5F41X0c",
    "xudcyY06PiI",
  ],
  "profil-linkedin": [
    "VyB3Whq00C4",
    "nxvSj6sGb88",
    "KnwbYKyrEk8",
    "usiXK_s5koM",
    "5RDnzdt6RTE",
    "tKZ9h9K47Vw",
    "avYQj66xNrU",
  ],
  "portofolio-pemula": [
    "FLKqDMZXXIE",
    "wMyNU7E7208",
    "k1w-bRtP4xw",
    "RsMxYg7RIe4",
    "KMW2VfbU7NY",
    "vqeUtRJ-a64",
  ],
  "mencari-lowongan": [
    "zhpcgpqWc1Q",
    "a-nEWQTO8-U",
    "IfTr8CsTnuo",
    "CLKSXtSMxjg",
    "5TjtZWOZLs0",
    "kwSrfqiyUUc",
    "O_B1YGIcct0",
  ],
  "negosiasi-gaji": [
    "U9hh-U4ZWNw",
    "BGRQmiTKKg8",
    "wgO15NJMDzo",
    "aYsR6N7O7KQ",
    "RgpPN3u9fjo",
    "nHf_9Mo23M4",
  ],
  psikotes: [
    "7q8sciMbjOQ",
    "NGki6yEhFR8",
    "6Pn1plU04SA",
    "lE5zTDED02Q",
    "7qkqcEJElOE",
    "dZMSxMh3IDg",
    "tYyOjNWKHT4",
  ],
  "excel-kantor": [
    "3M_v9KfKc-E",
    "R98MUWDzr3o",
    "7VWJ_LgVUos",
    "-xZCfup4HzY",
    "xhzQ5_Ao7tc",
    "56cZbhY7lMw",
    "CyydVuLzCTY",
    "bfiye29tBLc",
    "n-Qndvt_gJY",
    "TTqoem2cILU",
    "_SeE2ks3x1Y",
    "e4fSSbCUI6c",
  ],
  "google-workspace": [
    "URmPlcsh6e0",
    "sqsXwTfc5xg",
    "28Aj9q5T-mc",
    "-EY5e5HzcVM",
    "UJec0uYLdw8",
    "uYu8HWlzjxQ",
    "DqhputXWBVU",
    "ZG5NMKtgefY",
  ],
  "presentasi-slide": [
    "1sOgYNgq88E",
    "eKg9KRxcd3M",
    "oN-2kIOnY2Q",
    "jizZKNnx9wA",
    "HfRJg_4Xqkw",
    "xKQ-KO_z9Cs",
    "Vaqfi7Hs7jY",
  ],
  "canva-kerja": [
    "z6G1g8z0dM0",
    "oBYrdtJ2tvM",
    "gSxOuKgVcbQ",
    "72StO_c-BIg",
    "fyyx9Uhk3r4",
    "xOBwAEY9RjI",
    "3xVUsSmVX6g",
  ],
  "keamanan-digital": [
    "pTQ2VcdcObU",
    "RRwJ_4NybXc",
    "splxouWjrPI",
    "X8Lbjjo3Aew",
    "sFhu5HPxucs",
    "WRIIGRM5HtA",
  ],
  "minggu-pertama": [
    "o8LO1LiosdU",
    "1GZRQ4PUA7U",
    "WgR6mUSsEig",
    "9FPvB2TpIwE",
    "I9rUsK3DIA4",
    "rahTOkK84S4",
    "KcTI98JWLwE",
  ],
  "email-profesional": [
    "PDvDkJ9bT5M",
    "S9vWpbaU4Ao",
    "amJZXjxnhTI",
    "D6wRlLh1daA",
    "-smPbWzD4VM",
    "Hwj7atRRzb4",
    "_B9Hej3Bsj0",
    "0i6pagmdFMM",
  ],
  "manajemen-waktu": [
    "QjWxd9jzkAY",
    "ioRzaYbbdsc",
    "Zrs1EjvwRR4",
    "MLaDFi-wKgc",
    "JrX7yT4gNWA",
    "UQjUupkL3AU",
    "SuOXwjW6O9o",
    "3e0IRa6brPg",
  ],
  "kerja-tim": [
    "-efhOLVgEvM",
    "w8tRHXcbNXo",
    "g1hWhzhzgxg",
    "jT6VwYTCTxo",
    "soDpd8A1tcI",
    "8goi3AD4RWo",
    "9_ot7NCGHWE",
  ],
  "feedback-kerja": [
    "82AwRZp1eag",
    "Jrdv34EKlZU",
    "1HbL5nXW6Vg",
    "jRnsF_L9atU",
    "wtl5UrrgU8c",
    "XZ7a9hnWMHg",
  ],
};

/** The big word on each class card: [Indonesian, English]. */
export const COVERS: Record<string, [id: string, en: string]> = {
  "cv-yang-dibaca-recruiter": ["CV", "CV"],
  "surat-lamaran": ["Lamaran", "Letters"],
  "profil-linkedin": ["LinkedIn", "LinkedIn"],
  "portofolio-pemula": ["Portofolio", "Portfolio"],
  "mencari-lowongan": ["Lowongan", "Job hunt"],
  "wawancara-pertama": ["Wawancara", "Interview"],
  "wawancara-online": ["Online", "Online"],
  "negosiasi-gaji": ["Gaji", "Salary"],
  psikotes: ["Psikotes", "Aptitude"],
  "wawancara-bahasa-inggris": ["English", "English"],
  "excel-kantor": ["Excel", "Excel"],
  "google-workspace": ["Workspace", "Workspace"],
  "presentasi-slide": ["Slide", "Slides"],
  "canva-kerja": ["Canva", "Canva"],
  "keamanan-digital": ["Keamanan", "Security"],
  "minggu-pertama": ["Minggu 1", "Week one"],
  "email-profesional": ["Email", "Email"],
  "manajemen-waktu": ["Waktu", "Time"],
  "kerja-tim": ["Tim", "Teamwork"],
  "feedback-kerja": ["Feedback", "Feedback"],
};

const course = (
  id: string,
  title: string,
  category: ClassCategory,
  chapters: Omit<Chapter, "videoUrl">[],
): CareerClass => ({
  id,
  title,
  category,
  cover: COVERS[id][0],
  minutes: chapters.length * 6,
  chapters: chapters.map((c, i) => ({
    ...c,
    videoUrl:
      VIDEOS[id][i] &&
      `https://www.youtube-nocookie.com/embed/${VIDEOS[id][i]}`,
  })),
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
        "Memberi dan meminta rekomendasi",
        "Rekomendasi dari atasan atau rekan kerja membuat keahlian Anda lebih dipercaya. Beri rekomendasi juga untuk mereka.",
        [
          "Pilih orang yang mengenal kerja Anda",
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
    "portofolio-pemula",
    "Portofolio pertama tanpa pengalaman kerja",
    "resume",
    [
      ch(
        "Apa itu portofolio",
        "Portofolio menunjukkan bukti hasil kerja, bukan sekadar klaim di CV. Hampir semua bidang bisa punya portofolio, dari desain hingga administrasi.",
        [
          "Bukti lebih kuat dari klaim",
          "Tidak hanya untuk desainer",
          "Melengkapi CV dan wawancara",
        ],
      ),
      ch(
        "Memilih karya yang ditampilkan",
        "Pilih tiga sampai lima karya terbaik yang paling sesuai dengan posisi yang dituju. Kualitas lebih penting daripada jumlah.",
        [
          "Tiga sampai lima karya",
          "Sesuaikan dengan posisi",
          "Buang karya yang lemah",
        ],
      ),
      ch(
        "Membuat karya tanpa klien",
        "Belum punya pengalaman kerja? Buat proyek sendiri, ikut kegiatan relawan, atau pakai tugas kuliah dan organisasi yang relevan.",
        [
          "Proyek pribadi juga dihitung",
          "Ikut kegiatan relawan",
          "Gunakan tugas kuliah yang relevan",
        ],
      ),
      ch(
        "Menceritakan proses",
        "Untuk setiap karya, jelaskan masalahnya, apa yang Anda lakukan, dan hasilnya. Recruiter ingin melihat cara berpikir Anda.",
        [
          "Masalah, aksi, dan hasil",
          "Sertakan angka bila ada",
          "Tulis dengan singkat",
        ],
      ),
      ch(
        "Tempat menyimpan portofolio",
        "Portofolio bisa berupa PDF, folder Google Drive, atau situs sederhana. Pastikan mudah dibuka dari ponsel.",
        [
          "PDF untuk dikirim lewat email",
          "Pastikan tautan bisa diakses",
          "Cek tampilan di ponsel",
        ],
      ),
      ch(
        "Merawat portofolio",
        "Perbarui portofolio setiap kali ada karya baru dan hapus karya lama yang tidak lagi mewakili kemampuan Anda.",
        [
          "Perbarui secara berkala",
          "Cantumkan tautan di CV",
          "Minta masukan dari orang lain",
        ],
      ),
    ],
  ),
  course("mencari-lowongan", "Strategi mencari lowongan kerja", "resume", [
    ch(
      "Menentukan target",
      "Tentukan posisi, bidang, dan lokasi yang dicari sebelum mulai melamar. Target yang jelas membuat pencarian lebih fokus.",
      [
        "Pilih dua sampai tiga posisi",
        "Tentukan lokasi dan tipe kerja",
        "Sesuaikan dengan keahlian",
      ],
    ),
    ch(
      "Sumber lowongan",
      "Lowongan bisa ditemukan di portal kerja, situs perusahaan, media sosial, bursa kerja, dan info dari kenalan.",
      [
        "Gunakan beberapa sumber",
        "Pantau situs resmi perusahaan",
        "Datangi bursa kerja",
      ],
    ),
    ch(
      "Membaca iklan lowongan",
      "Pisahkan syarat wajib dan syarat tambahan. Anda tetap boleh melamar meski belum memenuhi semua syarat tambahan.",
      ["Tandai syarat wajib", "Catat kata kunci", "Perhatikan batas waktu"],
    ),
    ch(
      "Mengenali lowongan palsu",
      "Waspadai lowongan yang meminta biaya, menjanjikan gaji tidak wajar, atau memakai email pribadi. Perusahaan resmi tidak memungut biaya rekrutmen.",
      [
        "Jangan pernah membayar untuk melamar",
        "Cek situs dan alamat perusahaan",
        "Waspadai email gratisan",
      ],
    ),
    ch(
      "Jaringan dan referensi",
      "Banyak lowongan terisi lewat rekomendasi. Kabari teman, alumni, dan dosen bahwa Anda sedang mencari kerja.",
      [
        "Beri tahu orang terdekat",
        "Hubungi alumni",
        "Minta referensi dengan sopan",
      ],
    ),
    ch(
      "Mencatat lamaran",
      "Catat posisi, perusahaan, tanggal kirim, dan status setiap lamaran agar mudah ditindaklanjuti.",
      [
        "Gunakan tabel sederhana",
        "Catat tanggal dan status",
        "Tindak lanjuti setelah satu sampai dua minggu",
      ],
    ),
    ch(
      "Menjaga semangat",
      "Penolakan adalah bagian biasa dari mencari kerja. Tetapkan target harian kecil dan evaluasi cara melamar secara berkala.",
      [
        "Target kecil setiap hari",
        "Evaluasi bila belum ada panggilan",
        "Istirahat yang cukup",
      ],
    ),
  ]),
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
  course("psikotes", "Persiapan psikotes rekrutmen", "interview", [
    ch(
      "Mengenal psikotes",
      "Psikotes mengukur kemampuan berpikir, ketelitian, dan kepribadian. Tidak ada jalan pintas, tetapi latihan membuat Anda lebih tenang.",
      [
        "Mengukur cara berpikir dan sikap",
        "Latihan mengurangi grogi",
        "Jawab dengan jujur",
      ],
    ),
    ch(
      "Tes logika dan deret angka",
      "Soal deret angka meminta Anda menemukan pola. Coba lihat selisih, kelipatan, atau pola selang-seling.",
      [
        "Cari selisih antar angka",
        "Cek pola selang-seling",
        "Lewati soal yang terlalu lama",
      ],
    ),
    ch(
      "Tes verbal",
      "Tes verbal berisi sinonim, antonim, dan analogi kata. Membaca secara rutin membantu menambah kosakata.",
      [
        "Pahami hubungan antar kata",
        "Baca soal sampai selesai",
        "Perbanyak membaca",
      ],
    ),
    ch(
      "Tes Kraepelin dan Pauli",
      "Tes ini meminta Anda menjumlahkan angka secepat dan seteliti mungkin. Yang dinilai adalah kecepatan, ketelitian, dan kestabilan.",
      [
        "Jaga ritme yang stabil",
        "Jangan berhenti terlalu lama",
        "Ketelitian sama penting dengan kecepatan",
      ],
    ),
    ch(
      "Tes menggambar",
      "Anda mungkin diminta menggambar orang, pohon, atau melanjutkan pola. Gambar dengan tenang dan lengkap, tidak perlu indah.",
      [
        "Gambar dengan lengkap",
        "Ikuti instruksi dengan tepat",
        "Tidak dinilai dari keindahan",
      ],
    ),
    ch(
      "Tes kepribadian",
      "Tes kepribadian tidak punya jawaban benar atau salah. Jawablah sesuai diri Anda dan secara konsisten.",
      [
        "Jawab sesuai diri sendiri",
        "Jangan berusaha terlihat sempurna",
        "Konsisten dari awal sampai akhir",
      ],
    ),
    ch(
      "Hari pelaksanaan",
      "Tidur cukup, sarapan, dan datang lebih awal. Bawa alat tulis dan dengarkan instruksi pengawas dengan saksama.",
      [
        "Tidur cukup malam sebelumnya",
        "Bawa alat tulis cadangan",
        "Dengarkan instruksi dengan saksama",
      ],
    ),
  ]),
  course(
    "wawancara-bahasa-inggris",
    "Wawancara kerja dalam bahasa Inggris",
    "interview",
    [
      ch(
        "Kenapa perlu persiapan khusus",
        "Banyak perusahaan menguji bahasa Inggris lewat wawancara. Yang dinilai adalah kejelasan, bukan aksen.",
        [
          "Kejelasan lebih penting dari aksen",
          "Siapkan kosakata bidang Anda",
          "Latihan rutin membangun percaya diri",
        ],
      ),
      ch(
        "Memperkenalkan diri",
        "Siapkan perkenalan singkat dalam bahasa Inggris: latar belakang, pengalaman, dan alasan melamar.",
        [
          "Sekitar satu menit",
          "Gunakan kalimat sederhana",
          "Latih sampai lancar",
        ],
      ),
      ch(
        "Pertanyaan umum",
        'Pertanyaan seperti "Why do you want this job?" dan "What are your strengths?" hampir selalu muncul. Siapkan jawaban untuk masing-masing.',
        [
          "Siapkan lima jawaban utama",
          "Gunakan contoh nyata",
          "Jangan menghafal kata per kata",
        ],
      ),
      ch(
        "Kalimat bantu",
        'Kalimat seperti "Could you repeat the question?" membantu saat Anda butuh waktu atau belum paham pertanyaannya.',
        [
          "Boleh meminta pertanyaan diulang",
          "Ambil jeda dengan tenang",
          "Siapkan beberapa kalimat bantu",
        ],
      ),
      ch(
        "Kesalahan yang sering terjadi",
        "Kesalahan kecil tata bahasa itu wajar. Yang lebih penting adalah terus berbicara dan tidak berhenti di tengah jawaban.",
        [
          "Jangan terpaku pada tata bahasa",
          "Bicara pelan dan jelas",
          "Hindari menerjemahkan kata per kata",
        ],
      ),
      ch(
        "Cara berlatih",
        "Rekam diri Anda saat menjawab, lalu dengarkan ulang. Berlatih dengan teman juga sangat membantu.",
        [
          "Rekam dan dengarkan ulang",
          "Latihan bersama teman",
          "Tonton contoh wawancara",
        ],
      ),
    ],
  ),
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
      "Mengisi Google Sheets bersama",
      "Satu file Sheets bisa diisi seluruh tim sekaligus, misalnya untuk daftar tugas, anggaran, atau data bersama.",
      [
        "Bagikan satu file ke seluruh tim",
        "Beri akses edit seperlunya",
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
  course("canva-kerja", "Canva untuk desain kerja sederhana", "technical", [
    ch(
      "Mengenal Canva",
      "Canva adalah alat desain berbasis web yang bisa dipakai gratis. Cocok untuk poster, presentasi, dan konten media sosial.",
      [
        "Bisa dipakai gratis",
        "Berjalan di browser dan ponsel",
        "Banyak template siap pakai",
      ],
    ),
    ch(
      "Memilih template",
      "Mulailah dari template yang sesuai dengan ukuran dan tujuan desain, lalu ubah isinya.",
      [
        "Pilih ukuran yang tepat",
        "Ganti teks dan gambar",
        "Jangan pakai template mentah-mentah",
      ],
    ),
    ch(
      "Teks dan huruf",
      "Gunakan paling banyak dua jenis huruf. Buat judul lebih besar agar mudah dibaca.",
      [
        "Maksimal dua jenis huruf",
        "Judul lebih besar dari isi",
        "Jaga kontras dengan latar",
      ],
    ),
    ch(
      "Warna",
      "Pilih dua sampai tiga warna utama dan pakai secara konsisten. Gunakan warna merek perusahaan bila ada.",
      [
        "Dua sampai tiga warna utama",
        "Konsisten di semua halaman",
        "Ikuti warna merek",
      ],
    ),
    ch(
      "Gambar dan elemen",
      "Gunakan gambar yang relevan dan jangan menumpuk terlalu banyak elemen. Ruang kosong membuat desain lebih rapi.",
      [
        "Pilih gambar yang relevan",
        "Sisakan ruang kosong",
        "Rapikan dengan fitur perataan",
      ],
    ),
    ch(
      "Kerja bersama tim",
      "Desain bisa dibagikan untuk dilihat atau diedit bersama, lengkap dengan komentar.",
      [
        "Bagikan tautan desain",
        "Atur hak edit",
        "Gunakan komentar untuk masukan",
      ],
    ),
    ch(
      "Mengunduh dan berbagi",
      "Unduh dalam format yang sesuai: PNG untuk gambar dan PDF untuk cetak atau dokumen.",
      [
        "PNG untuk media sosial",
        "PDF untuk cetak",
        "Periksa sebelum mengunduh",
      ],
    ),
  ]),
  course("keamanan-digital", "Keamanan digital di tempat kerja", "technical", [
    ch(
      "Kenapa keamanan penting",
      "Satu klik pada tautan berbahaya bisa membocorkan data perusahaan. Setiap karyawan ikut menjaga keamanan.",
      [
        "Setiap karyawan ikut bertanggung jawab",
        "Data perusahaan bernilai tinggi",
        "Kebiasaan kecil mencegah masalah besar",
      ],
    ),
    ch(
      "Kata sandi yang kuat",
      "Gunakan kata sandi yang panjang dan berbeda untuk setiap akun. Pengelola kata sandi membantu Anda mengingatnya.",
      [
        "Panjang dan unik untuk tiap akun",
        "Gunakan pengelola kata sandi",
        "Jangan berbagi kata sandi",
      ],
    ),
    ch(
      "Verifikasi dua langkah",
      "Verifikasi dua langkah menambah lapisan keamanan meski kata sandi Anda bocor.",
      [
        "Aktifkan di akun penting",
        "Jangan bagikan kode OTP",
        "Simpan kode cadangan",
      ],
    ),
    ch(
      "Mengenali phishing",
      "Email atau pesan phishing meniru pihak resmi untuk mencuri data. Periksa alamat pengirim dan tautan sebelum mengklik.",
      [
        "Cek alamat pengirim",
        "Periksa tautan sebelum mengklik",
        "Waspadai pesan yang mendesak",
      ],
    ),
    ch(
      "Perangkat dan Wi-Fi",
      "Kunci layar saat meninggalkan meja dan perbarui perangkat secara rutin. Hindari membuka data kantor lewat Wi-Fi publik.",
      [
        "Kunci layar saat pergi",
        "Perbarui sistem dan aplikasi",
        "Hati-hati dengan Wi-Fi publik",
      ],
    ),
    ch(
      "Melaporkan insiden",
      "Jika merasa salah klik atau melihat hal mencurigakan, segera lapor ke tim IT. Laporan cepat membatasi kerusakan.",
      ["Lapor secepatnya", "Jangan coba menutupi", "Ikuti arahan tim IT"],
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
  course("kerja-tim", "Komunikasi dan kerja sama tim", "workplace", [
    ch(
      "Peran dalam tim",
      "Pahami tugas Anda dan tugas rekan lain agar tidak ada pekerjaan yang terlewat atau tumpang tindih.",
      [
        "Pahami tugas sendiri",
        "Kenali peran rekan",
        "Tanyakan jika pembagian tidak jelas",
      ],
    ),
    ch(
      "Mendengarkan aktif",
      "Dengarkan sampai selesai sebelum menjawab dan ulangi poin penting untuk memastikan Anda paham.",
      [
        "Jangan memotong pembicaraan",
        "Ulangi poin penting",
        "Ajukan pertanyaan klarifikasi",
      ],
    ),
    ch(
      "Menyampaikan pendapat",
      "Sampaikan pendapat dengan jelas dan sopan, disertai alasan. Fokus pada masalah, bukan pada orang.",
      ["Sertakan alasan", "Fokus pada masalah", "Gunakan bahasa yang sopan"],
    ),
    ch(
      "Komunikasi lewat chat",
      "Pesan tertulis mudah disalahpahami. Tulis dengan lengkap dan jelas agar tidak perlu bolak-balik bertanya.",
      [
        "Tulis konteks yang lengkap",
        "Satu pesan untuk satu topik",
        "Balas dalam waktu wajar",
      ],
    ),
    ch(
      "Mengelola perbedaan pendapat",
      "Perbedaan pendapat itu wajar. Cari titik temu dan libatkan atasan bila belum menemukan jalan keluar.",
      ["Tetap tenang", "Cari titik temu", "Libatkan atasan bila perlu"],
    ),
    ch(
      "Saling membantu",
      "Tawarkan bantuan saat rekan kewalahan dan jangan ragu meminta bantuan saat Anda membutuhkannya.",
      [
        "Tawarkan bantuan",
        "Minta bantuan lebih awal",
        "Hargai bantuan orang lain",
      ],
    ),
    ch(
      "Kerja tim jarak jauh",
      "Saat bekerja jarak jauh, kabarkan kemajuan secara rutin dan gunakan alat kerja bersama yang sudah disepakati.",
      [
        "Kabarkan kemajuan secara rutin",
        "Gunakan alat yang disepakati",
        "Hormati jam kerja rekan",
      ],
    ),
  ]),
  course("feedback-kerja", "Memberi dan menerima feedback", "workplace", [
    ch(
      "Kenapa feedback penting",
      "Feedback membantu Anda tahu apa yang sudah baik dan apa yang perlu diperbaiki. Tanpa feedback, kesalahan yang sama bisa terulang.",
      [
        "Feedback adalah bahan belajar",
        "Berlaku untuk semua level",
        "Lebih baik cepat daripada terlambat",
      ],
    ),
    ch(
      "Meminta feedback",
      "Jangan menunggu penilaian tahunan. Minta feedback yang spesifik setelah menyelesaikan tugas.",
      [
        "Minta secara rutin",
        "Ajukan pertanyaan spesifik",
        "Pilih waktu yang tepat",
      ],
    ),
    ch(
      "Menerima feedback",
      "Dengarkan tanpa membela diri, lalu ucapkan terima kasih. Tanyakan contoh jika feedback kurang jelas.",
      ["Dengarkan tanpa membela diri", "Minta contoh", "Ucapkan terima kasih"],
    ),
    ch(
      "Menindaklanjuti feedback",
      "Pilih satu atau dua hal untuk diperbaiki dan tunjukkan perubahannya. Kabari pemberi feedback tentang kemajuan Anda.",
      [
        "Pilih hal yang paling penting",
        "Buat langkah perbaikan",
        "Kabari kemajuan",
      ],
    ),
    ch(
      "Memberi feedback",
      "Sampaikan feedback secara spesifik: situasinya, perilakunya, dan dampaknya. Berikan secara pribadi, bukan di depan umum.",
      [
        "Spesifik dan berdasarkan fakta",
        "Sampaikan secara pribadi",
        "Tawarkan saran perbaikan",
      ],
    ),
    ch(
      "Feedback positif",
      "Pujian yang spesifik membuat rekan tahu apa yang perlu dipertahankan. Jangan hanya memberi feedback saat ada masalah.",
      [
        "Sebut hal yang spesifik",
        "Berikan tepat waktu",
        "Seimbangkan dengan kritik",
      ],
    ),
  ]),
];

export const findClass = (id: string) => CLASSES.find((c) => c.id === id);

/** A class with its text in `lang`; the Indonesian text is the source. */
export function inLang(c: CareerClass, lang: Lang): CareerClass {
  if (lang === "id") return c;
  const en = CLASSES_EN[c.id];
  return {
    ...c,
    title: en.title,
    cover: COVERS[c.id][1],
    chapters: c.chapters.map((ch, i) => {
      const [title, body, points] = en.chapters[i];
      return { ...ch, title, body, points };
    }),
  };
}
