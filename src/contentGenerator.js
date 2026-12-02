const { escapeHtml } = require('./templateEngine');

const TEMPLATE_PROFILES = {
  'template-01': {
    profile: 'flagship',
    angle: 'Platform Flagship & Pengalaman Mobile-Desktop Cepat',
    ctaDefault: (b) => `DAFTAR ${b} RESMI`,
    titlePatterns: [
      (b, k, t, y) => `${b} — Portal Resmi ${k} dengan Akses Mobile Cepat & Stabil ${y}`,
      (b, k, t, y) => `${b}: ${k} Modern Berperforma Tinggi & Layanan Aktif 24 Jam`,
      (b, k, t, y) => `Jelajahi ${b} | Pusat ${k} Resmi & Fitur Unggulan Terbaru`,
      (b, k, t, y) => `${b} Official — Solusi ${k} Terintegrasi untuk Semua Perangkat`,
      (b, k, t, y) => `Akses ${b} Hari Ini: ${k} Responsif dengan Keamanan Berlapis`
    ],
    descPatterns: [
      (b, k, t) => `${b} menghadirkan portal ${k} modern dengan antarmuka responsif untuk mobile dan desktop, akses cepat tanpa hambatan, serta bantuan pelanggan 24 jam.`,
      (b, k, t) => `Temukan pengalaman terbaik di ${b} untuk ${t || k}. Dirancang dengan performa ringan, navigasi jelas, dan perlindungan data berstandar tinggi.`,
      (b, k, t) => `Akses halaman resmi ${b} sekarang dan nikmati layanan ${k} yang tertata rapi, stabil di setiap perangkat, serta siap mendampingi kapan saja.`,
      (b, k, t) => `${b} menawarkan standar baru untuk ${k} dengan sistem cepat, informasi transparan, dan dukungan tim profesional sepanjang hari.`,
      (b, k, t) => `Mulai lebih praktis bersama ${b}. Jelajahi fitur unggulan ${k} dengan kualitas tampilan flagship dan kenyamanan akses harian.`
    ]
  },
  'template-02': {
    profile: 'appstore',
    angle: 'Aplikasi Mobile Praktis dalam Satu Genggaman',
    ctaDefault: (b) => `MULAI DI ${b}`,
    titlePatterns: [
      (b, k, t, y) => `${b} | Aplikasi & Portal ${k} Ringan untuk Android, iOS & Web`,
      (b, k, t, y) => `Akses ${b} Mobile — ${k} Praktis dalam Satu Genggaman ${y}`,
      (b, k, t, y) => `${b} App Portal: Layanan ${k} Cepat, Ringan & Responsif`,
      (b, k, t, y) => `Review & Akses Resmi ${b} — Pengalaman ${k} Tanpa Lag`,
      (b, k, t, y) => `${b} Mobile Hub: Jelajahi ${k} dengan Rating Tinggi & Support 24/7`
    ],
    descPatterns: [
      (b, k, t) => `Nikmati kemudahan akses ${b} langsung dari smartphone maupun desktop. Portal ${k} ringan, responsif, dan dilengkapi dukungan pelanggan aktif 24 jam.`,
      (b, k, t) => `${b} dirancang seperti aplikasi modern yang praktis digunakan untuk ${t || k}. Muat halaman cepat, navigasi satu tangan, dan performa stabil setiap saat.`,
      (b, k, t) => `Coba pengalaman mobile terbaik bersama ${b}. Seluruh fitur ${k} tersedia rapi dalam satu tampilan bersih tanpa perlu instalasi rumit.`,
      (b, k, t) => `Cari akses ${k} yang nyaman di layar HP? ${b} hadir dengan desain intuitif, keamanan terenkripsi, dan respon layanan yang ramah.`,
      (b, k, t) => `Bergabung lewat portal mobile ${b} hari ini dan rasakan langsung kecepatan layanan ${k} yang telah dipercaya ribuan pengguna aktif.`
    ]
  },
  'template-03': {
    profile: 'marketplace',
    angle: 'Portal Premium & Koleksi Lengkap Terkurasi',
    ctaDefault: (b) => `AKSES PREMIUM ${b}`,
    titlePatterns: [
      (b, k, t, y) => `${b} — Pusat ${k} Premium Terlengkap & Terverifikasi ${y}`,
      (b, k, t, y) => `Link Resmi ${b}: Koleksi Layanan ${k} Pilihan & Akses Instan`,
      (b, k, t, y) => `${b} Marketplace Hub — Solusi ${k} Berkualitas & Terpercaya`,
      (b, k, t, y) => `Panduan & Portal ${b} | Keunggulan ${k} dengan Sistem Keamanan Tinggi`,
      (b, k, t, y) => `Daftar & Masuk ${b} — Katalog ${k} Premium Berstandar Profesional`
    ],
    descPatterns: [
      (b, k, t) => `${b} merupakan destinasi pilihan untuk mengakses layanan ${k} secara aman dan cepat. Dilengkapi panduan lengkap, enkripsi data, dan dukungan 24 jam.`,
      (b, k, t) => `Jelajahi katalog dan fitur premium ${b} untuk kebutuhan ${t || k}. Struktur informasi transparan, jalur akses stabil, dan proses registrasi ringkas.`,
      (b, k, t) => `Akses portal terverifikasi ${b} dengan performa server optimal. Solusi ${k} terkurasi yang dirancang demi kenyamanan dan keamanan pengguna.`,
      (b, k, t) => `Butuh referensi lengkap seputar ${k}? ${b} menyajikan detail layanan, keunggulan fitur, serta jalur masuk resmi yang selalu siap digunakan.`,
      (b, k, t) => `Rasakan kualitas layanan premium bersama ${b}. Semua fitur ${k} tersusun rapi dalam satu ekosistem yang cepat, aman, dan profesional.`
    ]
  },
  'template-04': {
    profile: 'editorial',
    angle: 'Portal Editorial, Panduan Mendalam & Layanan Interaktif',
    ctaDefault: (b) => `GABUNG ${b} SEKARANG`,
    titlePatterns: [
      (b, k, t, y) => `${b} : Portal Resmi ${k}, Panduan Lengkap & Bantuan 24 Jam`,
      (b, k, t, y) => `Mengenal ${b} — Informasi ${k} Terkini & Jalur Akses Resmi ${y}`,
      (b, k, t, y) => `${b} Studio Portal | Layanan ${k} Responsif & Dukungan Nonstop`,
      (b, k, t, y) => `Pusat Informasi ${b}: Solusi ${k} Modern dengan Transparansi Penuh`,
      (b, k, t, y) => `${b} Official Guide — Semua yang Perlu Diketahui Tentang ${k}`
    ],
    descPatterns: [
      (b, k, t) => `${b} adalah portal resmi yang menyediakan informasi menyeluruh serta akses cepat untuk ${k}, didukung tim layanan pelanggan ramah 24 jam nonstop.`,
      (b, k, t) => `Pelajari fitur unggulan dan panduan lengkap ${b} seputar ${t || k}. Tampilan editorial rapi, pembaruan rutin, dan akses stabil di semua browser.`,
      (b, k, t) => `Hubungi dan akses layanan ${b} kapan saja dengan koneksi lancar. Temukan kemudahan menjelajahi ${k} dengan standar keamanan enkripsi modern.`,
      (b, k, t) => `${b} menggabungkan kenyamanan navigasi, informasi ${k} yang jelas, dan dukungan teknis responsif agar pengalaman pengguna selalu optimal.`,
      (b, k, t) => `Temukan jalur resmi ${b} untuk ${k} hari ini. Layanan transparan, proses praktis, dan informasi terstruktur untuk pengguna baru maupun lama.`
    ]
  },
  'template-05': {
    profile: 'showcase',
    angle: 'Brand Showcase, Komunitas Aktif & Koleksi Terpopuler',
    ctaDefault: (b) => `DAFTAR AKUN ${b}`,
    titlePatterns: [
      (b, k, t, y) => `${b} — Showcase Resmi ${k} & Pilihan Favorit Pengguna ${y}`,
      (b, k, t, y) => `Komunitas & Portal ${b}: Pengalaman ${k} Terlengkap Hari Ini`,
      (b, k, t, y) => `${b} Official Showcase | Akses ${k} Praktis & Ulasan Member`,
      (b, k, t, y) => `Temukan Keunggulan ${b} — Destinasi ${k} Terpercaya & Responsif`,
      (b, k, t, y) => `${b} Hub ${y}: Layanan ${k} Cepat, Transparan & Ramah Pengguna`
    ],
    descPatterns: [
      (b, k, t) => `${b} menghadirkan showcase layanan ${k} terlengkap dengan tampilan menarik, akses super cepat, ulasan komunitas nyata, dan bantuan 24 jam penuh.`,
      (b, k, t) => `Bergabung bersama pengguna aktif di ${b} untuk menikmati pengalaman ${t || k} yang praktis, aman, dan dirancang mulus di layar ponsel maupun desktop.`,
      (b, k, t) => `Cari portal ${k} yang terpercaya dan mudah dinavigasi? ${b} menyediakan jalur akses resmi, informasi transparan, dan layanan responsif setiap hari.`,
      (b, k, t) => `${b} memadukan desain showcase modern dengan kemudahan penggunaan untuk ${k}. Daftar cepat dalam hitungan detik dan nikmati seluruh fiturnya.`,
      (b, k, t) => `Lihat detail lengkap ${b} dan alasan banyak pengguna memilih layanan ${k} kami. Performa stabil, privasi terjaga, dan support siap membantu 24/7.`
    ]
  }
};

