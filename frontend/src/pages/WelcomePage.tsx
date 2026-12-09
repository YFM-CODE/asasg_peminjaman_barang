import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Package } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../types';

function dashboardPathFor(role: UserRole): string {
  if (role === 'admin') return '/admin';
  if (role === 'petugas') return '/petugas';
  return '/peminjam';
}

const metrics = [
  { value: '3 Role', label: 'Admin, Petugas & Peminjam (RBAC)' },
  { value: 'Code 128', label: 'Barcode Unik Per Unit Stok' },
  { value: '3 Aktif', label: 'Batas Kuota Peminjaman Siswa' },
  { value: 'Rp 2.000', label: 'Denda Otomatis / Hari / Unit' },
];

const roleTiers = [
  {
    tag: 'PORTAL SISWA',
    title: 'Role Peminjam',
    subtitle: 'Pengajuan mandiri yang cepat dengan pantauan kuota & denda transparan.',
    isFeatured: false,
    ribbon: null,
    ctaLabel: 'Masuk sebagai Peminjam',
    features: [
      'Katalog alat praktikum tersedia (stok > 0)',
      'Ajukan peminjaman dengan validasi maks 3 aktif',
      'Blokir otomatis jika masih ada denda belum lunas',
      'Batalkan pengajuan menunggu & cetak bukti pribadi',
      'Isolasi data ketat anti-IDOR per akun siswa',
    ],
  },
  {
    tag: 'LOKET HARIAN',
    title: 'Role Petugas',
    subtitle: 'Operasional serah-terima alat laboratorium, scan barcode & cetak struk.',
    isFeatured: true,
    ribbon: 'LOKET OPERASIONAL',
    ctaLabel: 'Masuk sebagai Petugas',
    features: [
      'Dashboard antrean menunggu & daftar terlambat',
      'Setujui (stok berkurang atomik) atau Tolak dengan alasan',
      'Proses pengembalian + kalkulator denda live',
      'Loket pelunasan denda & cetak struk bukti transaksi',
      'Scan & cek stok barcode unit (USB / Kamera F2)',
    ],
  },
  {
    tag: 'BACKOFFICE PENUH',
    title: 'Role Admin',
    subtitle: 'Kendali penuh master data, barcode unit, laporan, audit log & backup SQL.',
    isFeatured: false,
    ribbon: null,
    ctaLabel: 'Masuk sebagai Admin',
    features: [
      'CRUD penuh User, Kategori, Barang, Pinjam & Kembali',
      'Auto-generate kode urut (gap-reuse) & cetak label A4',
      'Manajemen Sistem Denda & rekap tunggakan per siswa',
      'Export laporan Excel (.xlsx), PDF (.pdf) & Backup .sql',
      'Audit trail lengkap dari Trigger SQL & aksi admin',
    ],
  },
];

const faqs = [
  {
    q: 'Bagaimana alur peminjaman dan pengembalian alat di Lab RPL?',
    a: 'Peminjam memilih alat di katalog lalu mengajukan pinjaman (status: menunggu). Petugas memverifikasi dan menyetujui (stok berkurang otomatis). Saat alat dikembalikan, Petugas memproses pengembalian sehingga trigger SQL otomatis mengembalikan stok, menghitung denda bila terlambat, dan mencetak struk.',
  },
  {
    q: 'Apa yang terjadi jika peminjam masih memiliki denda belum lunas?',
    a: 'Sistem otomatis memblokir pengajuan peminjaman baru sampai tunggakan denda dilunasi di loket Petugas/Admin. Begitu status denda diubah menjadi LUNAS, akses pengajuan langsung terbuka kembali.',
  },
  {
    q: 'Bagaimana sistem barcode per unit bekerja?',
    a: 'Setiap stok barang otomatis memiliki kode barcode Code 128 unik (misalnya BRG-001-01 s.d. BRG-001-10). Admin dapat mencetak seluruh stiker label pada kertas A4 lalu memindainya lewat scanner USB maupun kamera browser (F2).',
  },
  {
    q: 'Apa saja akun uji yang dapat digunakan?',
    a: 'Admin: admin / admin123 · Petugas: petugas1 / petugas123 · Peminjam: siswa1 / siswa123 (atau siswa2 / siswa123 untuk menguji status blokir denda belum lunas).',
  },
];

