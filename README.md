<p align="center">
  <img src="public/icons/icon-512.png" width="104" height="104" alt="Jacaranda Journal app icon" />
</p>

<h1 align="center">Jacaranda Journal</h1>

<p align="center"><em>A local-first digital journal for slow, tactile note-taking.</em></p>
<p align="center"><em>本地优先的数字手帐，为缓慢、有触感的记录而做。</em></p>

<p align="center">
  <a href="README.zh-CN.md">简体中文</a> ·
  <a href="README.en.md">English</a> ·
  <a href="https://github.com/yinsanbian/jacaranda-journal/releases/latest">下载 / Downloads</a> ·
  <a href="https://jacaranda-journal-ygvbeobkpjx.qoder.zone">Live demo</a>
</p>

---

![Jacaranda Journal library](demo-screenshots/01-bookshelf-fan.png)

## About

Jacaranda Journal is a browser-based journal that treats the screen like paper. Bind a book, choose its cover and ruling, paste in small keepsakes, write with a stylus, turn pages with a paper curl, and export a finished spread. It runs on the web, as a Windows portable app, and on Android; notebooks stay on your device.

Jacaranda Journal 是一个把屏幕当成纸的浏览器手帐。你可以装订一本书、挑选封面与纸张、贴入收集的小物、用手写笔记下当日，再像翻纸一样翻页，最后导出成一张跨页或一本 PDF。同一套代码可运行在网页、Windows 便携版和 Android 上，所有内容只保存在本机。

## At a glance

- Custom covers, bindings, papers, and five spine styles  
  自定义封面、装订方式、纸张与五种书脊
- Paper-curl page turns, pressure-sensitive ink, and full-screen notes  
  纸卷翻页、压感手写与全屏笔记
- PNG / PDF export, with an optional inner spine for two-page spreads  
  PNG / PDF 导出，双页拼接可保留内书脊
- Web, Windows, and Android；local-first with no account or cloud dependency  
  网页、Windows 与 Android；本地优先，无账号、无云端依赖

## Downloads

Prebuilt packages are attached to [Releases](https://github.com/yinsanbian/jacaranda-journal/releases/latest):

- Windows portable EXE (unsigned)
- Android debug APK
- `SHA256SUMS.txt`

Windows 便携版与 Android debug APK 也已放在 Releases 中；Windows 版未签名，Android 版为 debug 签名。

## Read the full guide

| 简体中文 | English |
| --- | --- |
| [完整说明](README.zh-CN.md) | [Full README](README.en.md) |

The full guides cover the feature list, design language, development setup, desktop and Android builds, project structure, and known limitations.

## Quick start

Requirements: Node.js 20+ and npm.

```bash
git clone https://github.com/yinsanbian/jacaranda-journal.git
cd jacaranda-journal
npm install
npm run dev
```

Open the local URL printed by Vite (default `http://127.0.0.1:5173`).

```bash
npm run build
npm run preview
```

## License

[MIT](LICENSE) © 2026 Qian Yin.