function getProfileForTemplate(templateId, styleProfile) {
  if (TEMPLATE_PROFILES[templateId]) return TEMPLATE_PROFILES[templateId];
  const byStyle = Object.values(TEMPLATE_PROFILES).find(p => p.profile === styleProfile);
  return byStyle || TEMPLATE_PROFILES['template-01'];
}

function applyTitleStyleModifier(titles, style, brand, keyword) {
  if (!style || style === 'balanced') return titles;
  if (style === 'short') {
    return titles.map((t, i) => {
      const variants = [
        `${brand} — ${keyword} Resmi`,
        `${brand} | Akses ${keyword} Cepat`,
        `Portal Resmi ${brand} (${keyword})`,
        `${brand}: Solusi ${keyword} Modern`,
        `${brand} Official — ${keyword}`
      ];
      return variants[i] || t;
    });
  }
  if (style === 'editorial') {
    return titles.map((t, i) => {
      const variants = [
        `Panduan Lengkap ${brand}: Mengenal Layanan ${keyword} Secara Mendalam`,
        `Ulasan Resmi ${brand} — Fitur, Keamanan & Keunggulan ${keyword}`,
        `Mengapa Memilih ${brand} untuk ${keyword}? Simak Penjelasan Lengkapnya`,
        `Profil Platform ${brand} | Standar Baru di Dunia ${keyword}`,
        `Informasi Terkini ${brand}: Cara Memaksimalkan Layanan ${keyword}`
      ];
      return variants[i] || t;
    });
  }
  if (style === 'conversion') {
    return titles.map((t, i) => {
      const variants = [
        `Daftar ${brand} Sekarang — Akses ${keyword} Resmi & Cepat 24 Jam`,
        `${brand} Resmi: Mulai Pengalaman ${keyword} Tanpa Hambatan Hari Ini`,
        `Akses Langsung ${brand} | Layanan ${keyword} Praktis & Terpercaya`,
        `Gabung di ${brand} — Portal ${keyword} Responsif dengan Support 24/7`,
        `${brand} Link Resmi — Registrasi Cepat & Fitur ${keyword} Lengkap`
      ];
      return variants[i] || t;
    });
  }
  return titles;
}

