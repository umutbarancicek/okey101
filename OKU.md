# 101 Okey

Dört kişilik, linkle girilen 101 masası. Node.js 18 ya da üstü gerekir (https://nodejs.org, LTS sürümü).

## Hemen oynamak (kendi bilgisayarından)

**Windows:** `BASLAT.bat` dosyasına çift tıkla. Cloudflared yoksa kurmayı önerir.

**Mac / Linux:** Bu klasörde iki terminal aç.

    npm start
    cloudflared tunnel --url http://localhost:3000

(Mac'te cloudflared: `brew install cloudflared`)

Terminalde `https://....trycloudflare.com` biçiminde bir adres çıkar. **Siteyi sen de bu adresten aç**, masayı orada kur.
localhost adresinden kurarsan davet linki arkadaşlarında açılmaz. Oyun boyunca bilgisayar ve pencereler açık kalmalı.
Adres her başlatmada değişir.

Aynı Wi-Fi'daysanız tünele gerek yok: `http://BİLGİSAYARIN-IP-ADRESİ:3000`

## Kalıcı adres (Render, ücretsiz plan)

1. Bu klasörün içindekileri bir GitHub deposuna yükle (`node_modules` ve `veri` hariç).
2. render.com'da New > Web Service de, depoyu seç.
3. Build Command: `npm install`  Start Command: `npm start`  Plan: Free

Ücretsiz planda site 15 dakika kullanılmayınca uyur, ilk açılış yaklaşık bir dakika sürer ve bekleyen masalar silinir.

## Dosyalar

- `public/kurallar.js` per, çift, işleme kuralları
- `oyun.js` oyun akışı, puanlama, bilgisayar oyuncu
- `server.js` masalar, süre, bağlantı
- `npm test` bütün testler
