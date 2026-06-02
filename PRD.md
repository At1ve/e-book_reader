# 📚 轻量级电子书阅读器 — PRD & 产品路线图

## 1. 产品愿景

开发一款**轻量、纯粹、高性能**的 Windows 本地电子书阅读器。去除了云同步与社交功能的干扰，聚焦于**本地阅读体验的极致打磨**。对标 Calibre / Koodo Reader / Neat Reader 的核心阅读能力，提供跨格式、可定制、无障碍的桌面阅读体验。

---

## 2. 当前项目状态

### 2.1 已实现功能

| 模块 | 功能 | 状态 |
|------|------|------|
| **格式支持** | EPUB (.epub) — 基于 epub.js 渲染 | ✅ 已实现 |
| | TXT (.txt) — 自动编码检测 + 分页 | ✅ 已实现 |
| | Markdown (.md) — marked.js 渲染 + 代码高亮 | ✅ 已实现 |
| | DOCX (.docx) — mammoth.js 转 HTML | ✅ 已实现 |
| | PDF (.pdf) — pdf.js Canvas 逐页渲染 + 缩放 | ✅ 已实现 |
| | AZW3/KF8 (.azw3/.azw/.kf8) — KF8 ZIP 提取 + palmDOC 回退 | ✅ 已实现 |
| | FB2 (.fb2) — XML 解析转 HTML | ✅ 已实现 |
| | CBZ/CBR (.cbz/.cbr) — ZIP 解包图片浏览 | ✅ 已实现 |
| **书架** | 网格视图 + 列表视图 | ✅ 已实现 |
| | 格式图标占位 (全格式识别) | ✅ 已实现 |
| | 继续阅读标识 | ✅ 已实现 |
| | 书籍删除 + 去重检测 | ✅ 已实现 |
| | 排序 (书名/作者/添加时间/最近阅读) | ✅ 已实现 |
| | 搜索过滤 (书名/作者) | ✅ 已实现 |
| | 阅读状态管理 (未读/阅读中/已读完) + 筛选 | ✅ 已实现 |
| | 分类/标签系统 + 分类筛选 | ✅ 已实现 |
| | 拖拽导入 | ✅ 已实现 |
| | 批量导入 | ✅ 已实现 |
| | 元数据编辑 (书名/作者) | ✅ 已实现 |
| | 阅读统计面板 (时长/热力图/连续天数/目标) | ✅ 已实现 |
| **阅读器** | 目录导航 (树状目录, 点击跳转) | ✅ 已实现 |
| | 鼠标滚轮翻页 | ✅ 已实现 |
| | 键盘方向键翻页 | ✅ 已实现 |
| | 点击翻页 (TXT/CBZ 左侧/右侧区域) | ✅ 已实现 |
| | 进度条拖拽跳转 + 章节标记 + 预计剩余时间 | ✅ 已实现 |
| | 翻页动画 (无/滑动/覆盖/淡入, EPUB/TXT/CBZ) | ✅ 已实现 |
| **设置** | 六套主题 (浅色/护眼/灰调/夜间/夜蓝/夜绿) | ✅ 已实现 |
| | 字号调节 (50%-200%) | ✅ 已实现 |
| | 行距调节 (1.0-3.0) | ✅ 已实现 |
| | 字体切换 (系统/宋体/黑体/楷体) | ✅ 已实现 |
| | 页边距 (窄/正常/宽) | ✅ 已实现 |
| | 文本对齐 (左对齐/两端对齐) | ✅ 已实现 |
| | 字间距调节 (0-10px) | ✅ 已实现 |
| | 竖排/横排文字方向 | ✅ 已实现 |
| | 设置持久化 (localStorage) | ✅ 已实现 |
| **书签** | 添加/删除书签 | ✅ 已实现 |
| | 书签文本摘录 | ✅ 已实现 |
| | 书签持久化 (IndexedDB) | ✅ 已实现 |
| **标注** | 多色高亮 (5 色) | ✅ 已实现 |
| | 下划线 (5 色) | ✅ 已实现 |
| | 笔记 (选中文字 + 备注) | ✅ 已实现 |
| | 标注导出 (Markdown/TXT/HTML) | ✅ 已实现 |
| | 标注持久化 (IndexedDB) | ✅ 已实现 |
| **搜索** | EPUB 全文搜索 (spine 遍历) | ✅ 已实现 |
| | TXT 全文搜索 (逐页匹配) | ✅ 已实现 |
| | MD/DOCX/FB2/AZW3 全文搜索 (DOM 遍历) | ✅ 已实现 |
| | PDF 全文搜索 (pdf.js textContent) | ✅ 已实现 |
| | 正则表达式搜索 | ✅ 已实现 |
| | 搜索历史 | ✅ 已实现 |
| **TTS** | Web Speech API 朗读 | ✅ 已实现 |
| | 语速/音调调节 + 语音包选择 | ✅ 已实现 |
| | 定时关闭 (5/10/15/20/30/45/60 分钟) | ✅ 已实现 |
| | 当前句子高亮追踪 | ✅ 已实现 |
| **UI/UX** | 闲置自动隐藏顶栏和底栏 (3 秒) | ✅ 已实现 |
| | 全屏模式 (F11) | ✅ 已实现 |
| | 沉浸式阅读 (auto-hide UI) | ✅ 已实现 |
| | 响应式侧边栏 (mobile overlay / desktop 侧栏) | ✅ 已实现 |
| | 键盘快捷键面板 (`?` 键呼出) | ✅ 已实现 |
| | 中/英文界面切换 | ✅ 已实现 |
| | 选中文本弹出菜单 (高亮/划线/笔记/复制/搜索/朗读/翻译/查词) | ✅ 已实现 |
| **数据** | EPUB 进度记忆 (CFI) | ✅ 已实现 |
| | TXT/MD/DOCX/FB2/AZW3 进度记忆 (页码/滚动偏移) | ✅ 已实现 |
| | PDF 进度记忆 (页码) | ✅ 已实现 |
| | CBR/CBZ 进度记忆 (页码) | ✅ 已实现 |
| | 书签与状态持久化 (localforage → IndexedDB) | ✅ 已实现 |
| | 数据导出/导入 (JSON 备份) | ✅ 已实现 |
| **体验** | 启动恢复 (记住上次打开的书籍和位置) | ✅ 已实现 |
| | 最近文件列表 (最多 10 个) | ✅ 已实现 |
| | 窗口大小/位置记忆 | ✅ 已实现 |
| | 最小化到系统托盘 + 托盘菜单 | ✅ 已实现 |
| **Markdown** | marked.js GFM 渲染 | ✅ 已实现 |
| | highlight.js 代码语法高亮 | ✅ 已实现 |
| | 标题 ID 生成 (含中文) + 锚点跳转 | ✅ 已实现 |