function generateTitles({ brand, keyword, topic, templateId = 'template-01', styleProfile, style = 'balanced' }) {
  const b = String(brand || 'Brand').trim();
  const k = String(keyword || b).trim();
  const t = String(topic || `Landing page resmi ${b}`).trim();
  const year = String(new Date().getFullYear());
  const prof = getProfileForTemplate(templateId, styleProfile);
  let titles = prof.titlePatterns.map(fn => fn(b, k, t, year));
  titles = applyTitleStyleModifier(titles, style, b, k);
  return titles.map((text, idx) => ({
    id: `title-${idx + 1}`,
    label: `Title ${idx + 1}`,
    text: text.replace(/\s+/g, ' ').trim(),
    length: text.trim().length,
    templateProfile: prof.profile
  }));
}

function generateMetaDescriptions({ brand, keyword, topic, templateId = 'template-01', styleProfile }) {
  const b = String(brand || 'Brand').trim();
  const k = String(keyword || b).trim();
  const t = String(topic || '').trim();
  const prof = getProfileForTemplate(templateId, styleProfile);
  return prof.descPatterns.map((fn, idx) => {
    const text = fn(b, k, t).replace(/\s+/g, ' ').trim();
    return {
      id: `desc-${idx + 1}`,
      label: `Description ${idx + 1}`,
      text,
      length: text.length,
      templateProfile: prof.profile
    };
  });
}

function generateImageAlts({ brand, keyword, topic }) {
  const b = String(brand || 'Brand').trim();
  const k = String(keyword || b).trim();
  const topicClean = String(topic || '').replace(/^landing page\s*/i, '').trim();
  return {
    hero: topicClean ? `${b} ${topicClean} banner utama` : `${b} ${k} landing page resmi`,
    image1: `${b} tampilan fitur unggulan ${k}`,
    image2: `${b} panduan akses mobile dan desktop ${k}`,
    image3: `${b} layanan pelanggan resmi dan keamanan ${k}`
  };
}

