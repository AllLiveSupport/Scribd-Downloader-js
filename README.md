<div align="center">
  
# 📚 Scribd-Downloader-js

### 🚀 Download any document from Scribd as crisp PDF or Images — Blazing Fast & 100% Free!

<br/>

[![GitHub stars](https://img.shields.io/github/stars/AllLiveSupport/Scribd-Downloader-js?style=for-the-badge&logo=github&color=yellow)](https://github.com/AllLiveSupport/Scribd-Downloader-js/stargazers)
[![License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge&logo=opensourceinitiative&logoColor=white)](LICENSE)
[![User Script](https://img.shields.io/badge/User%20Script-v4.1%20Turbo-1abc9c?style=for-the-badge&logo=tampermonkey&logoColor=white)](scribd.user.js)

<br/>

<img src="https://img.shields.io/badge/Chrome-Supported-success?style=flat-square&logo=googlechrome&logoColor=white"/>
<img src="https://img.shields.io/badge/Firefox-Supported-success?style=flat-square&logo=firefox&logoColor=white"/>
<img src="https://img.shields.io/badge/Edge-Supported-success?style=flat-square&logo=microsoftedge&logoColor=white"/>
<img src="https://img.shields.io/badge/Zero%20Freeze-Direct%20JSONP%20Engine-blueviolet?style=flat-square"/>
<img src="https://img.shields.io/badge/Zero%20Reload-No%20Iframe%20Manifest-brightgreen?style=flat-square"/>
<img src="https://img.shields.io/badge/Languages-EN%20%7C%20TR%20%7C%20FR%20%7C%20ZH-informational?style=flat-square"/>

---

**⚡ Direct JSONP + 2x–6x Parallel Pool • 🪶 Zero-Freeze Singleton UI • 🔕 Instant PDF Save • 🎮 Background Survival**

<br/><br/>

<img src="docs/images/Downloader.png" alt="Scribd Downloader Ultra v4.1 Turbo" width="360" style="border-radius: 10px; box-shadow: 0 8px 30px rgba(0,0,0,0.5);"/>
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

## ⚡ What's New in v4.1 TURBO?

- 🪶 **Zero-Freeze Direct Manifest & JSONP Pipeline**: Fetches `/embeds/{docId}/content` as lightweight HTML text (`0` hidden iframes, `0` DOM scroll spam!) and extracts page `.jsonp` / image URLs directly in parallel (`2x` / `4x` / `6x`).
- 📌 **Persistent Singleton Panel**: Clicking the floating Download button or `−` hides/restores the exact same panel instantly without losing progress or spawning duplicate background runs; `MutationObserver` keeps the launcher intact on Scribd SPA navigation.
- 🚀 **Instant PDF Assembly**: Parses JPEG/PNG/WEBP dimensions from binary headers in `<0.1 ms`, writes `Uint8Array` directly into `jsPDF` (zero Base64 `FileReader` lag, yielding smoothly every 5 pages), and saves immediately with zero blocking `alert()` popups.
- 🎮 **True Background / Gaming Survival**: Inline **Web Worker timer**, **Web Locks API** (`navigator.locks`), optional **PiP HUD**, and background-exempt Tampermonkey `GM_xmlhttpRequest` keep downloads fast while you game or switch apps.
- 🧠 **Hybrid `AUTO PDF` & Vector Print**: Direct fast-path for scanned books, gentle `html2canvas` fallback for mixed/text pages, and **Vector Print** for selectable-text DOCX files.
- 🌍 **4-Language UI (`EN`, `TR`, `FR`, `中文`)** & **All `*.scribd.com` Subdomains** (`www`, `tr`, `fr`, `es`, etc.).

---

## 🎯 Three Installation Methods

| Method | Best For | Difficulty | CORS Bypass |
|:-------|:---------|:-----------|:------------|
| 🌐 **Tampermonkey** | Automatic button, auto-updates, 6x parallel `GM_xmlhttpRequest` (Recommended) | ⭐ Easy | ✅ Yes (`GM_xmlhttpRequest`) |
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

1. 🌐 Navigate to any document on Scribd (`/document/...` or `/embeds/*/content`).
2. 📥 Click the floating green **"Download"** button at the bottom-right.
3. ⚙️ Choose speed (`2x`–`8x`, default `6x`) and mode (**📚 AUTO PDF**, **📝 Vector Print**, or **🖼️ Images**).
4. 🚀 Click **"START DOWNLOAD"**. Your PDF saves immediately when complete—feel free to switch apps or play games while PiP keeps it running at full speed!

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

## ⚡ v4.1 TURBO ile Neler Yeni?

- 🪶 **Donma / Kasma Olmadan Doğrudan Manifest & JSONP Motoru**: Gizli `iframe` açmaz ve sayfayı saniyede 30 kez scroll ettirip tarayıcıyı kilitlemez! `/embeds/{docId}/content` sayfa listesini hafif bir metin isteğiyle okuyup `.jsonp` / görsel bağlantılarını paralel (`2x` / `4x` / `6x`) olarak doğrudan indirir.
- 📌 **Kaybolmayan & Sıfırlanmayan Panel (`Singleton`)**: Sağ alttaki `İndir` butonuna veya `−` simgesine basınca panel sıfırlanmaz ve arka planda çift işlem başlatmaz; anında gizlenip açılır, buton üzerinde canlı sayfa sayacını (`⬇ 52 / 165`) gösterir.
- 🚀 **Anında ve Kesintisiz PDF Kaydetme**: Resim boyutlarını ikili başlıktan `<0.1 ms` içinde okur, `Uint8Array` verisini Base64 dönüşümü olmadan direkt `jsPDF`'e yazar ve **"Tamam" (`alert`) penceresi çıkarmadan** PDF'i hemen indirir.
- 🎮 **Oyun / Başka Uygulama Sırasında Tam Hız Çalışma**: Satır içi **Web Worker zamanlayıcısı**, **Web Locks API**, isteğe bağlı **PiP** ve arka planda kısıtlanmayan `GM_xmlhttpRequest` ile oyunu veya başka uygulamayı açtığınızda indirme kesintisiz devam eder.
- 🧠 **Hibrit `AUTO PDF` & Vektör Baskı**: Resimli kitaplar için kayıpsız hızlı indirme, metin/karışık sayfalar için `html2canvas` desteği ve seçilebilir metinli DOCX dosyalar için temiz **Vektör Baskı**.
- 🌍 **4 Dilli Arayüz (`EN`, `TR`, `FR`, `中文`)** & **Tüm `*.scribd.com` Alt Alan Adları** (`www`, `tr`, `fr`, `es`, vb.).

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
3. Tampermonkey scripti otomatik olarak algılayacaktır. **"Yükle"** (Install) butonuna tıklayın.

#### Adım 3: Kullanım

1. 🌐 Scribd üzerinde herhangi bir belgeye gidin (`/document/...` veya `/embeds/*/content`).
2. 📥 Sağ alttaki yeşil **"İndir / Download"** butonuna tıklayın.
3. ⚙️ İstediğiniz hızı (`2x`–`8x`, varsayılan `6x`) ve modu (**📚 AUTO PDF**, **📝 Vektör Baskı** veya **🖼️ Görseller**) seçin.
4. 🚀 **"İNDİRMEYİ BAŞLAT"** butonuna tıklayın. Tamamlandığında onay penceresi beklemeden direkt iner; indirme sürerken başka sekmeye veya oyuna geçebilirsiniz!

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
 ┣ 📜 scribd.user.js                 # Tampermonkey Userscript (v4.1 TURBO)
 ┣ 📜 Scribd Downloader.txt          # Developer Console Script (v4.1 TURBO)
 ┗ 📜 Scribd Downloader Bookmark.txt # Bookmarklet Script (v4.1 TURBO)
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