### 2.2 技术架构

```
Electron 主进程 (main.ts)
  ├── IPC: 文件对话框、文件读写、窗口状态、导出/导入、系统托盘
  └── BrowserWindow: 启动恢复窗口状态

Preload 桥接 (preload.ts)
  └── window.electronAPI: openFileDialog, readFile, openMultiFileDialog,
      getRecentFiles, addRecentFile, exportFile, importFile,
      getWindowState, saveWindowState, setTray

React 渲染进程
  ├── App.tsx — 书架/阅读器路由 + 启动恢复
  ├── Bookshelf.tsx — 书架管理 (grid/list, 排序, 搜索, 分类, 拖拽)
  ├── UnifiedReader.tsx — 统一阅读器容器 (格式路由 + 所有共享 UI)
  ├── renderers/
  │   ├── EpubRenderer.tsx — EPUB (epub.js + iframe + 翻页动画)
  │   ├── TxtRenderer.tsx — TXT (分页渲染 + 翻页动画)
  │   ├── MdRenderer.tsx — MD (marked.js + 滚动)
  │   ├── DocxRenderer.tsx — DOCX (mammoth.js + 滚动)
  │   ├── PdfRenderer.tsx — PDF (pdf.js + Canvas + 缩放)
  │   ├── Fb2Renderer.tsx — FB2 (XML 解析 + 滚动)
  │   ├── CbzRenderer.tsx — CBZ/CBR (图片浏览 + 翻页动画)
  │   ├── Azw3Renderer.tsx — AZW3 (KF8/palmDOC + 滚动)
  │   └── ScrollRenderer.tsx — 共享滚动渲染器 (MD/DOCX/FB2/AZW3)
  ├── components/
  │   ├── ReaderHeader.tsx — 顶栏 (返回/目录/搜索/书签/朗读/全屏/设置)
  │   ├── ReaderSidebar.tsx — 侧边栏 (目录/书签/搜索/标注)
  │   ├── ReaderSettingsPanel.tsx — 设置面板 (全参数)
  │   ├── ReaderProgress.tsx — 进度条 (章节标记 + 预计时间)
  │   ├── SelectionPopover.tsx — 选中文本弹出菜单
  │   ├── TtsPanel.tsx — TTS 控制面板
  │   ├── KeyboardShortcuts.tsx — 快捷键面板
  │   └── StatsView.tsx — 阅读统计面板 (时长/热力图/目标)
  ├── hooks/
  │   ├── useReaderSettings.ts — 阅读设置 (theme/font/animation/layout/...)
  │   ├── useTts.ts — Web Speech API 朗读
  │   ├── useBookmark.ts — 书签管理
  │   ├── useProgress.ts — 进度同步
  │   └── useIdle.ts — 闲置检测
  ├── store/bookStore.ts — Zustand + localforage (全数据模型)
  ├── utils/
  │   ├── txtParser.ts — TXT 编码检测 + 分页
  │   ├── mdParser.ts — Markdown 解析 + 代码高亮
  │   ├── docxParser.ts — DOCX → HTML (mammoth.js)
  │   ├── azw3Parser.ts — AZW3/KF8 解析 (ZIP 提取 + palmDOC 回退)
  │   ├── fb2Parser.ts — FB2 XML 解析
  │   ├── cbzParser.ts — CBZ ZIP 解包
  │   ├── opds.ts — OPDS 协议 (基础解析)
  │   └── exportAnnotations.ts — 标注导出 (Markdown/TXT)
  └── i18n/index.ts — 中/英文国际化 (i18next + react-i18next)
```

