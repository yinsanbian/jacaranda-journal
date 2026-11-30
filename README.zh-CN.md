<p align="center">
  <img src="public/icons/icon-512.png" width="112" height="112" alt="Jacaranda Journal 应用图标" />
</p>

<h1 align="center">Jacaranda Journal</h1>

<p align="center"><em>本地优先的数字手帐，为缓慢、有触感的记录而做。</em></p>

<p align="center">
  <a href="README.md">语言入口</a> ·
  <a href="README.en.md">English</a> ·
  <a href="https://github.com/yinsanbian/jacaranda-journal/releases/latest">下载</a> ·
  <a href="https://jacaranda-journal-ygvbeobkpjx.qoder.zone">在线演示</a> ·
  <a href="#功能">功能</a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="#许可证">许可证</a>
</p>

---

## 这是什么？

Jacaranda Journal 是一个把屏幕当成纸的浏览器手帐。你可以装订一本书、挑选封面与纸张、贴入收集的小物、用手写笔记下当日，再像翻纸一样翻页，最后导出成一张跨页或一本 PDF。

它的视觉语言是安静的：奶油纸色、墨色文字、低饱和的蓝花楹紫、大面积留白，以及有重量、有阻尼的动效。没有账号，没有信息流，也不依赖云端——手帐保存在当前设备的本地存储里。

同一套代码可运行在：

- 网页 / 可安装的 PWA；
- Windows 便携桌面版（Electron）；
- Android 应用（Capacitor）。

> 当前界面以中文为主，说明文档提供中文和英文两个版本。

## 下载

