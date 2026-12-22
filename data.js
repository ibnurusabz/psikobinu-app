/* ==========================================================================
   PsikoNusa — Seed Data, Question Bank & DISC Interpretation Engine
   ========================================================================== */

(function () {
  window.PsikoNusa = window.PsikoNusa || {};

  const DISC_PROFILES = {
    D: {
      code: "D",
      name: "Dominance (Tegas & Berorientasi Hasil)",
      short: "Dominance",
      color: "#dc2626",
      summary: "Berorientasi pada target, cepat mengambil keputusan, menyukai tantangan baru, dan nyaman memimpin dalam situasi yang kompetitif atau berisiko tinggi.",
      strengths: [
        "Decisive dan berani mengambil tanggung jawab besar",
        "Fokus kuat pada pencapaian hasil dan efisiensi",
        "Tangguh menghadapi tekanan serta hambatan operasional"
      ],
      development: [
        "Melatih kesabaran dalam mendengarkan masukan tim",
        "Memperhatikan detail proses sebelum mengeksekusi perubahan cepat",
        "Menjaga empati komunikasi saat memberi umpan balik"
      ],
      fitRoles: "Project Lead, Account Executive, Operations Manager, Business Development"
    },
    I: {
      code: "I",
      name: "Influence (Persuasif & Komunikatif)",
      short: "Influence",
      color: "#d97706",
      summary: "Antusias, mudah membangun relasi, persuasif dalam menyampaikan ide, serta mampu menjaga energi positif dan kolaborasi lintas tim.",
      strengths: [
        "Komunikasi interpersonal hangat dan meyakinkan",
        "Kreatif dalam brainstorming dan membangun jejaring",
        "Mampu memotivasi rekan kerja di masa transisi"
      ],
      development: [
        "Meningkatkan disiplin administrasi dan tindak lanjut detail",
        "Menjaga fokus pada prioritas ketika ide bermunculan",
        "Membuat jadwal kerja terstruktur agar target tepat waktu"
      ],
      fitRoles: "Sales Lead, Marketing Specialist, Recruiter, Customer Success, PR"
    },
    S: {
      code: "S",
      name: "Steadiness (Stabil & Kolaboratif)",
      short: "Steadiness",
      color: "#059669",
      summary: "Konsisten, dapat diandalkan, pendengar yang baik, menyukai harmoni tim, serta sangat efektif dalam menjaga kualitas layanan jangka panjang.",
      strengths: [
        "Loyal, sabar, dan konsisten mengikuti standar kerja",
        "Menjadi penengah konflik yang tenang di dalam tim",
        "Teliti menjaga ritme operasional harian"
      ],
      development: [
        "Lebih proaktif menyuarakan pendapat di forum terbuka",
        "Beradaptasi lebih cepat saat terjadi perubahan prioritas mendadak",
        "Menetapkan batasan tegas ketika beban kerja meningkat"
      ],
      fitRoles: "HR Generalist, Customer Support, Admin Operations, QA Specialist"
    },
    C: {
      code: "C",
      name: "Conscientiousness (Analitis & Teliti)",
      short: "Conscientiousness",
      color: "#2563eb",
      summary: "Sistematis, berbasis data, menjunjung tinggi akurasi dan standar kualitas, serta cermat menganalisis risiko sebelum mengambil keputusan.",
      strengths: [
        "Berpikir logis, terstruktur, dan berorientasi pada fakta",
        "Standar akurasi tinggi pada dokumen, kode, atau laporan",
        "Disiplin mengikuti prosedur serta kepatuhan kerja"
      ],
      development: [
        "Menghindari analisis berlebihan (analysis paralysis) pada keputusan cepat",
        "Lebih fleksibel menghadapi situasi ambigu yang minim data",
        "Menyampaikan temuan teknis dengan bahasa sederhana ke non-teknis"
      ],
      fitRoles: "Data Analyst, Software Engineer, Finance & Accounting, Compliance, Product Ops"
    }
  };

  const DEFAULT_SETTINGS = {
    companyName: "PT Nusantara Digital Talenta",
    hrName: "Rina Kartika",
    hrRole: "Lead Talent Acquisition",
    passingScore: 70,
    maxTabSwitches: 3,
    showResultToCandidate: false,
    weights: {
      logic: 40,
      kraepelin: 30,
      sjt: 30
    },
    durations: {
      logicMin: 12,
      kraepelinSec: 60,
      discMin: 8,
      sjtMin: 8
    }
  };

  const DEFAULT_LOGIC_QUESTIONS = [
    {
      id: "LOG-01",
      category: "Deret Angka",
      difficulty: "Mudah",
      active: true,
      stem: "Lanjutkan deret angka berikut:\n3, 6, 12, 24, 48, ...",
      options: ["72", "84", "96", "108"],
      correctIndex: 2
    },
    {
      id: "LOG-02",
      category: "Deret Angka",
      difficulty: "Sedang",
      active: true,
      stem: "Tentukan angka berikutnya pada pola ini:\n5, 8, 13, 20, 29, ...",
      options: ["38", "40", "41", "43"],
      correctIndex: 1
    },
    {
      id: "LOG-03",
      category: "Silogisme",
      difficulty: "Mudah",
      active: true,
      stem: "Semua manajer proyek di divisi IT menguasai metodologi Agile.\nBima adalah seorang manajer proyek di divisi IT.\nKesimpulan yang pasti benar adalah:",
      options: [
        "Bima menguasai metodologi Agile.",
        "Hanya Bima yang menguasai metodologi Agile.",
        "Semua yang menguasai Agile adalah manajer proyek IT.",
        "Bima juga menguasai bahasa pemrograman Python."
      ],
      correctIndex: 0
    },
    {
      id: "LOG-04",
      category: "Analogi Verbal",
      difficulty: "Mudah",
      active: true,
      stem: "KOMPAS : ARAH = TERMOMETER : ...",
      options: ["Cuaca", "Suhu", "Air Raksa", "Angin"],
      correctIndex: 1
    },
    {
      id: "LOG-05",
      category: "Penalaran Numerik",
      difficulty: "Sedang",
      active: true,
      stem: "Sebuah tim beranggotakan 4 analis mampu menyelesaikan laporan audit dalam 6 hari. Jika jumlah analis ditambah menjadi 6 orang dengan kecepatan kerja yang sama, berapa hari laporan tersebut selesai?",
      options: ["3 hari", "4 hari", "4,5 hari", "5 hari"],
      correctIndex: 1
    },
    {
      id: "LOG-06",
      category: "Deret Angka",
      difficulty: "Sedang",
      active: true,
      stem: "Temukan angka yang tepat untuk mengisi tanda tanya:\n2, 5, 11, 23, 47, ?",
      options: ["92", "94", "95", "96"],
      correctIndex: 2
    },
    {
      id: "LOG-07",
      category: "Logika Analitis",
      difficulty: "Sulit",
      active: true,
      stem: "Dina lebih cepat menyelesaikan tugas daripada Eka, tetapi lebih lambat daripada Fajar. Gita selesai tepat setelah Eka.\nSiapakah yang selesai paling cepat?",
      options: ["Dina", "Eka", "Fajar", "Gita"],
      correctIndex: 2
    },
    {
      id: "LOG-08",
      category: "Penalaran Numerik",
      difficulty: "Sedang",
      active: true,
      stem: "Harga sebuah paket pelatihan adalah Rp2.000.000. Perusahaan mendapat diskon 20%, lalu dikenakan pajak 10% dari harga setelah diskon. Berapa total biaya yang harus dibayar?",
      options: ["Rp1.760.000", "Rp1.800.000", "Rp1.680.000", "Rp1.720.000"],
      correctIndex: 0
    },
    {
      id: "LOG-09",
      category: "Silogisme",
      difficulty: "Sedang",
      active: true,
      stem: "Tidak ada kandidat yang terlambat masuk ruang wawancara.\nSebagian pelamar datang menggunakan transportasi umum.\nPernyataan yang paling tepat adalah:",
      options: [
        "Semua pelamar yang naik transportasi umum datang tepat waktu.",
        "Sebagian pelamar tidak masuk ruang wawancara.",
        "Jika seseorang masuk ruang wawancara, ia tidak terlambat.",
        "Tidak ada pelamar yang naik transportasi umum."
      ],
      correctIndex: 2
    },
    {
      id: "LOG-10",
      category: "Analogi Verbal",
      difficulty: "Sulit",
      active: true,
      stem: "HIPOTESIS : EKSPERIMEN = RANCANGAN : ...",
      options: ["Teori", "Implementasi", "Kesimpulan", "Evaluasi"],
      correctIndex: 1
    }
  ];

  const DEFAULT_DISC_GROUPS = [
    {
      id: "DISC-01",
      active: true,
      statements: [
        { text: "Tegas dan berani mengambil keputusan cepat", trait: "D" },
        { text: "Ceria dan mudah mengajak orang lain antusias", trait: "I" },
        { text: "Sabar dan menjaga ketenangan dalam tim", trait: "S" },
        { text: "Cermat memeriksa detail dan standar mutu", trait: "C" }
      ]
    },
    {
      id: "DISC-02",
      active: true,
      statements: [
        { text: "Menyukai tantangan baru dan target tinggi", trait: "D" },
        { text: "Pandai meyakinkan orang dengan komunikasi hangat", trait: "I" },
        { text: "Konsisten dan setia menyelesaikan tugas rutin", trait: "S" },
        { text: "Mengutamakan data faktual sebelum bertindak", trait: "C" }
      ]
    },
    {
      id: "DISC-03",
      active: true,
      statements: [
        { text: "Berterus terang saat menyampaikan kritik", trait: "D" },
        { text: "Senang berjejaring dan berkenalan dengan orang baru", trait: "I" },
        { text: "Pendengar yang baik dan mudah berempati", trait: "S" },
        { text: "Teratur, rapi, dan mengikuti prosedur kerja", trait: "C" }
      ]
    },
    {
      id: "DISC-04",
      active: true,
      statements: [
        { text: "Berinisiatif memimpin ketika belum ada arahan", trait: "D" },
        { text: "Optimis dan melihat peluang di situasi sulit", trait: "I" },
        { text: "Menghindari konflik yang tidak perlu di tim", trait: "S" },
        { text: "Menganalisis risiko secara menyeluruh", trait: "C" }
      ]
    },
    {
      id: "DISC-05",
      active: true,
      statements: [
        { text: "Kompetitif dan ingin selalu menjadi yang terbaik", trait: "D" },
        { text: "Ekspresif dan senang tampil mempresentasikan ide", trait: "I" },
        { text: "Dapat diandalkan sebagai pendukung tim yang stabil", trait: "S" },
        { text: "Berhati-hati dan perfeksionis pada hasil akhir", trait: "C" }
      ]
    },
    {
      id: "DISC-06",
      active: true,
      statements: [
        { text: "Fokus pada hasil akhir dibanding proses panjang", trait: "D" },
        { text: "Fleksibel dan mudah bergaul dengan berbagai karakter", trait: "I" },
        { text: "Menyukai lingkungan kerja yang harmonis dan jelas", trait: "S" },
        { text: "Bekerja sistematis mengikuti logika dan aturan", trait: "C" }
      ]
    },
    {
      id: "DISC-07",
      active: true,
      statements: [
        { text: "Cepat bertindak saat menghadapi hambatan mendadak", trait: "D" },
        { text: "Suka memotivasi rekan kerja dengan pujian", trait: "I" },
        { text: "Mempertahankan ritme kerja yang tenang dan terprediksi", trait: "S" },
        { text: "Menyusun dokumentasi dan laporan secara akurat", trait: "C" }
      ]
    },
    {
      id: "DISC-08",
      active: true,
      statements: [
        { text: "Mandiri dan tidak mudah dipengaruhi opini orang lain", trait: "D" },
        { text: "Populer dan menikmati kolaborasi kelompok besar", trait: "I" },
        { text: "Tulus membantu rekan yang mengalami kesulitan", trait: "S" },
        { text: "Kritis mengevaluasi kesalahan agar tidak terulang", trait: "C" }
      ]
    },
    {
      id: "DISC-09",
      active: true,
      statements: [
        { text: "Siap mengambil risiko terukur demi terobosan", trait: "D" },
        { text: "Kreatif menghasilkan gagasan spontan dalam diskusi", trait: "I" },
        { text: "Tenang mendengarkan sebelum merespons perubahan", trait: "S" },
        { text: "Berpegang teguh pada standar kualitas dan fakta", trait: "C" }
      ]
    },
    {
      id: "DISC-10",
      active: true,
      statements: [
        { text: "Langsung ke inti persoalan tanpa bertele-tele", trait: "D" },
        { text: "Menyenangkan diajak bekerja sama dalam tim dinamis", trait: "I" },
        { text: "Toleran dan menghargai kecepatan kerja rekan lain", trait: "S" },
        { text: "Menguji kembali angka atau fakta sebelum mengirim laporan", trait: "C" }
      ]
    }
  ];

  const DEFAULT_SJT_QUESTIONS = [
    {
      id: "SJT-01",
      dimension: "Integritas",
      active: true,
      stem: "Dua jam sebelum presentasi penting ke direksi, Anda menemukan kesalahan kecil pada rumus laporan yang sudah disetujui atasan. Dampaknya mungkin tidak terlihat langsung, namun mengubah kesimpulan sekitar 4%. Apa tindakan Anda?",
      options: [
        { text: "Membiarkannya karena atasan sudah menyetujui dan waktu sangat mepet.", score: 1 },
        { text: "Menyampaikan setelah presentasi selesai bila ada yang bertanya.", score: 2 },
        { text: "Segera melaporkan temuan tersebut ke atasan, menyiapkan revisi angka, dan menawarkan catatan koreksi singkat sebelum presentasi.", score: 4 },
        { text: "Langsung mengubah slide sendiri tanpa memberi tahu atasan agar terlihat cepat.", score: 3 }
      ]
    },
    {
      id: "SJT-02",
      dimension: "Kolaborasi",
      active: true,
      stem: "Rekan kerja lintas divisi terlambat mengirim data yang Anda butuhkan sehingga tenggat proyek tim Anda terancam molor. Bagaimana respons terbaik Anda?",
      options: [
        { text: "Mengeluhkan keterlambatannya di grup chat besar agar semua tahu bukan salah Anda.", score: 1 },
        { text: "Menunggu saja sambil menunda pekerjaan Anda hingga data dikirim.", score: 1 },
        { text: "Menghubungi rekan tersebut secara pribadi untuk menanyakan kendala, menawarkan bantuan bagian yang bisa dipercepat, dan menyepakati jadwal kirim terbaru.", score: 4 },
        { text: "Langsung melaporkannya ke manajer divisi lain tanpa menghubungi yang bersangkutan.", score: 2 }
      ]
    },
    {
      id: "SJT-03",
      dimension: "Kerahasiaan Data",
      active: true,
      stem: "Seorang teman lama yang bekerja di perusahaan kompetitor menanyakan kisaran gaji dan struktur tim internal perusahaan Anda secara santai saat makan siang. Apa yang Anda lakukan?",
      options: [
        { text: "Memberitahukan angka perkiraan karena ia teman baik dan berjanji merahasiakannya.", score: 1 },
        { text: "Menolak dengan sopan dan mengalihkan pembicaraan ke topik non-rahasia karena terikat kebijakan kerahasiaan perusahaan.", score: 4 },
        { text: "Memberikan informasi umum yang tidak lengkap namun tetap menyinggung rencana rekrutmen.", score: 2 },
        { text: "Berbohong dengan memberikan angka palsu agar kompetitor salah strategi.", score: 2 }
      ]
    },
    {
      id: "SJT-04",
      dimension: "Orientasi Pelanggan",
      active: true,
      stem: "Seorang klien utama menyampaikan keluhan keras melalui telepon karena keterlambatan pengiriman layanan yang disebabkan gangguan sistem internal. Bagaimana sikap Anda?",
      options: [
        { text: "Mendengarkan dengan tenang tanpa menyela, meminta maaf atas ketidaknyamanan, menjelaskan langkah perbaikan serta estimasi waktu yang realistis.", score: 4 },
        { text: "Menyalahkan tim teknis yang membuat sistem gangguan.", score: 1 },
        { text: "Meminta klien mengirim email resmi saja agar tidak mengganggu antrean kerja.", score: 2 },
        { text: "Berjanji masalah selesai dalam 10 menit meskipun Anda belum memastikan ke tim teknis.", score: 2 }
      ]
    },
    {
      id: "SJT-05",
      dimension: "Prioritas & Kepemimpinan",
      active: true,
      stem: "Di hari yang sama Anda memiliki 3 tugas mendesak dengan tenggat bersamaan, sementara kapasitas Anda hanya cukup untuk menuntaskan 2 tugas secara maksimal. Langkah apa yang Anda ambil?",
      options: [
        { text: "Mengerjakan ketiga tugas terburu-buru meskipun kualitasnya turun.", score: 2 },
        { text: "Menentukan prioritas berdasarkan dampak bisnis, mengomunikasikan trade-off ke pemangku kepentingan, dan menegosiasikan ulang tenggat atau delegasi untuk tugas ketiga.", score: 4 },
        { text: "Mengerjakan tugas yang paling mudah terlebih dahulu agar terlihat produktif.", score: 2 },
        { text: "Meninggalkan salah satu tugas tanpa pemberitahuan.", score: 1 }
      ]
    }
  ];

  const DEFAULT_CANDIDATES = [
    {
      id: "CND-101",
      token: "PSY-ARJ24",
      name: "Arjuna Pratama",
      email: "arjuna.pratama@email.id",
      phone: "0812-8890-1122",
      position: "Software Engineer",
      invitedAt: "2026-12-18T09:00:00Z",
      status: "completed",
      decision: "Lolos Tahap Berikutnya",
      hrNote: "Penalaran analitis sangat tajam, konsistensi Kraepelin stabil. Cocok lanjut ke user interview.",
      proctoring: {
        tabSwitches: 0,
        windowBlurs: 1,
        startedAt: "2026-12-19T02:15:00Z",
        completedAt: "2026-12-19T02:41:00Z",
        events: [
          { time: "09:15:02", type: "info", text: "Kandidat memulai sesi psikotes" },
          { time: "09:27:41", type: "warning", text: "Jendela browser sempat kehilangan fokus (1x)" },
          { time: "09:41:18", type: "success", text: "Seluruh modul selesai dan dikirim otomatis" }
        ]
      },
      results: {
        logicScore: 90,
        logicCorrect: 9,
        logicTotal: 10,
        kraepelinScore: 86,
        kraepelinAttempted: 38,
        kraepelinCorrect: 36,
        kraepelinAccuracy: 95,
        kraepelinCurve: [9, 10, 9, 10],
        discCounts: { D: 2, I: 1, S: 3, C: 7 },
        discScores: { D: 25, I: 15, S: 45, C: 88 },
        discPrimary: "C",
        discSecondary: "S",
        sjtScore: 95,
        sjtRaw: 19,
        sjtMax: 20,
        compositeScore: 90,
        durationMin: 26
      }
    },
    {
      id: "CND-102",
      token: "PSY-NAD24",
      name: "Nadia Permatasari",
      email: "nadia.permatasari@email.id",
      phone: "0813-5521-4430",
      position: "Account Executive",
      invitedAt: "2026-12-18T10:30:00Z",
      status: "completed",
      decision: "Lolos Tahap Berikutnya",
      hrNote: "Profil DISC I-D sangat sesuai untuk peran penjualan B2B dan negosiasi klien.",
      proctoring: {
        tabSwitches: 1,
        windowBlurs: 1,
        startedAt: "2026-12-19T06:00:00Z",
        completedAt: "2026-12-19T06:24:00Z",
        events: [
          { time: "13:00:11", type: "info", text: "Kandidat memulai sesi psikotes" },
          { time: "13:09:20", type: "warning", text: "Perpindahan tab terdeteksi (1x)" },
          { time: "13:24:05", type: "success", text: "Seluruh modul selesai dan dikirim" }
        ]
      },
      results: {
        logicScore: 70,
        logicCorrect: 7,
        logicTotal: 10,
        kraepelinScore: 81,
        kraepelinAttempted: 35,
        kraepelinCorrect: 32,
        kraepelinAccuracy: 91,
        kraepelinCurve: [8, 9, 9, 9],
        discCounts: { D: 5, I: 7, S: 1, C: 1 },
        discScores: { D: 68, I: 90, S: 22, C: 25 },
        discPrimary: "I",
        discSecondary: "D",
        sjtScore: 85,
        sjtRaw: 17,
        sjtMax: 20,
        compositeScore: 78,
        durationMin: 24
      }
    },
    {
      id: "CND-103",
      token: "PSY-RIZ24",
      name: "Rizky Hidayat",
      email: "rizky.hidayat@email.id",
      phone: "0857-2311-9087",
      position: "Data Analyst",
      invitedAt: "2026-12-19T08:00:00Z",
      status: "completed",
      decision: "Perlu Review",
      hrNote: "Skor kognitif tinggi namun terdeteksi 4x pindah tab. Disarankan klarifikasi atau tes ulang singkat.",
      proctoring: {
        tabSwitches: 4,
        windowBlurs: 5,
        startedAt: "2026-12-20T03:00:00Z",
        completedAt: "2026-12-20T03:29:00Z",
        events: [
          { time: "10:00:00", type: "info", text: "Kandidat memulai sesi psikotes" },
          { time: "10:04:12", type: "danger", text: "Perpindahan tab terdeteksi (1x)" },
          { time: "10:06:33", type: "danger", text: "Perpindahan tab terdeteksi (2x)" },
          { time: "10:09:05", type: "danger", text: "Perpindahan tab terdeteksi (3x) — Melewati batas peringatan" },
          { time: "10:11:48", type: "danger", text: "Perpindahan tab terdeteksi (4x) — Ditandai untuk review HR" },
          { time: "10:29:10", type: "success", text: "Seluruh modul selesai dan dikirim" }
        ]
      },
      results: {
        logicScore: 80,
        logicCorrect: 8,
        logicTotal: 10,
        kraepelinScore: 72,
        kraepelinAttempted: 30,
        kraepelinCorrect: 27,
        kraepelinAccuracy: 90,
        kraepelinCurve: [8, 7, 8, 7],
        discCounts: { D: 3, I: 1, S: 2, C: 6 },
        discScores: { D: 42, I: 18, S: 36, C: 82 },
        discPrimary: "C",
        discSecondary: "D",
        sjtScore: 70,
        sjtRaw: 14,
        sjtMax: 20,
        compositeScore: 75,
        durationMin: 29
      }
    },
    {
      id: "CND-104",
      token: "PSY-SIT24",
      name: "Siti Rahmawati",
      email: "siti.rahmawati@email.id",
      phone: "0819-4412-7780",
      position: "HR Generalist",
      invitedAt: "2026-12-20T09:15:00Z",
      status: "completed",
      decision: "Dipertimbangkan",
      hrNote: "Integritas & empati kerja menonjol (S-I). Ketelitian baik untuk pengelolaan administrasi karyawan.",
      proctoring: {
        tabSwitches: 0,
        windowBlurs: 0,
        startedAt: "2026-12-21T01:30:00Z",
        completedAt: "2026-12-21T01:55:00Z",
        events: [
          { time: "08:30:14", type: "info", text: "Kandidat memulai sesi psikotes" },
          { time: "08:55:42", type: "success", text: "Seluruh modul selesai tanpa peringatan" }
        ]
      },
      results: {
        logicScore: 60,
        logicCorrect: 6,
        logicTotal: 10,
        kraepelinScore: 78,
        kraepelinAttempted: 32,
        kraepelinCorrect: 30,
        kraepelinAccuracy: 94,
        kraepelinCurve: [8, 8, 8, 8],
        discCounts: { D: 1, I: 4, S: 7, C: 2 },
        discScores: { D: 18, I: 58, S: 90, C: 36 },
        discPrimary: "S",
        discSecondary: "I",
        sjtScore: 95,
        sjtRaw: 19,
        sjtMax: 20,
        compositeScore: 76,
        durationMin: 25
      }
    },
    {
      id: "CND-105",
      token: "PSY-DIM24",
      name: "Dimas Saputra",
      email: "dimas.saputra@email.id",
      phone: "0811-7765-3321",
      position: "Product Manager",
      invitedAt: "2026-12-21T04:00:00Z",
      status: "completed",
      decision: "Lolos Tahap Berikutnya",
      hrNote: "Seimbang antara ketegasan memimpin (D) dan pemikiran analitis (C).",
      proctoring: {
        tabSwitches: 0,
        windowBlurs: 0,
        startedAt: "2026-12-21T07:10:00Z",
        completedAt: "2026-12-21T07:32:00Z",
        events: [
          { time: "14:10:05", type: "info", text: "Kandidat memulai sesi psikotes" },
          { time: "14:32:44", type: "success", text: "Seluruh modul selesai tanpa peringatan" }
        ]
      },
      results: {
        logicScore: 80,
        logicCorrect: 8,
        logicTotal: 10,
        kraepelinScore: 83,
        kraepelinAttempted: 36,
        kraepelinCorrect: 34,
        kraepelinAccuracy: 94,
        kraepelinCurve: [8, 9, 10, 9],
        discCounts: { D: 6, I: 2, S: 1, C: 4 },
        discScores: { D: 86, I: 38, S: 22, C: 64 },
        discPrimary: "D",
        discSecondary: "C",
        sjtScore: 90,
        sjtRaw: 18,
        sjtMax: 20,
        compositeScore: 84,
        durationMin: 22
      }
    },
    {
      id: "CND-106",
      token: "PSY-DEMO1",
      name: "Budi Santoso",
      email: "budi.santoso@email.id",
      phone: "0812-3456-7890",
      position: "Product Manager",
      invitedAt: "2026-12-22T07:00:00Z",
      status: "invited",
      decision: "Belum Dinilai",
      hrNote: "Token demo siap digunakan untuk simulasi tes kandidat.",
      proctoring: { tabSwitches: 0, windowBlurs: 0, events: [] },
      results: null
    },
    {
      id: "CND-107",
      token: "PSY-DEMO2",
      name: "Ayu Lestari",
      email: "ayu.lestari@email.id",
      phone: "0815-9988-1122",
      position: "Software Engineer",
      invitedAt: "2026-12-22T07:30:00Z",
      status: "invited",
      decision: "Belum Dinilai",
      hrNote: "Token cadangan untuk pengujian alur kandidat kedua.",
      proctoring: { tabSwitches: 0, windowBlurs: 0, events: [] },
      results: null
    }
  ];

  function getRecommendation(score, passingScore) {
    if (score === null || score === undefined) {
      return { label: "Menunggu Tes", badge: "badge-neutral" };
    }
    if (score >= Math.max(82, passingScore + 10)) {
      return { label: "Sangat Disarankan", badge: "badge-success" };
    }
    if (score >= passingScore) {
      return { label: "Disarankan", badge: "badge-primary" };
    }
    if (score >= passingScore - 10) {
      return { label: "Dipertimbangkan", badge: "badge-warning" };
    }
    return { label: "Tidak Disarankan", badge: "badge-danger" };
  }

  function createInitialState() {
    return {
      version: 1,
      settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),
      logicQuestions: JSON.parse(JSON.stringify(DEFAULT_LOGIC_QUESTIONS)),
      discGroups: JSON.parse(JSON.stringify(DEFAULT_DISC_GROUPS)),
      sjtQuestions: JSON.parse(JSON.stringify(DEFAULT_SJT_QUESTIONS)),
      candidates: JSON.parse(JSON.stringify(DEFAULT_CANDIDATES))
    };
  }

  window.PsikoNusa.data = {
    DISC_PROFILES,
    DEFAULT_SETTINGS,
    getRecommendation,
    createInitialState
  };
})();
