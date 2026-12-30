<p align="center"><a href="https://enweilo.github.io/Au-Lait/"><img src="docs/aulait/cover.jpg" alt="Au Lait" width="100%"></a></p>

# Au Lait 電腦版、網頁版

黑底、暖白字的 YouTube Music 播放器，把歌詞當成雜誌來排版。名字唸起來就是 OLED。

**[介紹網站和下載](https://enweilo.github.io/Au-Lait/)**　·　[網頁版](https://enweilo.github.io/Au-Lait/play/)

個人自用的作品，改自開源的 [BitChord](https://github.com/TeamBitChord/BitChord)。跟 BitChord 團隊、Google、YouTube 都沒有關係，使用上的問題請不要回報給他們。

## 畫面

| 歌詞 | MV |
| :---: | :---: |
| ![一句一句排版的歌詞](docs/aulait/lyrics.jpg) | ![MV 的顏色延伸到四周，底下有歌詞](docs/aulait/mv.jpg) |

![歌詞卡片](docs/aulait/cards.jpg)

## 有什麼

- **雜誌排版歌詞**：每一句各自排版，跟著歌一句一句出現
- **OLED 黑底**：純黑背景、細線條，封面是畫面上主要的顏色
- **手機、平板、電腦各有版面**：平板橫放直放都可以
- **MV 模式**：顏色延伸到四周，底下一樣有歌詞，換下一首也會維持
- **歌詞卡片**：選幾句做成圖片或影片，存起來或分享
- **歌詞來源**：網易雲、QQ 音樂、酷狗、LRCLIB、AMLL，可以手動挑，也會簡轉繁、顯示翻譯
- **隨機播放不重複**：同一首歌的音樂版和 MV 不會接著各播一次
- **睡前模式、Automix、一起聽、從 Spotify 匯入**

## 安裝

到[介紹網站](https://enweilo.github.io/Au-Lait/)下載。

- **Android 手機、平板**：下載 APK 安裝
- **Windows**：下載安裝檔
- **網頁版**（Windows、Mac）：要先裝擴充功能，網站上有步驟

手機和電腦版有新版時，App 會自己提示更新。

## 原始碼

| 分支 | 內容 |
| --- | --- |
| [`olei`](https://github.com/EnWeiLo/Au-Lait/tree/olei) | 手機、平板版 |
| [`olei-pc`](https://github.com/EnWeiLo/Au-Lait/tree/olei-pc) | 電腦版、網頁版、擴充功能、介紹網站 |
| [`olei-update`](https://github.com/EnWeiLo/Au-Lait/tree/olei-update)、[`olei-pc-update`](https://github.com/EnWeiLo/Au-Lait/tree/olei-pc-update) | 更新檔 |
| `main` | BitChord 原版的程式，只換了這份說明 |

## 打包

自己加的程式在 `app/src/aulait`、`desktop/src/aulait`、`app/zh`、`desktop/installer`、`site`。

```sh
pnpm install
node build-web.mjs                                  # 網頁版、擴充功能、介紹網站
cd desktop && node installer/pack.mjs "更新內容"      # Windows 安裝檔，需要 makensis
```

## 來源與授權

- [BitChord](https://github.com/TeamBitChord/BitChord) 和 [BitChord for PC](https://github.com/TeamBitChord/BitChord-PC)：整個 App 的基礎，GPL-3.0。原本的說明和貢獻者名單請看他們的頁面
- [Flowrics](https://github.com/EnWeiLo/folia-controller)（流詞）：歌詞搜尋，AGPL-3.0
- [OpenCC](https://github.com/BYVoid/OpenCC)：簡轉繁對照表，Apache-2.0
- 字體：思源宋體、思源黑體（Noto CJK）、Source Serif、Source Sans 和 Noto，OFL

全文在 `olei` 和 `olei-pc` 分支的 `licenses` 資料夾和 [LICENSE](LICENSE)。介紹圖裡的歌名、歌詞和封面都是為了展示而自己做的。
