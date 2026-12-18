# html-in-PPT

**上台用 HTML 做交互，交作业用 PPTX。两份都从同一份文稿生成。**

下载 [10 页离线编辑器](https://github.com/Silhouette-my/html-in-PPT/releases/download/v2.3.0/html-in-PPT-2.3.0.html)，用桌面浏览器打开。双击标题改字，拖动右侧图形，按 Ctrl / ⌘ + S 保存副本。打开副本就能接着改，不用安装、登录或连接 AI。

想先看导出效果？[下载同源对照包](https://github.com/Silhouette-my/html-in-PPT/releases/download/v2.3.0/html-in-PPT-examples-2.3.0.zip)，对照 HTML、保真 PPTX 和混合可编辑 PPTX。两种 PPTX 都有逐页原生备注，交互只在 HTML 中运行。[版本与使用边界](https://github.com/Silhouette-my/html-in-PPT/releases/tag/v2.3.0)

![在浏览器里把“想法”改成“实验”，拖动并缩放图形，保存副本后重新打开](assets/screenshots/editing.gif)

[对象编辑](references/editing.md) · [Agent 局部修改](references/agent-patches.md) · [上台演讲](#我想上台讲) · [生成 PPTX](#我需要老师要求的-pptx) · [安装 skill](#安装为-skill) · [导出说明](references/pptx-export.md)

## 能做什么

- **按自己的节奏讲。** 点击或按方向键逐步展开内容，再翻页；支持撤回步骤、概览和指定页跳转。
- **现场操作模型。** 实时函数图表、可暂停的阻尼弹簧、可拖动的 CSS 3D 示例，可按主题替换。
- **一份讲稿，两处使用。** HTML 的逐页 `speaker-note` 同时用于演讲者控制台和 PPTX 原生备注，支持段落、要点与操作提示。
- **按用途导出。** 默认按页截图，优先保留排版；加 `--mode hybrid` 可把支持的文本、图片、形状、简单表格与条形图导出为原生对象。复杂交互保留为静态图层。

## 双击改字，拖动对象

打开下载好的 HTML，在封面双击标题，修改文字后单击空白。标题仍在原布局中；单击它，选**转为自由布局**，就能拖动。右侧图形可直接拖动。拖动角点缩放，按住 Shift 保持比例，拖上方圆柄旋转；Esc 放弃当前拖动。双击交互模型可操作它，右上角“预览 → 编辑对象”返回编辑。

在“插入”里添加文本框、本地图片和形状。用 ⌘ / Ctrl + Z 撤销，⌘ / Ctrl + S **保存 HTML 副本**。有未保存的修改时，刷新或关闭会请求浏览器提醒。关闭前请确认下载成功；重开下载的文件即可继续编辑。网页不会覆盖原件或上传云端。标题栏的 `.pptx` 只是显示名称，实际下载扩展名是 `.html`。详见[对象编辑与旧稿迁移](references/editing.md)。

按 Shift 多选、框选或右键对象，在“排列”里组合、对齐和等距分布，在“图层”里选中被遮挡的对象。拖动缩略图排序，右键复制页面。点击底部备注条填写讲稿，支持段落、列表和提示。

## 和 Agent 一起局部修改

选中对象，点击“Agent 修改”，复制选区信息给 Agent。粘贴返回的 JSON，预览每处改动再确认，整批可一次撤销。只需交换选区描述和补丁，不用发整份文件。表格、条形图可双击编辑，模型初始参数在“格式”中调整。[补丁示例与字段范围](references/agent-patches.md)

## 我想上台讲

如果已下载源码，直接双击 `assets/deck-template.html`。看示例和编辑不需要 Node.js、Python 或服务器。

10 页示例中，第 2–3 页展示逐步讲解，第 6 页可调整函数参数，第 7 页是弹簧模拟，第 8 页可旋转三维模型。点“演示”从当前页单屏放映；点旁边的下拉箭头选“演示者视图”，主窗口显示当前页、下一页预览、讲稿、计时和导航，另开纯观众窗口。把观众窗口拖到投影屏并全屏，只共享该窗口。双击打开 HTML 即可，无需先启动服务器；按 Esc 返回工作区。

## 我需要老师要求的 PPTX

### 1. 把材料和 skill 交给 agent

不必先安装成全局技能。让有本地文件与命令执行权限的 agent 访问本仓库和你的材料，然后发送：

> 请先阅读这个仓库的 SKILL.md，按 html-deck 流程，根据我提供的项目和实验结果制作一个 8 分钟中文 pre。受众是同班同学，重点讲问题、实现思路和结果。请生成 HTML 幻灯片和逐页讲稿，并完成带备注的 PPTX、配套 HTML 和 ZIP。资料：……

agent 负责内容、视觉设计和讲稿；模板负责放映交互，脚本负责自动导出。仅粘贴 GitHub 链接并不能给没有文件或执行工具的聊天模型增加这些能力。

### 2. 一条命令导出

要求 Node.js 22+，推荐 **22 或 24 LTS**，在仓库根目录首次执行：

```bash
npm ci
npm run browser:install
npm run doctor
```

`npm run browser:install` 下载失败时，可以显式复用系统已安装的 Chrome（`chrome`）或 Edge（`msedge`）。macOS / Bash 示例：

```bash
HTML_DECK_BROWSER_CHANNEL=chrome npm run doctor
HTML_DECK_BROWSER_CHANNEL=chrome npm run export -- --html "presentation.html" --output-dir "delivery"
```

Windows PowerShell 的设置方式及排错见 [系统浏览器用法](references/pptx-export.md#下载受限时使用系统-chrome--edge)。

agent 完成 `presentation.html` 后执行：

```bash
npm run export -- --html "presentation.html" --output-dir "delivery"
```

也可以直接用 `assets/deck-template.html` 作为输入，试跑完整流程。`delivery` 必须是尚不存在的新目录。反复修改可用 `--auto-version "delivery"` 替代 `--output-dir`，自动分配 `delivery-001` 等新目录。Windows 和 macOS 命令相同，路径含空格时加引号。

```text
delivery/
  presentation.html
  presentation.pptx
  presentation-bundle.zip   ← 分发这份，两份文件一起解压
  slides/                  ← 逐页截图，供检查画面
  manifest.json
  validation.json
```

默认每个 HTML 页面对应一张完整截图；讲稿进入 PPTX 原生备注。需要按步骤拆页或只交部分页时，见[导出说明](references/pptx-export.md)。

### 3. 在 PowerPoint 里继续编辑

```bash
npm run export -- --html "presentation.html" --mode hybrid --auto-version "delivery/editable"
```

混合模式把支持的文字、图片、形状、简单表格及条形图写成原生对象。复杂 SVG、模拟、3D 等保留为静态图层。查 `manifest.json → hybrid` 可定位哪些对象或页面转为图片、具体原因和首页链接对象。字体、行距及图表样式可能与浏览器略有差异，交付前请在目标 Office 中检查。

**用 Mac 版 WPS？** 混合版可改字、移动对象、编辑表格和备注。要改图表数值，选中图表 →「图表工具」→「编辑数据」，在另开的表格窗口修改，关闭表格后保存演示稿。旁边的表格是独立对象。放映时可直接切到预先打开的 HTML；需要从首页点击进入时，下载 [WPS 本机跳转包](https://github.com/Silhouette-my/html-in-PPT/releases/download/v2.3.0/html-in-PPT-WPS-local-2.3.0.zip)，解压后在该文件夹执行 `npm run present`（Node.js 22+）。[自己导出本机跳转版](references/pptx-export.md#在-mac-上用-wps-修改和放映)

从同一份示例对比两种结果：

```bash
npm run example:hybrid -- "delivery/双模式示例.html"
npm run export -- --html "delivery/双模式示例.html" --auto-version "delivery/保真"
npm run export -- --html "delivery/双模式示例.html" --mode hybrid --auto-version "delivery/可编辑"
```

## 现场浏览器不能用

两种 PPTX 都能独立播放，逐页备注也随文件交付。第一页的本地链接需要同目录配套 HTML；若现场电脑禁止打开本地 HTML，就用 PPTX 完成静态展示。模型、动画与自定义 HTML 交互在配套 HTML 中运行。

## 我要修改内容

在浏览器中编辑并**先保存副本**，用保存后的文件作为 `--html` 输入，导出到新目录。PPTX 由脚本读取磁盘文件生成，无法读取另一窗口中的未保存修改。画面与 HTML 对应，讲稿来自同一份 `speaker-note`。说明与重导出方法见[导出说明](references/pptx-export.md)。

导出使用锁定的 Playwright Chromium、PptxGenJS 和 JSZip，不依赖 Codex 专用运行时、Python 或 Office。首次安装需要网络；依赖准备好后，自包含 HTML 可离线导出。导出会运行 HTML 中的脚本，请使用自行生成或已审阅的文件。输入要求、已有 PNG 的导出入口和错误处理见 [导出说明](references/pptx-export.md)。

## 安装为 skill

可以直接让 Agent 阅读当前目录的 `SKILL.md`。要安装固定版本，请下载 [v2.3.0 源码](https://github.com/Silhouette-my/html-in-PPT/archive/refs/tags/v2.3.0.zip)，解压到工具的技能目录。以下命令安装当前主分支；若目标已存在，先检查，不要覆盖。

macOS 终端：

```bash
git clone https://github.com/Silhouette-my/html-in-PPT.git "$HOME/.codex/skills/html-deck"
```

Windows PowerShell：

```powershell
git clone https://github.com/Silhouette-my/html-in-PPT.git "$env:USERPROFILE/.codex/skills/html-deck"
```

设置了 `CODEX_HOME` 时使用其 `skills/html-deck` 子目录。重新打开会话后，可显式调用 `$html-deck`；其他 agent 按其自己的技能目录和调用方式安装。下载 ZIP 不等于安装，安装 skill 也不会自动安装 npm 依赖。

skill 是模型读取的工作说明和资源包，不是后台服务。生成完的 HTML 靠自身 JavaScript 运行，不需要 AI 在线。生成质量仍取决于材料和执行模型。

## 演示前检查

1. 解压 ZIP，保持 HTML 与 PPTX 在同一文件夹；只上传 PPTX 时，静态页面仍可读，但接收者没有配套 HTML 就无法打开交互版。
2. 按 ZIP 内的 `使用说明.txt` 操作。在目标电脑上放映第一页，保真版点击画面，混合版点击说明中指定的标题或图层。macOS 可能要求授予 HTML 文件访问权限，Windows 可能显示 Office 外部链接提示；确认目标后操作，不需要关闭全局安全保护。
3. 检查浏览器字体、全屏、弹窗和投屏对象。讲稿留在主窗口，只把观众窗口投出去。扩展显示和线上会议共享对象说明见[放映指南](references/presenting.md)。

HTML 支持离线播放，交互不在 PPTX 内运行。PowerPoint 网页版和其他演示软件是否允许打开本地 HTML，需由目标软件决定。完整操作见 [放映指南](references/presenting.md)。

Windows 10/11 双击 [`scripts/present.cmd`](scripts/present.cmd)，默认打开脚本目录下的 `../assets/deck-template.html`，不存在时弹出文件选择器；拖放 HTML 可指定其他文稿。启动器使用系统自带的 PowerShell/.NET 和专用 Edge/Chrome 窗口，无需 Node.js、npm、Python 或额外下载。初始窗口在启动脚本的屏幕居中，按可用区域适配为 **16:9**。点击页面的“演示”，允许屏幕管理后，观众窗口自动在另一块屏幕全屏，主窗口保留讲稿。按 Q、Esc 或 Ctrl+C 一并关闭本次浏览器窗口和服务。CMD 与 HTML 始终是两个独立文件。

自动选择投影屏幕属于可选增强，系统需设为扩展显示。普通双窗口放映可直接打开 HTML；开发者及其他平台也可运行 `npm run present -- --html "presentation.html"`。启动参数、屏幕权限及手动放置步骤见[自动双屏](references/presenting.md#自动双屏先选观众屏再全屏观众窗口)。

## 文档与开发

- [SKILL.md](SKILL.md)：agent 的制作流程与交付要求。
- [对象编辑与迁移](references/editing.md)：编辑、保存、复制页面和旧稿边界。
- [Agent 补丁](references/agent-patches.md)：选区描述、操作范围、版本和撤销。
- [设计指南](references/design-guide.md)：论点、页面布局与讲稿。
- [交互编写](references/interactive-authoring.md)：步骤、模型控件、生命周期和静态替代。
- [导出说明](references/pptx-export.md)：自动导出、环境检查与排错。
- [放映指南](references/presenting.md)：快捷键、讲稿、打印与现场使用。
- [界面参考](references/interface-reference.md)：PowerPoint 的界面与放映操作参考。

修改页面内容时编辑模板的 `DECK CONTENT START/END` 区域；修改交互时编辑模板内联脚本；修改导出时从 `scripts/export_deck.mjs` 入手。`scripts/new_deck.py` 是可选的 Python 3 模板复制工具，不会自动写作，也不是导出的前置依赖。

准备好 npm 依赖和 Chromium 后运行 `npm test`。测试覆盖步骤状态、双端路径与快捷键、真实 10 页截图导出、图片顺序和尺寸、首页链接、ZIP 内容及拒绝覆盖等行为。[GitHub Actions](https://github.com/Silhouette-my/html-in-PPT/actions/workflows/platform-tests.yml) 在 Windows/macOS 执行同一套检查。Windows 另检查 `present.cmd` 的默认模板、特殊字符路径、HTTP 访问范围、专用浏览器权限、并发配置隔离与 Q 退出清理，测试子进程的 PATH 中不包含 Node.js/npm/Python。此项可单独运行 `node scripts/test_windows_present.mjs`；测试工具使用 Node.js，启动器自身不依赖它。浏览器测试覆盖本地入口的弹窗、授权成功及拒绝后的回退；物理屏幕与跨屏全屏使用模拟接口，仍需真机验收。

只验证编辑器可运行 `npm run test:editor`；混合导出用 `npm run test:hybrid`。Windows Office、真实多显示器和系统权限需在目标设备确认。html-in-PPT 是独立项目，与 Microsoft PowerPoint 和 WPS Office 无隶属关系。

遇到问题可以 [提 issue](https://github.com/Silhouette-my/html-in-PPT/issues)，附上系统、Node 版本、执行命令和报错；提供最小示例时先移除私人资料。