function generateFaqs({ brand, keyword, topic, domain }) {
  const b = String(brand || 'Brand').trim();
  const k = String(keyword || b).trim();
  const host = String(domain || '').replace(/^https?:\/\//i, '').replace(/\/.*$/, '') || `${b.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`;
  return [
    {
      q: `Apa itu ${b} dan layanan utama apa saja yang tersedia?`,
      a: `${b} adalah platform resmi yang berfokus pada layanan ${k} dengan antarmuka responsif, navigasi sederhana, serta performa stabil di smartphone maupun desktop.`
    },
    {
      q: `Bagaimana cara mengakses halaman resmi ${b} dengan aman?`,
      a: `Pastikan Anda selalu mengakses ${b} melalui domain resmi ${host}. Menyimpan alamat resmi pada bookmark browser membantu memastikan koneksi tetap cepat dan aman.`
    },
    {
      q: `Apakah ${b} nyaman diakses melalui perangkat mobile Android dan iOS?`,
      a: `Ya, seluruh halaman ${b} dirancang mobile-friendly dan responsif sehingga menyesuaikan ukuran layar HP, tablet, laptop, hingga komputer desktop tanpa mengurangi kecepatan muat.`
    },
    {
      q: `Apakah tersedia layanan bantuan pelanggan di ${b}?`,
      a: `Tersedia. Tim dukungan pelanggan ${b} bersiaga 24 jam penuh untuk membantu menjawab pertanyaan seputar pendaftaran, panduan fitur ${k}, maupun kendala teknis.`
    },
    {
      q: `Bagaimana standar keamanan data pengguna di ${b}?`,
      a: `${b} menerapkan protokol enkripsi SSL modern dan sistem verifikasi berlapis agar privasi data serta aktivitas pengguna selalu terlindungi dengan baik.`
    }
  ];
}

function formatReadyArticleAsHtml(rawArticle) {
  const text = String(rawArticle || '').trim();
  if (!text) return '';
  // If user already supplied HTML tags, preserve them verbatim (NEVER alter user's ready article!)
  if (/<(?:p|h1|h2|h3|ul|ol|div|section|article|blockquote)\b/i.test(text)) {
    return text;
  }
  // Convert plain text paragraphs / headings into clean semantic HTML without changing a single word
  const blocks = text.split(/\n{2,}/).map(b => b.trim()).filter(Boolean);
  return blocks.map(block => {
    const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length === 1 && lines[0].startsWith('### ')) {
      return `<h3>${escapeHtml(lines[0].slice(4))}</h3>`;
    }
    if (lines.length === 1 && lines[0].startsWith('## ')) {
      return `<h2>${escapeHtml(lines[0].slice(3))}</h2>`;
    }
    if (lines.every(l => /^[-*•]\s+/.test(l))) {
      return `<ul>\n${lines.map(l => `  <li>${escapeHtml(l.replace(/^[-*•]\s+/, ''))}</li>`).join('\n')}\n</ul>`;
    }
    return `<p>${lines.map(escapeHtml).join('<br>')}</p>`;
  }).join('\n\n');
}

