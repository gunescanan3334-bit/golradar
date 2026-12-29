# GolRadar — Canlı Futbol İstatistik Programı (Web + Mobil + API)

Bu proje **Node.js Backend (Canlı Simülasyon + Gerçek API Adaptörü)**, **Modern Web + PWA Arayüzü** ve **React Native (Expo) Mobil Uygulaması** içerir.

## Klasör Yapısı
- `backend/` — Express API, Server-Sent Events (`/api/stream`) ve Canlı Futbol Simülasyon Motoru
- `web/` — Vite + React tabanlı modern web paneli (mobil tarayıcılardan PWA olarak da kurulabilir)
- `mobile/` — React Native (Expo) iOS & Android mobil uygulaması

## Kurulum ve Çalıştırma

### 1. Backend (API & Canlı Simülasyon)
```bash
cd backend
npm install
npm start
```
API `http://localhost:4000` adresinde başlar.
> **Gerçek Veri Kaynağı Bağlama:** `backend/.env.example` dosyasını `.env` olarak kopyalayıp `FOOTBALL_API_KEY` değerini girdiğinizde sistem otomatik olarak API-Football verisine geçer.

### 2. Web Uygulaması
```bash
cd web
npm install
npm run dev
```
Tarayıcıda `http://localhost:5173` adresinden açılır.

### 3. Mobil Uygulama (Expo)
```bash
cd mobile
npm install
npx expo start
```
Expo Go uygulamasıyla QR kodu okutarak telefonunuzda açabilirsiniz (gerçek telefonda `EXPO_PUBLIC_API_URL=http://<BILGISAYAR_IP>:4000` ayarlayın).