---

## 3. 功能路线图

### 优先级定义

- **P0** — 下一阶段核心目标，显著提升产品体验
- **P1** — 重要功能，P0 完成后推进
- **P2** — 锦上添花，长期规划
- **~~P3~~** — 已放弃（成本远超用户价值）

---

### 3.1 新格式支持

#### ✅ P0 · DOCX (Word 文档)

| 属性 | 说明 |
|------|------|
| **用户价值** | Word 是最常见的文档格式之一，大量电子书/文档以 .docx 分发 |
| **技术方案** | `mammoth.js` 将 .docx 转换为 HTML，复用 ScrollRenderer 滚动渲染架构 |
| **实现文件** | `utils/docxParser.ts`, `renderers/DocxRenderer.tsx` |

流程：`DOCX → mammoth.js → HTML → DocxRenderer（复用 ScrollRenderer）`

#### ✅ P0 · PDF

| 属性 | 说明 |
|------|------|
| **用户价值** | PDF 是最通用的文档格式，是电子书阅读器的标配 |
| **技术方案** | `pdf.js` (Mozilla) 渲染为 Canvas，逐页管理 + ResizeObserver 自适应 + Ctrl+滚轮缩放 |
| **实现文件** | `renderers/PdfRenderer.tsx` |

流程：`PDF → pdf.js → Canvas 逐页渲染 → PdfReader`

#### ✅ P1 · AZW3 / KF8 (Kindle 格式)

| 属性 | 说明 |
|------|------|
| **用户价值** | Kindle 是最大电子书生态，用户大量藏书为 AZW3 格式 |
| **技术方案** | 优先提取 KF8 ZIP 容器内的 EPUB 内容；失败时回退到 palmDOC 解压提取纯文本 |
| **实现文件** | `utils/azw3Parser.ts`, `renderers/Azw3Renderer.tsx` |
| **限制** | DRM 保护的文件无法读取；复杂排版可能有折损 |