function buildArticleVersion(versionIndex, { brand, keyword, topic, title, domain, brief, referenceArticle, templateId, styleProfile }) {
  const b = String(brand || 'Brand').trim();
  const k = String(keyword || b).trim();
  const t = String(topic || `Layanan resmi ${k} di ${b}`).trim();
  const d = String(domain || '').trim() || '#';
  const prof = getProfileForTemplate(templateId, styleProfile);
  const ctaText = prof.ctaDefault(b);

  const briefSentences = String(brief || '').trim();
  const refSummary = String(referenceArticle || '').trim()
    ? String(referenceArticle).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 260)
    : '';

  const angles = [
    {
      name: 'Authority & Comprehensive Guide',
      intro: `${b} hadir sebagai destinasi utama untuk ${k} yang memadukan kecepatan akses, tampilan responsif, serta kejelasan informasi dalam satu portal resmi. ${briefSentences ? briefSentences : `Melalui pendekatan modern pada ${t}, pengguna dapat menjelajahi seluruh fitur unggulan secara nyaman dari perangkat apa pun.`}`,
      h2a: `Mengenal Keunggulan Utama ${b} untuk ${k}`,
      p2a: `Dalam memilih platform ${k}, kestabilan sistem dan kemudahan navigasi menjadi faktor penentu kenyamanan jangka panjang. <a href="${escapeHtml(d)}">${escapeHtml(b)}</a> merancang arsitektur halaman yang ringan agar setiap menu, informasi layanan, dan fitur penting dapat diakses dalam hitungan detik tanpa hambatan teknis.`,
      h3a: `Pengalaman Lintas Perangkat yang Konsisten`,
      p3a: `Baik dibuka melalui smartphone Android, iOS, tablet, maupun komputer desktop, tata letak ${b} secara otomatis beradaptasi menjaga keterbacaan teks dan kemudahan interaksi. Hal ini menjadikan aktivitas harian seputar ${k} terasa jauh lebih efisien.`,
      h2b: `Fitur & Nilai Tambah Layanan ${b}`,
      bullets: [
        `<strong>Akses Cepat &amp; Stabil:</strong> Infrastruktur server teroptimasi menjaga waktu muat tetap singkat bahkan saat trafik tinggi.`,
        `<strong>Struktur Informasi Transparan:</strong> Seluruh panduan ${k}, detail layanan, dan kanal resmi tersusun rapi dan mudah dipahami.`,
        `<strong>Perlindungan Privasi Berlapis:</strong> Koneksi terenkripsi membantu menjaga keamanan data akun dan kenyamanan berinteraksi.`,
        `<strong>Dukungan Pelanggan 24 Jam:</strong> Tim bantuan ramah siap mendampingi pertanyaan teknis maupun panduan pengguna baru kapan saja.`
      ],
      h2c: `Langkah Praktis Memulai di ${b}`,
      p2c: `${refSummary ? `Mengacu pada fokus utama layanan (${escapeHtml(refSummary)}...), ` : ''}proses bergabung di ${b} dirancang sangat ringkas. Pengguna cukup mengakses jalur resmi, melengkapi informasi yang diperlukan, dan langsung terhubung ke seluruh fitur ${k} yang tersedia.`,
      conclusion: `Secara keseluruhan, ${b} menawarkan kombinasi ideal antara performa tinggi, desain yang nyaman dipandang, dan layanan responsif untuk kebutuhan ${k}. Kunjungi portal resmi ${b} sekarang dan rasakan langsung standar kualitasnya.`
    },
    {
      name: 'User Benefit & Speed Focused',
      intro: `Mencari akses ${k} yang cepat, ringkas, dan tidak membingungkan? ${b} dirancang khusus untuk menjawab kebutuhan pengguna modern yang mengutamakan efisiensi waktu serta keandalan layanan setiap hari. ${briefSentences}`,
      h2a: `Mengapa Banyak Pengguna Memilih ${b}?`,
      p2a: `Kenyamanan pengguna dimulai dari halaman pertama yang langsung menyajikan informasi relevan tanpa elemen yang mengganggu. <a href="${escapeHtml(d)}">${escapeHtml(b)}</a> berfokus pada kecepatan respon, kejelasan alur navigasi, serta pembaruan berkala agar layanan ${k} selalu mengikuti kebutuhan terkini.`,
      h3a: `Optimal untuk Koneksi Mobile Harian`,
      p3a: `Banyak pengguna mengakses ${k} langsung dari ponsel di tengah aktivitas. Karena itu, ${b} mengoptimalkan aset halaman agar tetap hemat kuota namun tetap menampilkan visual tajam dan tombol aksi yang mudah dijangkau.`,
      h2b: `Ringkasan Manfaat Utama di ${b}`,
      bullets: [
        `<strong>Navigasi Intuitif:</strong> Temukan informasi ${k} dan layanan terkait hanya dalam beberapa klik.`,
        `<strong>Ketersediaan Akses 24/7:</strong> Portal resmi ${b} aktif penuh sepanjang hari untuk melayani kebutuhan pengguna.`,
        `<strong>Keamanan Terstandar:</strong> Penerapan protokol SSL modern memastikan komunikasi data berlangsung aman.`,
        `<strong>Respons Bantuan Cepat:</strong> Kanal customer care siap memberikan solusi praktis dan jelas tanpa antre panjang.`
      ],
      h2c: `Tips Memaksimalkan Layanan ${k} di ${b}`,
      p2c: `Agar pengalaman menggunakan ${b} semakin optimal, pastikan Anda menggunakan browser versi terbaru, menyimpan tautan domain resmi pada bookmark, serta memanfaatkan pusat bantuan apabila memerlukan panduan lanjutan seputar ${t}.`,
      conclusion: `Dengan fokus pada kecepatan, kemudahan, dan transparansi, ${b} menjadi mitra tepat untuk kebutuhan ${k} Anda. Segera mulai pengalaman Anda bersama ${b} hari ini.`
    },
    {
      name: 'Trust, Security & Editorial Review',
      intro: `Kepercayaan dibangun melalui konsistensi layanan dan kejelasan informasi. ${b} hadir membawa standar profesional pada ekosistem ${k} dengan tata kelola sistem yang tertata, aman, dan berorientasi penuh pada kepuasan pengguna. ${briefSentences}`,
      h2a: `Standar Kualitas & Keandalan Platform ${b}`,
      p2a: `Setiap komponen pada portal <a href="${escapeHtml(d)}">${escapeHtml(b)}</a> dikembangkan dengan prinsip keandalan jangka panjang. Mulai dari struktur navigasi, penyajian konten ${k}, hingga sistem keamanan akun, seluruhnya disusun agar pengguna merasa tenang sejak kunjungan pertama.`,
      h3a: `Transparansi Informasi & Panduan Terstruktur`,
      p3a: `Pengguna baru maupun berpengalaman dapat dengan mudah menelusuri informasi penting terkait ${t} melalui bagian panduan dan FAQ resmi yang selalu diperbarui secara berkala.`,
      h2b: `Pilar Utama Keunggulan ${b}`,
      bullets: [
        `<strong>Integritas Sistem Terjaga:</strong> Pemantauan stabilitas dilakukan rutin demi menjaga performa layanan ${k}.`,
        `<strong>Desain Bersih &amp; Profesional:</strong> Tata letak modern yang nyaman dibaca di berbagai ukuran layar.`,
        `<strong>Proses Registrasi Praktis:</strong> Alur pendaftaran jelas tanpa langkah berbelit-belit.`,
        `<strong>Tim Support Berpengalaman:</strong> Bantuan aktif 24 jam dengan komunikasi ramah dan solutif.`
      ],
      h2c: `Komitmen Jangka Panjang ${b} untuk Pengguna`,
      p2c: `Sebagai bagian dari komitmen terhadap kualitas, ${b} terus menyempurnakan fitur ${k} berdasarkan masukan komunitas. Setiap pembaruan diarahkan untuk meningkatkan kecepatan akses dan kemudahan interaksi di semua platform.`,
      conclusion: `Memilih ${b} berarti memilih ketenangan, keamanan, dan kualitas layanan yang konsisten di bidang ${k}. Jadilah bagian dari komunitas resmi ${b} sekarang juga.`
    },
    {
      name: 'Modern Digital Experience',
      intro: `Era digital menuntut layanan yang serba cepat sekaligus mudah digunakan. ${b} menggabungkan teknologi antarmuka mutakhir dengan layanan ${k} yang lengkap untuk menghadirkan pengalaman online yang mulus dari awal hingga akhir. ${briefSentences}`,
      h2a: `Transformasi Pengalaman ${k} Bersama ${b}`,
      p2a: `Tidak seperti halaman statis yang lambat, <a href="${escapeHtml(d)}">${escapeHtml(b)}</a> dirancang adaptif mengikuti kebiasaan pengguna saat ini. Setiap bagian—mulai dari informasi utama, katalog layanan, hingga akses bantuan—dapat dijangkau secara instan.`,
      h3a: `Kenyamanan Visual & Aksesibilitas`,
      p3a: `Kontras tipografi yang jelas, struktur heading yang teratur, serta dukungan penuh untuk perangkat layar sentuh membuat penjelajahan ${k} di ${b} tetap nyaman bahkan dalam sesi penggunaan panjang.`,
      h2b: `Keunggulan Teknis Platform ${b}`,
      bullets: [
        `<strong>Performa Ringan:</strong> Dioptimalkan agar tetap cepat diakses di jaringan 4G, 5G, maupun Wi-Fi.`,
        `<strong>Kompatibilitas Luas:</strong> Berjalan mulus di Chrome, Safari, Edge, dan browser mobile populer lainnya.`,
        `<strong>Keamanan Berlapis:</strong> Melindungi privasi data pengguna melalui enkripsi standar industri.`,
        `<strong>Layanan Responsif:</strong> Bantuan pelanggan tersedia penuh 24 jam setiap hari.`
      ],
      h2c: `Akses Resmi ${b} Kapan Saja`,
      p2c: `Melalui satu portal terpusat, pengguna dapat mengakses seluruh pembaruan seputar ${t} tanpa perlu berpindah-pindah halaman. Semua kebutuhan ${k} telah terintegrasi secara rapi.`,
      conclusion: `${b} membuktikan bahwa layanan ${k} dapat berjalan cepat, aman, dan tetap sederhana digunakan. Mulai langkah Anda bersama ${b} melalui tombol akses resmi di halaman ini.`
    },
    {
      name: 'Direct & Action-Oriented Overview',
      intro: `${b} menyediakan jalur akses resmi bagi Anda yang menginginkan layanan ${k} lengkap, responsif, dan didukung bantuan profesional 24 jam. Semua informasi penting tersaji ringkas agar Anda dapat langsung memulai. ${briefSentences}`,
      h2a: `Apa yang Anda Dapatkan di Portal Resmi ${b}?`,
      p2a: `Begitu mengakses <a href="${escapeHtml(d)}">${escapeHtml(b)}</a>, Anda langsung terhubung ke ekosistem ${k} yang terstruktur dengan baik. Tanpa navigasi rumit, seluruh fitur utama siap digunakan baik dari ponsel maupun komputer.`,
      h3a: `Dirancang untuk Kemudahan Pengguna Baru & Aktif`,
      p3a: `Baik Anda baru mengenal ${b} maupun sudah menjadi pengguna setia, tata letak informatif pada halaman ini membantu menemukan layanan ${t} secara cepat dan akurat.`,
      h2b: `Alasan Utama Bergabung dengan ${b}`,
      bullets: [
        `<strong>Akses Resmi Tanpa Ribet:</strong> Satu pintu menuju seluruh layanan ${k} terverifikasi.`,
        `<strong>Kecepatan Respon Tinggi:</strong> Halaman ringan dengan stabilitas koneksi yang terjaga.`,
        `<strong>Privasi &amp; Keamanan Terjamin:</strong> Perlindungan data pengguna menjadi prioritas utama.`,
        `<strong>Customer Service 24/7:</strong> Siap membantu pertanyaan dan panduan setiap waktu.`
      ],
      h2c: `Siap Memulai Bersama ${b}?`,
      p2c: `Jangan lewatkan kemudahan akses yang ditawarkan ${b}. Pastikan Anda terhubung melalui domain resmi dan nikmati seluruh fitur ${k} dengan kenyamanan maksimal.`,
      conclusion: `Ringkas, cepat, dan dapat diandalkan—itulah standar layanan ${b} untuk ${k}. Klik tombol aksi resmi di bawah untuk langsung memulai.`
    }
  ];

  const a = angles[versionIndex % angles.length];
  const html = `<h2>${escapeHtml(a.h2a)}</h2>
<p>${a.p2a}</p>
<h3>${escapeHtml(a.h3a)}</h3>
<p>${escapeHtml(a.p3a)}</p>
<h2>${escapeHtml(a.h2b)}</h2>
<ul>
  ${a.bullets.map(item => `<li>${item}</li>`).join('\n  ')}
</ul>
<h2>${escapeHtml(a.h2c)}</h2>
<p>${a.p2c}</p>
<h3>Kesimpulan</h3>
<p>${escapeHtml(a.conclusion)}</p>`;

  const wordCount = (a.intro + ' ' + html.replace(/<[^>]+>/g, ' ')).split(/\s+/).filter(Boolean).length;

  return {
    id: `article-v${versionIndex + 1}`,
    version: versionIndex + 1,
    label: `Article Version ${versionIndex + 1}`,
    angle: a.name,
    h1: title || `${b} — ${k}`,
    intro: a.intro,
    articleHtml: html,
    ctaText,
    wordCount
  };
}

