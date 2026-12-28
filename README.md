# Au Lait 電腦版

（唸起來就是 OLED。）改自 [BitChord for PC](https://github.com/TeamBitChord/BitChord-PC)，GPL-3.0，個人使用。手機版在同一個專案的 [`olei`](https://github.com/EnWeiLo/BitChord/tree/olei) 分支。

**多了什麼**

- 雜誌排版歌詞、整頁歌詞；間奏時封面滿版（一般）或浮到中間（OLED）
- 整個 App 的 OLED 模式：純黑底、暖白線條，固定的地方會變暗，畫面會慢慢移動
- 「流詞」歌詞來源（網易雲、QQ、酷狗、LRCLIB、AMLL）、手動挑歌詞、簡體轉繁體、有人寫好的翻譯
- 歌詞卡片：存圖、複製、設成桌布
- 睡前模式、開啟動畫、隨機播放不重複同一首的 MV、繁體中文介面
- 自己的自動更新（`olei-pc-update` 分支）

自己加的程式在 `app/src/aulait`、`desktop/src/aulait`、`app/zh`、`desktop/installer`。

**打包 Windows 版**：`pnpm install`，然後在 `desktop` 執行 `node installer/pack.mjs "更新內容"`（需要 `makensis`）。

**授權**：BitChord 為 GPL-3.0；「流詞」的部分來自 [Flowrics](https://github.com/EnWeiLo/folia-controller)，AGPL-3.0；字型 Noto Serif TC 為 OFL；簡繁轉換表來自 OpenCC，Apache-2.0。全文在 `licenses/`。

---

<div align="center">

<br/>
<br/>

<img src="Logo.png" alt="BitChord app icon" width="200" />

# BitChord for PC

### Aesthetic YouTube Music Client for Windows, macOS and Linux

<br/>

[![Latest release](https://img.shields.io/github/v/release/TeamBitChord/BitChord-PC?style=for-the-badge&labelColor=0d1117)](https://github.com/TeamBitChord/BitChord-PC/releases)
[![License](https://img.shields.io/github/license/TeamBitChord/BitChord-PC?style=for-the-badge&labelColor=0d1117)](https://github.com/TeamBitChord/BitChord-PC/blob/main/LICENSE)
[![Downloads](https://img.shields.io/github/downloads/TeamBitChord/BitChord-PC/total?style=for-the-badge&labelColor=0d1117)](https://github.com/TeamBitChord/BitChord-PC/releases)
[![Listening now](https://api.bitchord.kushagrasingh.in/api/stats/live/badge.svg)](https://api.bitchord.kushagrasingh.in/api/stats/live)

<br/>

[**Features**](#features) · [**Contributing**](#contributing) · [**Support**](#support) · [**Disclaimer**](#disclaimer)

<br/>

Looking for the phone, TV or watch app? It lives in **[kushagrasinghx/BitChord](https://github.com/kushagrasinghx/BitChord)**.

</div>

> [!IMPORTANT]
> BitChord is not affiliated with, endorsed by, or connected to YouTube or Google in any way. Use it at your own discretion.

---

<div align="center">

<h1><a id="features"></a>Features</h1>

<table>
  <tr>
    <td width="50%" valign="top">

#### Playback
- **Search, browse and play** anything on YouTube Music: Home, New, artists, albums, playlists and your Library.
- **Bit-Perfect output** — lossless tracks go to your DAC unchanged, at each track's own rate and bit depth (Windows).
- **Equal-power crossfade**, adjustable, or **Automix** — DJ-style transitions on the beat, with tempo and key analysis.
- **Karaoke** — turn the vocals down with a slider, using the same engine as the Android app.
- **Offline downloads** — a downloads library with embedded tags and artwork.
- **Sleep timer**, version switching and a quality badge for Lossless, Hi-Res and Dolby.

#### Connectivity & Accounts
- **Sign in with your Google account** for your library, mixes and recommendations.
- **Spotify integration** — play your Spotify playlists and Liked Songs.
- **Discord Rich Presence** — track, artist, album and progress.
- **Listen Together** — host or join a party and listen in sync with friends, on PC or phone.
- **BitChord Connect** — find phones running BitChord on your network and hand playback between phone and computer.

    </td>
    <td width="50%" valign="top">

#### Experience
- **Apple Music-inspired design** — frosted sidebar, liquid-glass controls and artist-tinted pages.
- **Word-synced lyrics** in a side panel or over the full-screen player, with a per-song offset.
- **Animated artwork** and full-screen music videos.
- **Artist signatures** and Apple TV-style artist backdrops.
- **Light and dark themes**, dark by default.

#### Desktop
- **System tray / menu bar player** with its own popup.
- **Windows taskbar controls** — play, pause, skip, shuffle and repeat from the thumbnail.
- **Keyboard shortcuts** and media keys.
- **Resumes where you left off**, and lets go of memory while minimised.

    </td>
  </tr>
</table>

</div>

---

<div align="center">

<h1><a id="contributing"></a>Contributing</h1>

We welcome contributions to BitChord! Please review the [Contributing Guide](https://github.com/kushagrasinghx/BitChord/blob/main/CONTRIBUTING.md) and [Code of Conduct](https://github.com/kushagrasinghx/BitChord/blob/main/CODE_OF_CONDUCT.md) before submitting a Pull Request.

### Thanks to all contributors ❤

<a href="https://github.com/TeamBitChord/BitChord-PC/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=TeamBitChord/BitChord-PC" />
</a>

</div>

---

<div align="center">

<h1><a id="support"></a>Support</h1>

BitChord is free and always will be — if it's earned a spot in your rotation, you can chip in here:

<a href="https://ko-fi.com/kushagrasinghx" target="_blank" rel="noopener noreferrer"><img src="https://cdn.jsdelivr.net/gh/JMcrafter26/badges@main/src/assets/donate/kofi-singular-alt/cozy.svg" alt="Support me on Ko-fi" height="55"/></a>
<a href="https://paypal.me/kuxhagrasingh" target="_blank" rel="noopener noreferrer"><img src="https://cdn.jsdelivr.net/gh/JMcrafter26/badges@main/src/assets/donate/paypal-plural/cozy.svg" alt="Support us on PayPal" height="55"/></a>

<br/>
<img src="upi_support.jpg" alt="UPI Support" width="250" />

</div>

---

<div align="center">

<h1><a id="disclaimer"></a>Disclaimer & Legal Notice</h1>

BitChord is an independent, community-driven third-party audio player and client. It is **not** associated with Google LLC, YouTube Music, Spotify, Discord, Apple, or any of their parent companies.

* **No Media Hosting:** BitChord does not host, upload, or store copyrighted music files. It operates strictly as an interface to stream media directly from public, public-facing, or user-authenticated APIs, or to play files you have downloaded.
* **Fair Use & API Usage:** This software is created solely for personal research, educational, and fair-use purposes. The user is entirely responsible for ensuring their usage aligns with their local copyright laws and YouTube Terms of Service.
* **No Ad-Blocking Guarantee:** While BitChord focuses on providing a clean listening environment, it does not guarantee permanent bypasses or modifications to commercial third-party platform conditions.
* **Copyleft:** BitChord is free software under the GPLv3. The license does not let anyone forbid others from selling or redistributing copies, but any distribution must come with the Corresponding Source under the same license.

</div>

---

<div align="center">

<h1><a id="license"></a>License</h1>

This project is licensed under the **GNU General Public License v3.0 (GPLv3)**. See the [LICENSE](LICENSE) file for details.

</div>