export const WelcomePage: React.FC = () => {
  const { user } = useAuth();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const primaryHref = user ? dashboardPathFor(user.role) : '/login';
  const primaryLabel = user ? 'Buka Dashboard' : 'Masuk ke Sistem';

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="saas-page">
      <header className="saas-header">
        <div className="saas-header-inner">
          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div className="sidebar-logo">
              <Package size={19} />
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--saas-dark)', lineHeight: 1.2 }}>
                Lab RPL Inv
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--saas-muted)' }}>SMK PGRI 2 Ponorogo</div>
            </div>
          </Link>

          <nav className="saas-nav-menu" aria-label="Navigasi Utama">
            <a href="#beranda" className="saas-nav-item" onClick={(e) => { e.preventDefault(); scrollTo('beranda'); }}>
              Beranda
            </a>
            <a href="#section-peran" className="saas-nav-item" onClick={(e) => { e.preventDefault(); scrollTo('section-peran'); }}>
              Peran &amp; Fitur
            </a>
            <a href="#section-faq" className="saas-nav-item" onClick={(e) => { e.preventDefault(); scrollTo('section-faq'); }}>
              Panduan (FAQ)
            </a>
          </nav>

          <Link to={primaryHref} className="btn-saas-primary" style={{ padding: '9px 18px', fontSize: '0.85rem' }}>
            {primaryLabel}
          </Link>
        </div>
      </header>

      {/* Hero Section ala Hostinger */}
      <section id="beranda" className="saas-hero">
        <div className="saas-container saas-hero-grid">
          <div>
            <div className="saas-badge-pill">
              <span className="live-dot" />
              <span>Sistem Aktif • Laboratorium RPL SMK PGRI 2 Ponorogo</span>
            </div>
            <h1 className="saas-hero-title">
              Kelola Peminjaman &amp; <span>Barcode Alat Lab</span> Lebih Cepat &amp; Akurat
            </h1>
            <p className="saas-hero-subtitle">
              Platform manajemen inventaris laboratorium terpadu dengan pelacakan barcode Code 128 per unit, kontrol kuota otomatis, sistem denda transparan, dan audit log real-time.
            </p>
            <ul className="saas-check-list">
              <li>
                <span className="check-icon">✓</span>
                <span>Barcode Code 128 unik per unit stok + cetak label A4 &amp; scan USB/Kamera</span>
              </li>
              <li>
                <span className="check-icon">✓</span>
                <span>Transaksi ACID (FOR UPDATE), Trigger otomatis, &amp; validasi maks 3 pinjaman aktif</span>
              </li>
              <li>
                <span className="check-icon">✓</span>
                <span>Sistem Denda Rp 2.000/hari/unit, blokir otomatis tunggakan, cetak struk &amp; backup .sql</span>
              </li>
            </ul>
            <div className="saas-hero-actions">
              <Link to={primaryHref} className="btn-saas-primary">
                {primaryLabel} Sekarang →
              </Link>
              <button type="button" className="btn-saas-outline" onClick={() => scrollTo('section-faq')}>
                Panduan Singkat (FAQ)
              </button>
            </div>
            <div className="saas-trust-note">
              Didukung PHP 8.5 OOP, MariaDB InnoDB, React TypeScript, JsBarcode &amp; ZXing Scanner.
            </div>
          </div>

          <div className="hero-mockup-card">
            <div className="mockup-top-bar">
              <div className="mockup-dots">
                <span style={{ background: '#ef4444' }} />
                <span style={{ background: '#f59e0b' }} />
                <span style={{ background: '#10b981' }} />
              </div>
              <span className="mockup-status-tag">LIVE INVENTORY • RBAC</span>
            </div>

            <div className="hero-illustration-wrap">
              <img
                src="/images/welcome-lab-hero.svg"
                alt="Ilustrasi Sistem Inventaris & Barcode Code 128 Lab RPL"
                className="hero-illustration-img"
              />
            </div>

            <div className="mockup-stats-row">
              <div className="mockup-stat-box">
                <div className="mockup-stat-label">Pelacakan Fisik</div>
                <div className="mockup-stat-val" style={{ color: 'var(--saas-primary)' }}>
                  Code 128
                </div>
              </div>
              <div className="mockup-stat-box">
                <div className="mockup-stat-label">Keamanan Sesi</div>
                <div className="mockup-stat-val">HttpOnly + RBAC</div>
              </div>
            </div>

            <div className="mockup-bars-box">
              <div className="mockup-bars-title">Status Arsitektur &amp; Integritas Data</div>
              <div>
                <div className="mockup-bar-head">
                  <span>Integritas Stok &amp; Trigger SQL</span>
                  <span>100% Aktif</span>
                </div>
                <div className="mockup-bar-track">
                  <div className="mockup-bar-fill" style={{ width: '100%', background: '#673de6' }} />
                </div>
              </div>
              <div>
                <div className="mockup-bar-head">
                  <span>Barcode Unik Per Unit (barang_unit)</span>
                  <span>Siap Scan</span>
                </div>
                <div className="mockup-bar-track">
                  <div className="mockup-bar-fill" style={{ width: '94%', background: '#00b090' }} />
                </div>
              </div>
              <div>
                <div className="mockup-bar-head">
                  <span>Proteksi Anti-IDOR &amp; Rate Limiter</span>
                  <span>Terlindungi</span>
                </div>
                <div className="mockup-bar-track">
                  <div className="mockup-bar-fill" style={{ width: '100%', background: '#4f46e5' }} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Metrics Strip */}
      <section className="saas-metrics-section">
        <div className="saas-metrics-grid">
          {metrics.map((m) => (
            <div key={m.label} className="saas-metric-card">
              <div className="saas-metric-num">{m.value}</div>
              <div className="saas-metric-label">{m.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* 3 Role Tiers */}
      <section id="section-peran" className="saas-section">
        <div className="saas-section-header">
          <h2 className="saas-section-title">Ringkasan Fitur &amp; Peran Pengguna</h2>
          <p className="saas-section-desc">
            Akses sistem dipisahkan secara tegas sesuai tugas masing-masing peran untuk menjaga akurasi stok dan keamanan data.
          </p>
        </div>

        <div className="tier-grid">
          {roleTiers.map((tier) => (
            <div key={tier.title} className={`tier-card ${tier.isFeatured ? 'is-featured' : ''}`}>
              {tier.ribbon && <div className="tier-ribbon">{tier.ribbon}</div>}
              <div>
                <span className="tier-role-tag">{tier.tag}</span>
                <h3 className="tier-title">{tier.title}</h3>
                <p className="tier-subtitle">{tier.subtitle}</p>
                <ul className="tier-feature-list">
                  {tier.features.map((f) => (
                    <li key={f}>
                      <span className="check-icon">✓</span>
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                to={primaryHref}
                className={tier.isFeatured ? 'btn-saas-primary' : 'btn-saas-outline'}
                style={{ width: '100%' }}
              >
                {tier.ctaLabel}
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ Accordion */}
      <section id="section-faq" className="saas-section saas-section-alt">
        <div className="saas-section-header">
          <h2 className="saas-section-title">Panduan Singkat (FAQ)</h2>
          <p className="saas-section-desc">
            Informasi cepat mengenai alur peminjaman, aturan denda, dan pemindaian barcode di Lab RPL.
          </p>
        </div>

        <div className="faq-container">
          {faqs.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={faq.q} className="faq-item">
                <button
                  type="button"
                  className="faq-question"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                >
                  <span>{faq.q}</span>
                  <span>{isOpen ? '▴' : '▾'}</span>
                </button>
                {isOpen && <div className="faq-answer">{faq.a}</div>}
              </div>
            );
          })}
        </div>
      </section>

      <footer className="saas-footer">
        <div className="saas-footer-inner">
          <div>
            <strong style={{ color: '#ffffff' }}>Lab RPL Inv</strong> · SMK PGRI 2 Ponorogo · Aplikasi Peminjaman Barang &amp; Barcode
          </div>
          <Link to={primaryHref} style={{ color: '#c4b5fd', fontWeight: 700 }}>
            {primaryLabel} →
          </Link>
        </div>
      </footer>
    </div>
  );
};
