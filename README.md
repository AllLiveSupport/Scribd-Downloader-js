<div align="center">
  
# 📚 Scribd-Downloader-js

### 🚀 Download any document from Scribd as crisp PDF or Images — 100% Free!

<br/>

[![GitHub stars](https://img.shields.io/github/stars/AllLiveSupport/Scribd-Downloader-js?style=for-the-badge&logo=github&color=yellow)](https://github.com/AllLiveSupport/Scribd-Downloader-js/stargazers)
[![License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge&logo=opensourceinitiative&logoColor=white)](LICENSE)
[![User Script](https://img.shields.io/badge/User%20Script-v3.6%20Ultra-1abc9c?style=for-the-badge&logo=tampermonkey&logoColor=white)](scribd.user.js)

<br/>

<img src="https://img.shields.io/badge/Chrome-Supported-success?style=flat-square&logo=googlechrome&logoColor=white"/>
<img src="https://img.shields.io/badge/Firefox-Supported-success?style=flat-square&logo=firefox&logoColor=white"/>
<img src="https://img.shields.io/badge/Edge-Supported-success?style=flat-square&logo=microsoftedge&logoColor=white"/>
<img src="https://img.shields.io/badge/Smart%20Detection-Image%20vs%20DOCX-blueviolet?style=flat-square"/>
<img src="https://img.shields.io/badge/Full%20Bleed%20PDF-Per--Page%20Exact%20Size-brightgreen?style=flat-square"/>
<img src="https://img.shields.io/badge/Languages-EN%20%7C%20TR%20%7C%20FR%20%7C%20ZH-informational?style=flat-square"/>

---

**✨ Hybrid Engine • 🌍 Multi-Language (EN/TR/FR/ZH) • 📐 Full-Bleed Landscape/Portrait PDF • 🔓 CORS-Free Tampermonkey Fetch**

<br/><br/>

<img src="docs/images/Downloader.png" alt="Scribd Downloader Ultra v3.6" width="360" style="border-radius: 10px; box-shadow: 0 8px 30px rgba(0,0,0,0.5);"/>
<br/><br/>
<img src="docs/images/PIP.PNG" alt="PiP Background Keep-Alive" width="300" style="border-radius: 8px; box-shadow: 0 4px 18px rgba(0,0,0,0.4);"/>

<br/><br/>

### 🌐 Select Language / Dil Seçimi
[![English](https://img.shields.io/badge/Language-English-1abc9c?style=for-the-badge&logo=googlechrome&logoColor=white)](#-english-documentation)
[![Türkçe](https://img.shields.io/badge/Dil-Türkçe-e74c3c?style=for-the-badge)](#-türkçe-dokümantasyon)

</div>

<br/>

---

# 🇬🇧 English Documentation

<details open>
<summary><b>Click to collapse / expand English guide</b></summary>
<br/>

## ⚡ What's New in v3.6 ULTRA?

- 🧠 **Hybrid `AUTO PDF` Engine**:
  - **Fast-path** for scanned/illustrated books: grabs native high-resolution JPEG/PNG images directly at exact pixel dimensions and orientation (landscape/portrait) with zero A4 margins and zero re-compression loss.
  - **Mixed & Text-Only Page Fallback**: pages containing visible HTML text layers or mixed figures are rendered via `html2canvas` instead of being skipped or dropping text.
- 🔓 **CORS-Free Asset Fetch (Tampermonkey)**: Uses `GM_xmlhttpRequest` (`@connect scribdassets.com`) so direct PDF & JPG downloads bypass cross-origin CDN blocks cleanly.
- 🌍 **4-Language UI (`EN`, `TR`, `FR`, `中文`)**: Auto-detects browser language, remembers manual selection, and keeps download/resume state independent of UI language.
- 🌐 **All Scribd Subdomains**: Works seamlessly on `www.scribd.com`, `tr.scribd.com`, `fr.scribd.com`, `es.scribd.com`, etc., across `/doc/`, `/document/`, `/presentation/`, and `/embeds/*/content`.
- 📱 **Restored PiP Background Keep-Alive**: Optional Picture-in-Picture canvas stream keeps the browser tab active when switching tabs (with clean teardown on pause/finish).
- 🛡️ **Reliable Retry & Resume**: Pausing or hitting a failed page preserves all captured pages and progress percentage; completing a range no longer increments Start Page past End Page.
- 🔤 **Accurate Unicode Filenames**: Fixes false `"copy"` filename detection and preserves non-ASCII characters (Turkish, French, Chinese, etc.).

---

## 🎯 Three Installation Methods

| Method | Best For | Difficulty | CORS Bypass |
|:-------|:---------|:-----------|:------------|
| 🌐 **Tampermonkey** | Automatic button, auto-updates, full CORS bypass (Recommended) | ⭐ Easy | ✅ Yes (`GM_xmlhttpRequest`) |
| 💻 **Console** | Developers, one-off use via F12 | ⭐⭐ Medium | ⚠️ Browser rules apply |
| 🔖 **Bookmarklet** | Quick execution without extensions | ⭐ Easy | ⚠️ Browser rules apply |

---

### 🌐 Method 1: Tampermonkey (Recommended)

#### Step 1: Install Tampermonkey Extension

| Browser | Install Link |
|:-------:|:------------:|
| <img src="https://img.shields.io/badge/Chrome-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white"/> | [Install](https://chrome.google.com/webstore/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo) |
| <img src="https://img.shields.io/badge/Firefox-FF7139?style=for-the-badge&logo=firefox&logoColor=white"/> | [Install](https://addons.mozilla.org/en-US/firefox/addon/tampermonkey/) |
| <img src="https://img.shields.io/badge/Edge-0078D7?style=for-the-badge&logo=microsoftedge&logoColor=white"/> | [Install](https://microsoftedge.microsoft.com/addons/detail/tampermonkey/iikmkjmpaadaobahmlepeloendndfphd) |

#### Step 2: Install the Script

1. Open [**`scribd.user.js`**](scribd.user.js) in this repository.
2. Click the **"Raw"** button.
3. Tampermonkey will automatically detect the script and prompt to install. Click **"Install"**.

#### Step 3: Usage

1. 🌐 Navigate to any document on Scribd.
2. 📥 Click the floating green **"Download"** button at the bottom-right.
3. ⚡ If prompted, switch to **Content Mode** for unblurred pages.
4. ⚙️ Mode defaults to **📚 AUTO PDF** (or choose **📝 Vector Print** for selectable-text DOCX PDFs, or **🖼️ Images** for individual JPGs).
5. 🚀 Click **"START DOWNLOAD"**.

---

### 🔖 Method 2: Bookmarklet

1. **Create Bookmark**: Add a new bookmark to your browser bookmark bar.
2. **Name**: Set it to `Scribd Downloader`.
3. **URL**: Copy and paste everything from [**`Scribd Downloader Bookmark.txt`**](Scribd%20Downloader%20Bookmark.txt).
4. **Action**: Click the bookmark while viewing any Scribd document to launch the panel.

---

### 💻 Method 3: Developer Console

1. **F12**: Open Developer Tools (`F12` or `Ctrl + Shift + I`) and switch to the **Console** tab.
2. **Paste**: Copy all code from [**`Scribd Downloader.txt`**](Scribd%20Downloader.txt).
3. **Enter**: Paste and press `Enter` to display the panel.

---

## 🛠️ Development & Verification

```bash
# Regenerate console and bookmarklet scripts from scribd.user.js
node scripts/build.mjs

# Verify all 3 scripts are synchronized
node scripts/build.mjs --check

# Run automated test suite (Node.js 22+, zero dependencies)
node --test tests/run-tests.mjs
```

</details>

<br/>

---

# 🇹🇷 Türkçe Dokümantasyon

<details open>
<summary><b>Türkçe rehberi açmak / daraltmak için tıklayın</b></summary>
<br/>

## ⚡ v3.6 ULTRA ile Neler Yeni?

- 🧠 **Hibrit `AUTO PDF` Motoru**:
  - **Hızlı Yol (Resimli Kitaplar)**: Sayfaların orijinal JPEG/PNG görsellerini yeniden sıkıştırma olmadan, kendi piksel boyutunda ve yönünde (yatay/dikey, A4 boşluksuz) direkt PDF'e ekler.
  - **Metin & Karışık Sayfa Desteği**: Yalnızca metin veya metin + küçük görsel içeren sayfalar artık sessizce atlanmaz; `html2canvas` yedeği ile yakalanır.
- 🔓 **Tampermonkey için CORS Engeli Çözümü**: `GM_xmlhttpRequest` (`@connect scribdassets.com`) sayesinde görsel ve PDF indirmeleri tarayıcı CORS engellerine takılmadan çalışır.
- 🌍 **4 Dilli Arayüz (`EN`, `TR`, `FR`, `中文`)**: Tarayıcı dilini otomatik algılar, manuel seçimi `localStorage` üzerinde hatırlar ve indirme durumunu buton metninden bağımsız yönetir.
- 🌐 **Tüm Scribd Alt Alan Adları**: `www.scribd.com`, `tr.scribd.com`, `fr.scribd.com`, `es.scribd.com` vb. tüm alt alan adlarında `/doc/`, `/document/`, `/presentation/` ve `/embeds/*/content` yollarında çalışır.
- 📱 **Yenilenen PiP Arka Plan Koruması**: İsteğe bağlı Resim İçinde Resim (PiP) video akışı başka sekmeye geçtiğinizde indirmeyi canlı tutar ve bitince/durunca temizlenir.
- 🛡️ **Sorunsuz Duraklat / Devam Et & Yeniden Dene**: Hata alan sayfada veya duraklatmada toplanan sayfalar silinmez, ilerleme yüzdesi sıfırlanmaz.
- 🔤 **Doğru Dosya Adı & Unicode Desteği**: Yanlış `"copy"` isimlendirmesi düzeltildi; Türkçe, Fransızca, Çince vb. karakterler dosya adında korunur.

---

## 🎯 Üç Kullanım Yöntemi

| Yöntem | En Uygun | Zorluk | CORS Desteği |
|:-------|:---------|:-------|:-------------|
| 🌐 **Tampermonkey** | Otomatik buton, otomatik güncelleme, CORS aşımı (Önerilen) | ⭐ Kolay | ✅ Tam (`GM_xmlhttpRequest`) |
| 💻 **Konsol** | Geliştiriciler, F12 üzerinden tek seferlik kullanım | ⭐⭐ Orta | ⚠️ Tarayıcı kısıtlarına tabi |
| 🔖 **Yer İmi (Bookmarklet)** | Eklentisiz hızlı kullanım | ⭐ Kolay | ⚠️ Tarayıcı kısıtlarına tabi |

---

### 🌐 Yöntem 1: Tampermonkey (Önerilen)

#### Adım 1: Tampermonkey Eklentisini Kurun

| Tarayıcı | Yükleme Bağlantısı |
|:-------:|:------------:|
| <img src="https://img.shields.io/badge/Chrome-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white"/> | [Yükle](https://chrome.google.com/webstore/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo) |
| <img src="https://img.shields.io/badge/Firefox-FF7139?style=for-the-badge&logo=firefox&logoColor=white"/> | [Yükle](https://addons.mozilla.org/en-US/firefox/addon/tampermonkey/) |
| <img src="https://img.shields.io/badge/Edge-0078D7?style=for-the-badge&logo=microsoftedge&logoColor=white"/> | [Yükle](https://microsoftedge.microsoft.com/addons/detail/tampermonkey/iikmkjmpaadaobahmlepeloendndfphd) |

#### Adım 2: Scripti Ekleyin

1. Bu repodaki [**`scribd.user.js`**](scribd.user.js) dosyasını açın.
2. **"Raw"** butonuna tıklayın.
3. Tampermonkey scripti otomatik olarak algılayıp yükleme ekranı getirecektir. **"Yükle"** (Install) butonuna tıklayın.

#### Adım 3: Kullanım

1. 🌐 Scribd üzerinde herhangi bir belgeye gidin.
2. 📥 Sağ altta beliren yeşil **"İndir / Download"** butonuna tıklayın.
3. ⚡ Bulanıklık engelini kaldırmak için gerekirse **İçerik Modu (Content Mode)**'a geçin.
4. ⚙️ Varsayılan olarak **📚 AUTO PDF** seçilidir (metni seçilebilir DOCX dosyalar için **📝 Vektör Baskı**, tek tek görseller için **🖼️ Görseller** seçebilirsiniz).
5. 🚀 **"İNDİRMEYİ BAŞLAT"** butonuna tıklayın.

---

### 🔖 Yöntem 2: Yer İmi (Bookmarklet)

1. **Yer İmi Oluşturun**: Tarayıcınızın yer imleri çubuğuna yeni bir yer imi ekleyin.
2. **İsim**: `Scribd Downloader` yapın.
3. **URL**: [**`Scribd Downloader Bookmark.txt`**](Scribd%20Downloader%20Bookmark.txt) dosyasının tüm içeriğini kopyalayıp URL kutusuna yapıştırın.
4. **Çalıştırma**: Scribd belgesi açıkken bu yer imine tıklayın; panel hemen açılacaktır.

---

### 💻 Yöntem 3: Geliştirici Konsolu (F12)

1. **F12**: Geliştirici Araçlarını açın (`F12` veya `Ctrl + Shift + I`) ve **Console** sekmesine gelin.
2. **Kopyala**: [**`Scribd Downloader.txt`**](Scribd%20Downloader.txt) dosyasının tüm içeriğini kopyalayın.
3. **Yapıştır**: Konsola yapıştırıp `Enter` tuşuna basın.

---

## 🛠️ Geliştirme ve Doğrulama

```bash
# scribd.user.js üzerinden konsol ve bookmarklet dosyalarını yeniden üret
node scripts/build.mjs

# 3 dosyanın senkron olduğunu doğrula
node scripts/build.mjs --check

# Otomatik testleri çalıştır (Node.js 22+, ek paket gerektirmez)
node --test tests/run-tests.mjs
```

</details>

<br/>

---

## 📂 Project Structure

```bash
📦 Scribd-Downloader-js
 ┣ 📂 .github/workflows
 ┃ ┗ 📜 ci.yml                       # Automated syntax, sync & unit tests
 ┣ 📂 docs/images
 ┃ ┣ 🖼️ Downloader.png
 ┃ ┗ 🖼️ PIP.PNG
 ┣ 📂 scripts
 ┃ ┗ 📜 build.mjs                    # Single-source generator (Userscript -> Console & Bookmarklet)
 ┣ 📂 tests
 ┃ ┗ 📜 run-tests.mjs                # Dependency-free Node.js test suite
 ┣ 📜 LICENSE
 ┣ 📜 README.md
 ┣ 📜 scribd.user.js                 # Tampermonkey Userscript (v3.6 ULTRA)
 ┣ 📜 Scribd Downloader.txt          # Developer Console Script (v3.6 ULTRA)
 ┗ 📜 Scribd Downloader Bookmark.txt # Bookmarklet Script (v3.6 ULTRA)
```

<br/>

---

## ⚠️ Disclaimer / Yasal Uyarı

> [!CAUTION]
> **Legal Notice:** This tool is provided for **personal, research, and educational backup purposes only**.
> - Respect copyright laws and original authors.
> - You are responsible for your own actions and adherence to Scribd's Terms of Service.
>
> **Yasal Uyarı:** Bu araç yalnızca **kişisel, araştırma ve eğitim amaçlı yedekleme** amacıyla sunulmuştur. Telif haklarına saygı gösteriniz.

---

<div align="center">

### ⭐ Star this repo if it helped you!

<br/>

[![GitHub](https://img.shields.io/badge/AllLiveSupport-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/AllLiveSupport)

</div>
