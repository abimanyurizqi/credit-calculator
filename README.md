# 🏦 Kalkulator Cicilan Kredit — Sales Tool

Aplikasi web kalkulator cicilan kredit yang lengkap dan siap pakai untuk tim sales. Menghitung angsuran dengan bunga flat maupun berjenjang, dilengkapi tabel amortisasi, grafik, dan fitur ekspor.

---

## ✨ Fitur

| Fitur | Keterangan |
|---|---|
| 🧮 Bunga Flat | Hitung cicilan tetap per bulan |
| 📊 Bunga Berjenjang | Rate berbeda per periode (configurable) |
| 📋 Tabel Angsuran | Detail pokok, bunga, sisa per bulan |
| 📈 Grafik Chart.js | Visualisasi pokok vs bunga vs sisa |
| 📤 Export PDF | Format profesional siap cetak |
| 📊 Export Excel | Tabel siap kirim ke klien |
| 💬 Share WhatsApp | Teks ringkasan otomatis |
| 📋 Copy Clipboard | Salin ringkasan ke clipboard |
| 🔗 Shareable Link | URL berparameter, bisa dibagikan |
| 💾 Auto-Save | Input tersimpan di localStorage |
| 🏍️ Template Produk | Motor, Elektronik, Mobil, KPR |
| 📱 Responsive | Mobile-first design |

---

## 🚀 Cara Menjalankan

### Prasyarat
- Node.js v18+ (atau Docker)

### 1. Install & Jalankan (Node.js)

```bash
# Clone / extract project
cd credit-calculator

# Install dependencies
npm install

# Jalankan server (http://localhost:3000)
npm run dev
```

Buka browser: **http://localhost:3000**

---

### 2. Jalankan dengan Docker

```bash
# Build dan jalankan
docker compose up -d

# Lihat log
docker compose logs -f app

# Stop
docker compose down
```

---

## 🧪 Menjalankan Test

```bash
npm test
```

**Output yang diharapkan:**
```
PASS tests/calculator.test.js
  parseInput()       ✓ 9 tests
  calculateFlat()    ✓ 5 tests
  calculateTiered()  ✓ 11 tests
  generateSchedule() ✓ 5 tests
  calculate()        ✓ 9 tests
  Edge cases         ✓ 6 tests

Tests: 45 passed, 45 total
```

---

## 📁 Struktur Proyek

```
credit-calculator/
├── public/
│   └── index.html          # Frontend (HTML + Tailwind + Chart.js)
├── src/
│   ├── calculator.js       # Core logic (shared frontend & tests)
│   └── server.js           # Express server
├── tests/
│   └── calculator.test.js  # Jest unit tests (45 test cases)
├── package.json
├── Dockerfile
├── docker-compose.yml
└── README.md
```

---

## 🧠 Logika Perhitungan

### Bunga Flat

```
Pokok           = Harga - DP
Monthly Principal = Pokok / Tenor
Total Interest  = Pokok × Rate% × (Tenor / 12)
Monthly Interest = Total Interest / Tenor
Monthly Install = Monthly Principal + Monthly Interest
Total Payment   = Monthly Install × Tenor
```

**Contoh:** Pokok Rp 12.000.000, tenor 24 bulan, bunga 12%/thn

```
Monthly Principal = 12,000,000 / 24         = Rp 500,000
Total Interest    = 12,000,000 × 12% × 2    = Rp 2,880,000
Monthly Interest  = 2,880,000 / 24          = Rp 120,000
Monthly Install   = 500,000 + 120,000       = Rp 620,000
Total Payment     = 620,000 × 24            = Rp 14,880,000
```

---

### Bunga Berjenjang (Tiered)

```
Pokok tetap per bulan = Pokok / Tenor
Bunga per bulan       = Sisa Pokok × (Rate Tier / 100 / 12)
Angsuran per bulan    = Pokok + Bunga (berbeda-beda setiap bulan)
```

**Contoh:** Pokok Rp 6.000.000, tenor 12 bln, tier 1–6 = 12%/thn, tier 7–12 = 6%/thn

| Bln | Sisa Awal | Pokok | Bunga | Angsuran |
|-----|-----------|-------|-------|----------|
| 1   | 6,000,000 | 500,000 | 60,000 | 560,000 |
| 6   | 2,500,000 | 500,000 | 25,000 | 525,000 |
| 7   | 2,000,000 | 500,000 | 10,000 | 510,000 |
| 12  | 500,000   | 500,000 | 2,500  | 502,500 |

---

## 🏷️ Template Produk

| Template | Harga | DP | Tenor | Bunga |
|---|---|---|---|---|
| 🏍️ Motor | Rp 18.000.000 | Rp 3.000.000 | 24 bln | 10% Flat |
| 📱 Elektronik | Rp 8.000.000 | Rp 1.000.000 | 12 bln | 0% Flat |
| 🚗 Mobil | Rp 200.000.000 | Rp 40.000.000 | 48 bln | 8% Flat |
| 🏠 KPR | Rp 500.000.000 | Rp 100.000.000 | 120 bln | Berjenjang |

---

## 🔌 API Endpoint (Opsional)

Server juga menyediakan endpoint REST:

```
POST /api/calculate
Content-Type: application/json

{
  "harga": 10000000,
  "dp": 2000000,
  "tenor": 12,
  "rate": 12,
  "interestType": "flat",
  "tiers": []
}
```

Response:
```json
{
  "success": true,
  "data": {
    "pokok": 8000000,
    "monthlyInstallment": 746666.67,
    "totalInterest": 960000,
    "totalPayment": 8960000,
    "schedule": [...]
  }
}
```

---

## 📜 Scripts

```bash
npm run dev     # Jalankan development server (port 3000)
npm run start   # Jalankan production server
npm run test    # Jalankan semua unit test
```

---

## ⚠️ Disclaimer

Kalkulator ini hanya untuk simulasi dan perkiraan. Angka final tergantung kebijakan dan ketentuan lembaga pembiayaan masing-masing.

---

*Built with ❤️ for Sales Teams*