#### ✅ P1 · FB2 (FictionBook)

| 属性 | 说明 |
|------|------|
| **用户价值** | 俄罗斯/东欧市场主流格式，中国也有一定用户群 |
| **技术方案** | FB2 是 XML 格式，DOMParser 解析后转 HTML，复用 ScrollRenderer |
| **实现文件** | `utils/fb2Parser.ts`, `renderers/Fb2Renderer.tsx` |

#### ✅ P2 · CBZ/CBR (漫画格式)

| 属性 | 说明 |
|------|------|
| **用户价值** | 漫画/画册阅读，差异化功能 |
| **技术方案** | JSZip 解包 + 图片逐张展示 + 缩放模式切换 |
| **实现文件** | `utils/cbzParser.ts`, `renderers/CbzRenderer.tsx` |

#### ~~P3 · MOBI (旧版 Kindle)~~ — 已放弃

| 属性 | 说明 |
|------|------|
| **放弃原因** | 私有二进制格式，无成熟 JS 库，开发成本远超用户价值 |
| **建议** | 提示用户用 Calibre 转换为 EPUB/AZW3 后导入 |

---

### 3.2 阅读体验增强

#### ✅ P0 · 翻页动画

| 属性 | 说明 |
|------|------|
| **描述** | EPUB/TXT/CBZ 阅读器支持四种翻页动画：无、滑动、覆盖、淡入 |
| **技术方案** | CSS @keyframes + 方向感知动画类，300ms 过渡 |
| **实现范围** | EpubRenderer, TxtRenderer, CbzRenderer |

#### ✅ P0 · 阅读进度可视化

| 属性 | 说明 |
|------|------|
| **描述** | 进度条上标记章节节点，显示「当前章节 / 总章节数」，预估剩余阅读时间 |
| **实现** | `ReaderProgress.tsx` — 章节标记点 + estimatedMinutes 计算 |

#### ✅ P1 · 标注与笔记

| 属性 | 说明 |
|------|------|
| **描述** | 选中文本后弹出操作菜单：多色高亮 (5色)、下划线 (5色)、添加笔记、复制、搜索、朗读、翻译、查词 |
| **实现文件** | `SelectionPopover.tsx`, `UnifiedReader.tsx` (handleAddAnnotation 等) |

#### ✅ P1 · 导出标注与笔记

| 属性 | 说明 |
|------|------|
| **描述** | 将一本书的所有标注和笔记导出为 Markdown / TXT / HTML 文件 |
| **实现文件** | `utils/exportAnnotations.ts`, `ReaderSidebar.tsx` (导出按钮) |

#### ✅ P2 · 文本朗读 (TTS)

| 属性 | 说明 |
|------|------|
| **描述** | 利用 Web Speech API 朗读当前页面内容，支持暂停/继续/调速/音调/语音包选择/定时关闭 |
| **实现文件** | `hooks/useTts.ts`, `components/TtsPanel.tsx` |

#### ✅ P2 · 双页/滚动模式切换

| 属性 | 说明 |
|------|------|
| **描述** | EPUB 阅读器提供三种布局模式切换：单页、双页（左右并排）、滚动（连续） |
| **技术方案** | epub.js `rendition.spread()` + `rendition.flow()` 动态切换 |

#### ✅ P2 · 页边距/对齐/字间距调节

| 属性 | 说明 |
|------|------|
| **描述** | 页边距（窄/正常/宽）、文本对齐（左对齐/两端对齐）、字间距 (0-10px) |
| **实现** | `useReaderSettings.ts` + 各渲染器 CSS 应用 |

#### ✅ P2 · 竖排/从右到左阅读支持

| 属性 | 说明 |
|------|------|
| **描述** | 支持日文/繁体中文竖排 (vertical-rl / vertical-lr) 和横排 |
| **实现** | `useReaderSettings.ts` writingMode + EPUB 渲染器 writing-mode 覆盖 |

---

### 3.3 书架与图书馆

#### ✅ P0 · 书架排序与视图切换

