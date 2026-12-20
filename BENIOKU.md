# Tabakla! Online v2 (Şifreli Oda + Mobil/Tablet Uyumlu)

Bu paket **1–4 kişinin** bilgisayar, telefon veya tabletten aynı anda **oda kodu ve opsiyonel şifre** ile oynayabilmesi için hazırlanmış tam Node.js + WebSocket sürümüdür.

## Hızlı Kurulum (Kendi Bilgisayarında)
1. [nodejs.org](https://nodejs.org) sitesinden LTS sürümünü kur.
2. Bu klasörde terminal aç ve çalıştır:
   ```bash
   npm install
   npm start
   ```
3. Tarayıcında `http://localhost:3000` adresini aç.

## Şehir Dışındaki Arkadaşlarınla Linkten Oynama (Ücretsiz)
1. Dosyaları ücretsiz bir **GitHub** deposuna yükle.
2. **Render.com** üzerinde **New → Web Service** aç ve GitHub deponu seç:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Plan:** `Free`
3. Yayına alındığında verilen `https://...onrender.com` linkini arkadaşlarına gönder.

## Özellikler
- **Şifreli / Özel Oda:** 5 haneli oda kodu + isteğe bağlı şifre belirleme.
- **Gerçek Zamanlı Eşitleme (Host-Yetkili):** Yemekler, pişirme/doğrama barları, kirli tabaklar, müşteriler, altın, süre ve masa düzeni tüm oyuncularda aynı anda senkronize edilir.
- **Mobil & Tablet Kontrolleri:** Dokunmatik cihazlarda otomatik büyütülmüş yön tuşları (`▲▼◀▶`), `AL/VER` ve `ATIL` butonları ile güvenli ekran kenar boşlukları (`safe-area`).