Windows 便携版与 Android debug APK 已放在 [Releases](https://github.com/yinsanbian/jacaranda-journal/releases/latest)：

- Windows 便携版 EXE（未签名，SmartScreen 可能提示）
- Android debug APK（安装时需允许未知来源）
- `SHA256SUMS.txt`

## 截图

| 书架 | 装订与封面 |
| --- | --- |
| ![扇形书架](demo-screenshots/01-bookshelf-fan.png) | ![装订台](demo-screenshots/02-binding-wizard.png) |

| 编辑与手写工具 | 会生长的蓝花楹枝条 |
| --- | --- |
| ![纸页编辑与手写笔面板](demo-screenshots/04-inner-page-creation.png) | ![从线稿原位生长的 Three.js 蓝花楹枝条](demo-screenshots/06b-living-paper-bloom.png) |

## 功能

### 像书架，而不是列表

- 多本手帐以扇形或陈列方式摆放，切换时使用 GSAP Flip 过渡。
- 新建手帐停靠在书架最右侧，鼠标靠近时轻轻抽出。
- 封面在全屏书体中打开，带有完整的书脊、线圈和缝线，不会被卡片边框裁切。
- 底部分类可以直接新建；浏览时背景花瓣持续飘落。

### 把书做成自己的

- 封面可选内置艺术图、主色、材质、纹样，或上传自己的图片。
- 装订方式可选线圈、缝线或裸脊。
- 纸张可选方格、横线、点阵或白纸；九种纸色与可选左侧边线。
- 五种书脊样式：经典、极简、丝带、花枝、缝线。
- 封面 DIY：贴纸或上传图片可以拖动、缩放、旋转并保存；同一张封面会出现在书架、打开动画和导出结果里。
- 可设置页数与首页模板（空白、标题、日期）。

### 在纸上写，而不是填表

- 展示模式只留下干净的纸页；进入编辑模式后才出现悬浮工具轨，侧栏同时收起。
- 素材可以跨过中缝拖动，`Ctrl` + 滚轮缩放，和纸胶带可以拉长而不拉伸图案。
- 文字、图片、贴纸、图层、复制、删除、撤销与重做。
- 全屏笔记模式：宽屏两页，手机一页，自动适配横竖屏。
- 压感手写会根据笔压改变线条粗细；支持笔优先的掌压防误触、墨色、粗细与整笔擦除。
- 自动翻页，以及始终居中的页码胶囊。

### 像纸一样的翻页

- 翻页使用 strip-chain 纸卷效果，有真实的弯曲、阴影和纸背。
- 翻页过程中，背景花瓣不会暂停。
- 导出支持单页 PNG、左页 / 右页 / 双页拼接，双页拼接可保留内书脊；PDF 可选择页范围。
- Android 导出会打开系统分享面板（Filesystem + Share 插件）。

### 留下一点会生长的东西

- 删除一本手帐时，它会散成紫色水彩花瓣与奶油纸花瓣；书架会等花瓣散尽后再回流，并保留撤销机会。
- 书架左下角有一条很淡的线稿枝条。点击后，Three.js 枝条会从线稿原本的屏幕位置生长，长出侧枝与蓝花楹花朵；周围花瓣继续飘落。

### 默认本地优先

- 手帐、贴纸与上传图片都保存在当前设备的 `localStorage`。
- 没有账号、同步服务器或分析埋点。
- 清除站点数据会一并删除手帐；重要的本子建议偶尔导出 PDF 备份。

## 设计语言

- **色彩**：暖纸色 `#F6F2EA`、墨色 `#28241F`、蓝花楹 `#7A7FBE` / `#B4B8E8`，金、玫瑰与鼠尾草只做克制点缀。
- **字体**：标题使用 `Cormorant Garamond` + `Noto Serif SC`；界面使用 `Manrope` + `Noto Sans SC`。
- **构图**：以纸边作为画框，主体偏心，留出大面积安静空间。
- **动效**：以阻尼代替弹跳；纸有重量；花瓣持续呼吸；3D 枝条始终锚定在原线稿上。
- **声音**：合成的玻璃风铃、纸声、笔尖与室内底噪；没有 whoosh 或冲击 riser。

## 技术栈

| 层 | 技术 |
| --- | --- |
| 构建 | Vite 5、原生 ES Modules |
| 动效 | GSAP 3 + Flip |
| 3D | Three.js（纸卷、枝条开花、花瓣溶解） |
| 导出 | html-to-image、jsPDF |
| 桌面端 | Electron 33 + electron-builder |
| Android | Capacitor 6、Android SDK 34 |
| 存储 | 浏览器 `localStorage` |

## 快速开始

需要 Node.js 20+ 与 npm。

```bash
git clone https://github.com/yinsanbian/jacaranda-journal.git
cd jacaranda-journal
npm install
npm run dev
```

打开 Vite 输出的本地地址（默认 `http://127.0.0.1:5173`）。

生产构建：

```bash
npm run build
npm run preview
```

### Windows 桌面端

```bash
cd desktop
npm install
npm run start   # 开发壳
npm run dist    # 生成便携版，输出到 desktop/release
```

便携版未签名，Windows SmartScreen 可能会提示。打包后的应用使用特权 `jacaranda://app/` 协议，让本地存储保持稳定的来源。

### Android

先构建网页产物，再同步 Capacitor 工程：

```bash
npm run build
cd mobile
npm install
npm run copy:web
npx cap sync android
cd android
./gradlew assembleDebug
```

Windows 下使用 `gradlew.bat`。需要 JDK 17 与 Android SDK 34。debug APK 输出到 `mobile/android/app/build/outputs/apk/debug/`。

## 项目结构

```text
src/
  core/        store、手帐模型、素材、导出、字体与工具函数
  screens/     书架、装订台、编辑器
  ui/          翻页、封面打开、花瓣、枝条生长、溶解、侧栏
  styles/      纸张、编辑器、封面、平台与响应式样式
public/
  assets/      封面、贴纸、和纸胶带、花瓣、风铃
  icons/       PWA 与应用图标
desktop/       Electron 外壳与便携版打包
mobile/        Capacitor Android 外壳与原生资源
demo-screenshots/
```

## 已知限制

- 界面目前以中文为主；文档提供中文和英文版本。
- Windows 便携版未签名。
- Android 为 debug 构建，不是应用商店发行版。
- 本仓库不包含 iOS 打包。
- 压感手写需要能上报压力值的触控笔；鼠标和手指使用固定线宽。
- 数据只存在于当前设备，没有同步或账号找回。

## 参与贡献

欢迎提交 Issue 和 Pull Request。请尽量保留现有的视觉与交互原则：安静的材料、阻尼动效、持续飘落的花瓣，以及一张像纸一样的页面。

## 许可证

[MIT](LICENSE) © 2026 Qian Yin。

## 致谢

使用 Vite、GSAP、Three.js、html-to-image、jsPDF、Electron 与 Capacitor 构建。封面、水彩贴纸、和纸胶带、花瓣、风铃与应用图标均为本项目创作。