| 属性 | 说明 |
|------|------|
| **描述** | 排序（书名/作者/添加时间/最近阅读）+ 网格视图 + 列表视图 |
| **实现** | `Bookshelf.tsx` — sortOption, viewMode |

#### ✅ P1 · 书架搜索与过滤

| 属性 | 说明 |
|------|------|
| **描述** | 搜索框实时过滤书架中的书籍（按书名/作者） |
| **实现** | `Bookshelf.tsx` — getFilteredBooks |

#### ✅ P1 · 阅读状态管理

| 属性 | 说明 |
|------|------|
| **描述** | 每本书标记阅读状态：未读 / 阅读中 / 已读完，书架可按状态筛选 |
| **实现** | Book.status 字段 + updateBookStatus + 状态筛选下拉 |

#### ✅ P1 · 分类/标签/收藏夹

| 属性 | 说明 |
|------|------|
| **描述** | 用户可创建自定义分类（如"技术""小说""待读"），书籍可归入多个分类 |
| **实现** | Category 数据模型 + 分类管理弹窗 + assignBookToCategory |

#### ✅ P2 · 拖拽导入

| 属性 | 说明 |
|------|------|
| **描述** | 从文件资源管理器拖拽电子书文件到书架直接导入 |
| **实现** | `Bookshelf.tsx` — handleDrop (HTML5 Drag and Drop API) |

#### ✅ P2 · 元数据编辑

| 属性 | 说明 |
|------|------|
| **描述** | 右键书名 → 编辑元数据：书名、作者 |
| **实现** | `Bookshelf.tsx` — editingBook 模态表单 + updateBookMetadata |

#### ✅ P2 · 阅读统计

| 属性 | 说明 |
|------|------|
| **描述** | 书架展示阅读统计数据：总时长、阅读天数、连续天数、热力图 (近90天)、每日目标 |
| **实现** | `StatsView.tsx` + updateReadingStats |

---

### 3.4 数据与备份

#### ✅ P1 · 数据导出/导入

| 属性 | 说明 |
|------|------|
| **描述** | 将阅读进度、书签、标注、设置导出为 JSON 文件，支持导入恢复 |
| **实现** | bookStore.exportData/importData + IPC exportFile/importFile |

#### ✅ P2 · OPDS 支持

| 属性 | 说明 |
|------|------|
| **描述** | 支持 OPDS (Open Publication Distribution System) 协议，可从 Calibre 内容服务器直接下载书籍 |
| **实现文件** | `utils/opds.ts`, `components/OpdsBrowser.tsx`, Bookshelf + IPC download |

---

### 3.5 无障碍与国际化

#### ✅ P1 · 键盘快捷键面板

| 属性 | 说明 |
|------|------|
| **描述** | 按 `?` 弹出快捷键速查面板 |
| **实现** | `KeyboardShortcuts.tsx` |

#### ✅ P2 · 多语言支持

| 属性 | 说明 |
|------|------|
| **描述** | 中/英文 UI 切换，语言偏好持久化 |
| **技术方案** | `react-i18next` + `i18next`，翻译文件在 `i18n/index.ts` |
| **覆盖范围** | Bookshelf, ReaderSettingsPanel, ReaderSidebar 等核心组件 |

#### ~~P3 · 高对比度/色盲模式~~ — 已放弃

| 属性 | 说明 |
|------|------|
| **放弃原因** | 用户群体极小，六套主题已覆盖主要对比度需求 |

---

### 3.6 应用体验

#### ✅ P0 · 启动恢复

| 属性 | 说明 |
|------|------|
| **描述** | 关闭应用时记住当前打开的书籍和位置，下次启动自动恢复到阅读界面 |
| **实现** | `lastOpenedBookId` + App.tsx useEffect 恢复 |

#### ✅ P1 · 最近打开文件列表

| 属性 | 说明 |
|------|------|
| **描述** | 文件菜单显示最近打开的 10 个文件 |
| **实现** | `recentFiles` + addRecentFile + 主进程 recent-files.json |

#### ✅ P2 · 窗口大小/位置记忆