/**
 * Optional external LLM call (Gemini or OpenAI-compatible) if user configures an API key in Settings.
 * Falls back cleanly to built-in generator on any error or when offline.
 */
async function tryExternalLlmGenerate(aiConfig, promptText) {
  if (!aiConfig || !aiConfig.apiKey || !aiConfig.provider || aiConfig.provider === 'local') {
    return null;
  }
  try {
    if (aiConfig.provider === 'gemini') {
      const model = aiConfig.model || 'gemini-2.0-flash';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(aiConfig.apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: promptText }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.7 }
        })
      });
      if (!res.ok) return null;
      const json = await res.json();
      const raw = json?.candidates?.[0]?.content?.parts?.[0]?.text;
      return raw ? JSON.parse(raw) : null;
    }

    if (aiConfig.provider === 'openai') {
      const baseUrl = (aiConfig.baseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
      const model = aiConfig.model || 'gpt-4o-mini';
      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${aiConfig.apiKey}`
        },
        body: JSON.stringify({
          model,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: 'You are an expert Indonesian SEO copywriter. Always return valid JSON only.' },
            { role: 'user', content: promptText }
          ]
        })
      });
      if (!res.ok) return null;
      const json = await res.json();
      const raw = json?.choices?.[0]?.message?.content;
      return raw ? JSON.parse(raw) : null;
    }
  } catch {
    return null;
  }
  return null;
}

async function generateArticleVariations(params, count = 1, aiConfig = null) {
  const safeCount = [1, 3, 5].includes(Number(count)) ? Number(count) : 1;

  // If user supplied a ready-made article and explicitly chose ready mode, NEVER alter it!
  if (params.articleMode === 'ready' && params.readyArticle && String(params.readyArticle).trim()) {
    const preservedHtml = formatReadyArticleAsHtml(params.readyArticle);
    const words = preservedHtml.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
    return [{
      id: 'article-user',
      version: 1,
      label: 'Artikel User (Asli / Tidak Diubah)',
      angle: 'User Original Article (Preserved)',
      h1: params.title || `${params.brand} — ${params.keyword || params.brand}`,
      intro: params.intro || '',
      articleHtml: preservedHtml,
      ctaText: params.ctaText || `DAFTAR ${params.brand || 'RESMI'}`,
      wordCount: words,
      preserved: true
    }];
  }

  // Optional external LLM generation when configured
  if (aiConfig && aiConfig.apiKey && aiConfig.provider !== 'local') {
    const prompt = `Buat ${safeCount} variasi artikel SEO berbahasa Indonesia natural (bukan keyword stuffing) dalam format JSON:
{"variations":[{"angle":"...","intro":"1 paragraf intro natural","articleHtml":"HTML semantic berisi <h2>, <h3>, <p>, <ul><li>, kesimpulan","ctaText":"..."}]}
Brand: ${params.brand}
Domain: ${params.domain}
Keyword: ${params.keyword}
Topic: ${params.topic}
Title: ${params.title}
Template Style: ${params.templateId}
Brief: ${params.brief || '-'}
Reference: ${(params.referenceArticle || '').slice(0, 1200)}`;
    const llmResult = await tryExternalLlmGenerate(aiConfig, prompt);
    if (llmResult && Array.isArray(llmResult.variations) && llmResult.variations.length > 0) {
      return llmResult.variations.slice(0, safeCount).map((v, idx) => ({
        id: `article-ai-${idx + 1}`,
        version: idx + 1,
        label: `Article Version ${idx + 1} (AI)`,
        angle: v.angle || `AI Variation ${idx + 1}`,
        h1: params.title || `${params.brand} — ${params.keyword}`,
        intro: v.intro || '',
        articleHtml: v.articleHtml || '',
        ctaText: v.ctaText || `DAFTAR ${params.brand}`,
        wordCount: ((v.intro || '') + ' ' + (v.articleHtml || '').replace(/<[^>]+>/g, ' ')).split(/\s+/).filter(Boolean).length
      }));
    }
  }

  const results = [];
  for (let i = 0; i < safeCount; i++) {
    results.push(buildArticleVersion(i, params));
  }
  return results;
}

async function generateFullContentBundle(params, aiConfig = null) {
  const titles = generateTitles(params);
  const descriptions = generateMetaDescriptions(params);
  const chosenTitle = params.metaTitle && String(params.metaTitle).trim() ? String(params.metaTitle).trim() : titles[0].text;
  const chosenDesc = params.metaDescription && String(params.metaDescription).trim() ? String(params.metaDescription).trim() : descriptions[0].text;

  const variations = await generateArticleVariations(
    { ...params, title: chosenTitle },
    params.variationCount || 1,
    aiConfig
  );
  const chosenArticle = variations[0];
  const faqItems = (Array.isArray(params.faqItems) && params.faqItems.length > 0)
    ? params.faqItems
    : generateFaqs(params);
  const imageAlts = generateImageAlts(params);
  const prof = getProfileForTemplate(params.templateId, params.styleProfile);

  return {
    titles,
    descriptions,
    variations,
    selected: {
      metaTitle: chosenTitle,
      metaDescription: chosenDesc,
      h1: params.h1 && String(params.h1).trim() ? String(params.h1).trim() : chosenTitle,
      ogTitle: params.ogTitle && String(params.ogTitle).trim() ? String(params.ogTitle).trim() : chosenTitle,
      ogDescription: params.ogDescription && String(params.ogDescription).trim() ? String(params.ogDescription).trim() : chosenDesc,
      intro: params.intro !== undefined && String(params.intro).trim() ? String(params.intro).trim() : chosenArticle.intro,
      articleHtml: chosenArticle.articleHtml,
      faqItems,
      ctaText: params.ctaText && String(params.ctaText).trim() ? String(params.ctaText).trim() : prof.ctaDefault(params.brand || 'BRAND'),
      imageAlt: params.imageAlt && String(params.imageAlt).trim() ? String(params.imageAlt).trim() : imageAlts.hero,
      imageAlts
    }
  };
}

module.exports = {
  TEMPLATE_PROFILES,
  generateTitles,
  generateMetaDescriptions,
  generateImageAlts,
  generateFaqs,
  formatReadyArticleAsHtml,
  generateArticleVariations,
  generateFullContentBundle
};
