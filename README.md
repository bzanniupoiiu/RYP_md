# 桃笺 · RYP Markdown

一款面向 Windows 的淡粉色 Markdown 编辑器。适合整理读书笔记、科研公式和代码片段。

![桃笺编辑器预览](preview.png)

## 快速使用

从 [Releases](../../releases/latest) 下载 Peach-win-x64.zip，解压整个目录，运行 Peach.exe。需要 Windows 10/11 x64、.NET Framework 4.8 与 Microsoft Edge WebView2 Runtime。程序尚未进行代码签名。

首次使用时，在 Windows 默认应用设置中搜索 .md，选择 Peach.exe 即可关联。请保留同目录的 ui、DLL 和导出工具。

## 写作与整理

- 支持多标签、目录树、文档大纲、最近文件与阅读位置记忆。
- 支持即时渲染、源码编辑、查找替换、KaTeX 公式、Mermaid 和代码高亮。
- 已保存的文档可粘贴 PNG，图片写入同名 .assets 文件夹。迁移笔记时请一起复制。
- PDF 由 WebView2 导出，Word 和 HTML 使用 Pandoc，复杂图表与本地图片可能需要另行调整。
- 编辑时保留本机草稿。自动写回已命名文件需点击底栏开关。超过 12 万字符时优先使用源码模式。
- 本机用户数据存放于 %LOCALAPPDATA%\RYP_Peach，使用共享电脑时请注意草稿和最近文件的隐私。

## 快捷键

| 快捷键 | 功能 |
| --- | --- |
| Ctrl + O / N / W | 打开、新建、关闭标签 |
| Ctrl + S / Ctrl + Shift + S | 保存、另存为 |
| Ctrl + F / H | 查找替换 |
| Ctrl + / | 切换源码 |
| F8 | 专注模式 |

## 可选 AI 助手

点击星光按钮，输入兼容 OpenAI Chat Completions 的完整接口地址、模型名和个人密钥。先打开文件夹即可在本地按关键词检索 Markdown 文件。检查待发送的材料，点击发送并确认后，才会向选定接口发起模型请求。密钥仅供当前运行使用。请只使用可信接口。

## 从源码构建

在 Windows x64 上准备 PowerShell、Node.js 与 npm、Python 与 pip、.NET Framework 4.8。首次构建需要联网下载依赖。在仓库根目录运行 PowerShell 脚本 ./build.ps1，生成 out/Peach/Peach.exe 与 out/Peach-win-x64.zip。

安装 Edge 后可用 node check.cjs 运行编辑界面冒烟测试。第三方组件说明见 [THIRD_PARTY.md](THIRD_PARTY.md)。