| 属性 | 说明 |
|------|------|
| **描述** | 启动时恢复上次的窗口大小和位置 |
| **实现** | `WindowState` + 主进程 window-state.json |

#### ✅ P2 · 最小化到系统托盘 + 托盘菜单

| 属性 | 说明 |
|------|------|
| **描述** | 关闭窗口时最小化到系统托盘，托盘图标右键菜单包含"显示/退出" |
| **实现** | `main.ts` — createTray + tray:set IPC |

---

### 3.7 性能优化

#### ✅ P1 · 大文件处理

| 属性 | 说明 |
|------|------|
| **描述** | 超大 EPUB (>50MB) 和 TXT (>10MB) 的加载性能优化 |
| **技术方案** | TXT 懒加载分页（PageBoundary 偏移量数组代替预分页字符串数组）；EPUB locations.generate 延迟到 setTimeout 避免阻塞首屏渲染 |
| **实现文件** | `utils/txtParser.ts` (getPageBoundaries), `renderers/TxtRenderer.tsx`, `renderers/EpubRenderer.tsx` |

#### ✅ P2 · 应用冷启动优化

| 属性 | 说明 |
|------|------|
| **描述** | 减少启动时间：React.lazy 延迟加载全部格式渲染器，Bookshelf 内动态 import 格式解析器 |
| **技术方案** | UnifiedReader 全部渲染器改为 `lazy(() => import(...))` + Suspense；Bookshelf 内各格式解析器改为 `await import()` 按需加载；主 bundle 从 2577KB → 371KB (减少 85%) |

---

## 4. 技术考量

### 4.1 新格式集成架构

```
DOCX/PDF/FB2/AZW3/CBZ 文件
    │
    ▼
格式解析器 (docxParser / pdfParser / fb2Parser / azw3Parser / cbzParser)
    │
    ▼
标准化中间表示 → HTML 或 Canvas 页面数组
    │
    ▼
格式阅读器组件 (DocxReader / PdfReader / Fb2Reader / Azw3Reader / CbzReader)
    │
    ▼
共享 UI 层 (Header, Sidebar, Settings, Progress)
```

### 4.2 性能原则

- **EPUB**: 按需加载章节（spine lazy loading），当前仅加载显示中的章节
- **PDF**: Canvas 只渲染当前页，ResizeObserver 响应式缩放，HiDPI 支持
- **TXT**: 大文件 (>5MB) 使用流式读取 + 按需分页
- **通用**: 所有阅读器共享主题/设置/侧边栏/进度条组件
- **ScrollRenderer**: MD/DOCX/FB2/AZW3 共享同一滚动渲染器实现

### 4.3 安全原则

- 所有文件操作仅通过 Electron IPC 在主进程完成
- 渲染进程不直接访问 Node.js API
- HTML 内容渲染前做 XSS 过滤（marked.js 已处理 Markdown，mammoth.js 已处理 DOCX）
- PDF 的 JavaScript 执行禁用

---

## 5. 开发进度

| 阶段 | 内容 | 状态 |
|------|------|------|
| **V0.3** | DOCX + 书架排序/视图切换 + 启动恢复 + 翻页动画 | ✅ 完成 |
| **V0.4** | PDF + 阅读进度可视化 + 标注(高亮) + 键盘快捷键面板 | ✅ 完成 |
| **V0.5** | 标注(笔记) + 导出标注 + 书架分类/标签 + 数据导出/导入 | ✅ 完成 |
| **V0.6** | FB2 + 阅读状态 + 书架搜索 + 最近文件 | ✅ 完成 |
| **V0.7** | 布局模式切换 + 页边距/对齐 + 阅读统计 + 拖拽导入 | ✅ 完成 |
| **V0.8** | CBZ + 元数据编辑 + 窗口记忆 + AZW3 + i18n | ✅ 完成 |
| **V1.0** | TTS + 双页模式 + 多语言 + OPDS + 大文件优化 + 冷启动优化 | ✅ 完成 |
| **待定** | — | 🔲 全部完成 |
| **已放弃** | MOBI + 高对比度/色盲模式 | ❌ 已放弃 |

---

*最后更新: 2026-06-02*
