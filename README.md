# html-in-PPT

**上台用网页讲，交稿用 PPTX。** 在浏览器里拖动滑块、演示模型，讲稿留在自己的屏幕上。队友还要改稿？同一份 HTML 也能导出带原生文本框、表格和条形图的 PPTX。

[下载离线编辑器](https://github.com/Silhouette-my/html-in-PPT/releases/download/v2.3.0/html-in-PPT-2.3.0.html) · [对比两种 PPTX](https://github.com/Silhouette-my/html-in-PPT/releases/download/v2.3.0/html-in-PPT-examples-2.3.0.zip) · [安装 Agent Skill](#安装为-skill)

![在浏览器里把“想法”换成“实验”，拖动并缩放图形，再保存、重新打开 HTML 副本](assets/screenshots/editing.gif)

## 先试一页，不用安装

用桌面浏览器打开下载的 **10 页 HTML**，无需登录、联网或连接 AI。

- **第 1 页，改稿。** 双击标题改字，拖动右侧图形，按 Ctrl / ⌘ + S 保存副本。打开下载的 `.html` 就能接着改。
- **第 6 页，调参数。** 双击曲线，把 `k` 从 1 拖到 3，观察曲线中间的斜率。第 7 页能改变弹簧阻尼，第 8 页能旋转三维模型。

![拖动逻辑函数的参数滑块，曲线和计算结果实时更新](assets/screenshots/curve.gif)

## 交稿选哪一版？

| | 默认保真版 | 混合可编辑版 |
| --- | --- | --- |
| 什么时候用 | 保留排版、换电脑放映 | 交给队友继续改稿 |
| 页面内容 | 每页一张完整截图 | 支持的文字、图片、形状、简单表格和条形图可单独编辑 |
| 模型和复杂效果 | 随整页截图保留 | 难以拆分的对象或整页转为静态图 |
| 逐页原生备注 | 有 | 有 |
| 导出选项 | 默认，无需加参数 | `--mode hybrid` |

**现场互动用 HTML。** PPTX 不运行网页脚本，改动也不会写回 HTML。两种 PPTX 都能单独放映；教室电脑打不开网页时，直接放保真版。

### 在 WPS 里试两次修改

[下载四页对照包](https://github.com/Silhouette-my/html-in-PPT/releases/download/v2.3.0/html-in-PPT-examples-2.3.0.zip)，解压后打开 **双模式示例-混合可编辑.pptx**。下面是用 Mac 版 WPS 修改前后的文件渲染对照。

| 修改前 | 保存后 |
| --- | --- |
| ① 一份文稿<br>![标题“一份文稿，两种用法”靠左](assets/screenshots/title-before.png) | ① 一份课件<br>![改字并右移，原位置没有残影](assets/screenshots/title-after.png) |
| ② 表格 42，图表 42<br>![表格和条形图中方案 A 都是 42](assets/screenshots/chart-before.png) | ② 表格 42，图表 **57**<br>![重开后第一根条形变长，左侧表格不变](assets/screenshots/chart-after.png) |

1. **第 1 页，挪标题。** 把“一份文稿”改成“一份课件”，再向右拖动标题。原位置没有留下旧字，右侧图形也没动。
2. **第 2 页，改图表。** 选中右侧条形图 → **图表工具 → 编辑数据**。在另开的表格窗口把 B2 从 42 改成 57，按回车并关闭表格，保存再重开演示稿。图表仍是 **57**；左表是独立对象，仍为 **42**。

第 3 页还能单独移动箭头。想让第 4 页的弹簧动起来，请打开同包里的 HTML。[查看导出范围和 WPS 操作](references/pptx-export.md)

## 我想上台讲

点“演示”从当前页放映。需要讲稿时，点旁边的下拉箭头，选 **演示者视图**。在扩展显示模式下，把观众窗口拖到投影屏并全屏；线上会议也只共享这个窗口。主窗口保留当前页、下一页、逐页讲稿、计时和导航。

![左侧是观众窗口，右侧是演讲者的下页预览与讲稿；从曲线切到弹簧时两个窗口同步翻页](assets/screenshots/presenter.gif)

第 2–3 页可用方向键逐步展开内容，Esc 返回工作区。放映前在目标电脑上检查字体、弹窗和共享窗口。[放映快捷键和双屏设置](references/presenting.md)

<a name="现场浏览器不能用"></a>
<a name="演示前检查"></a>

<details>
<summary>Windows 自动双屏、Mac WPS 首页跳转与离线备用</summary>

- **Windows 10/11**：下载并解压[完整源码](https://github.com/Silhouette-my/html-in-PPT/archive/refs/heads/main.zip)，双击 [`scripts/present.cmd`](scripts/present.cmd)，或将 HTML 拖到启动器上。默认打开 `assets/deck-template.html`，找不到时会让你选择文件。启动器使用系统 PowerShell/.NET 和独立的 Edge/Chrome 窗口，不需要 Node.js、npm 或 Python。启动时窗口按 16:9 居中；先设为扩展显示，点击“演示”并允许屏幕管理后，观众窗口会尝试在另一块屏幕全屏。按 Q、Esc 或 Ctrl+C 结束本次放映和本机服务。[自动双屏](references/presenting.md#自动双屏先选观众屏再全屏观众窗口)
- **Mac 版 WPS**：最简单的方法是提前用浏览器打开 HTML。需要从 PPTX 首页跳转时，解压 [WPS 本机跳转包](https://github.com/Silhouette-my/html-in-PPT/releases/download/v2.3.0/html-in-PPT-WPS-local-2.3.0.zip)，在放映电脑的解压目录运行 `npm run present`（Node.js 22+），保留终端。放映时点保真版首页图片或混合版首页标题，结束后按 Ctrl+C。[自己导出本机跳转版](references/pptx-export.md#在-mac-上用-wps-修改和放映)
- **普通分发包**：完整解压 ZIP，保持 HTML 和 PPTX 在同一目录。首页链接需要配套 HTML，能否打开本地文件取决于演示软件与系统权限。按包内的 `使用说明.txt` 核对链接目标，不要关闭全局安全保护。

</details>

<a name="我要修改内容"></a>

## 双击改字，拖动对象

自动排版的标题可以直接改字。要自由拖动，先单击标题，选 **转为自由布局**。拖动角点缩放，按住 Shift 保持比例，拖上方圆柄旋转。Esc 放弃当前拖动，Ctrl / ⌘ + Z 撤销。

- **插入和排列**：插入文本框、本地图片和形状。按 Shift 多选或框选，在“排列”里组合、对齐、等距分布，在“图层”里选中被遮挡的对象。
- **表格和模型**：双击表格或条形图编辑数据。模型初始参数在“格式”中调整，双击模型可操作它，右上角“预览 → 编辑对象”返回编辑。
- **页面和备注**：拖动缩略图排序，右键复制页面。点击底部备注条填写讲稿，支持段落、列表和操作提示。HTML 演讲者视图和 PPTX 原生备注共用同一份讲稿。

**保存的是 HTML 副本。** 标题栏的 `.pptx` 是显示名称。网页不会覆盖原件或上传云端；关闭前请确认下载成功。[对象编辑和旧稿迁移](references/editing.md)

## 和 Agent 一起局部修改

选中要改的对象 → **Agent 修改** → 复制选区信息给外部 Agent。粘回 JSON 补丁，预览每处差异再确认。整批修改可一次撤销，过期补丁会被拒绝。发送前检查选区内容，无需提供整份文稿。[补丁示例与字段范围](references/agent-patches.md)

<a name="我需要老师要求的-pptx"></a>

## 导出带备注的 PPTX

**先在浏览器中保存副本。** 导出脚本只读取磁盘上的文件，输入应是按本项目模板制作的自包含 HTML。导出时会执行其中的脚本，只使用自己制作或已审阅的文件。

### 准备导出环境

下载[源码](https://github.com/Silhouette-my/html-in-PPT/archive/refs/heads/main.zip)并解压。使用 Node.js 22+（推荐 22 或 24 LTS），在仓库根目录首次运行：

```bash
npm ci
npm run browser:install
npm run doctor
```

首次安装需要网络。依赖和浏览器就绪后可以离线导出，不需要 Office 或 Python。下载 Chromium 受限时，可[使用已安装的 Chrome 或 Edge](references/pptx-export.md#下载受限时使用系统-chrome--edge)。

### 从同一份 HTML 导出两版

将下面的 `presentation.html` 换成保存后的文件路径。也可以用 `assets/deck-template.html` 试跑。两条命令独立，按需选一条或都执行：

```bash
npm run export -- --html "presentation.html" --auto-version "delivery/fidelity"
npm run export -- --html "presentation.html" --mode hybrid --auto-version "delivery/editable"
```

`--auto-version` 会创建带编号的新目录。要指定尚不存在的目录，可换成 `--output-dir "delivery"`。路径含空格时保留引号。

- **交文件**：每个目录里有 HTML、PPTX 和 `*-bundle.zip`。需要同时交付两种文件时，发送 ZIP，让对方完整解压。
- **查差异**：`slides/` 是逐页截图，`manifest.json` 的 `hybrid` 记录对象和转为图片的原因，`validation.json` 记录校验结果。混合版的字体、换行和图表样式可能有差异，交付前在目标软件里检查。

<details>
<summary>复现上面的四页示例</summary>

```bash
npm run example:hybrid -- "delivery/双模式示例.html"
npm run export -- --html "delivery/双模式示例.html" --auto-version "delivery/保真"
npm run export -- --html "delivery/双模式示例.html" --mode hybrid --auto-version "delivery/可编辑"
```

更多选项见[导出说明](references/pptx-export.md)，包括按步骤拆页、只导出部分页和复用已有 PNG。

</details>

## 安装为 Skill

**只用一次**：直接让能读本地文件、执行命令的 Agent 读取仓库里的 [SKILL.md](SKILL.md)，提供材料后发送：

> 请先读 SKILL.md，用我提供的实验材料做一份 8 分钟中文课堂汇报。第 1 页先说结论，模型页可以现场调参，逐页写好讲稿。保留离线 HTML，导出带原生备注的混合可编辑 PPTX，再给我一份默认保真版备用。

**长期使用**：按下面的命令安装主分支，或下载 [v2.3.0 源码](https://github.com/Silhouette-my/html-in-PPT/archive/refs/tags/v2.3.0.zip)固定版本。目标目录已存在时先检查，不要直接覆盖。

macOS 终端：

```bash
git clone https://github.com/Silhouette-my/html-in-PPT.git "$HOME/.codex/skills/html-deck"
```

Windows PowerShell：

```powershell
git clone https://github.com/Silhouette-my/html-in-PPT.git "$env:USERPROFILE/.codex/skills/html-deck"
```

设置了 `CODEX_HOME` 时改用其 `skills` 子目录。重启会话后可显式调用 `$html-deck`。其他 Agent 可按各自的技能目录安装。安装 Skill 不会自动安装导出依赖；生成的 HTML 不需要 AI 在线运行。

## 文档与开发

[设计指南](references/design-guide.md) · [交互编写](references/interactive-authoring.md) · [界面参考](references/interface-reference.md) · [放映指南](references/presenting.md) · [导出说明](references/pptx-export.md) · [反馈问题](https://github.com/Silhouette-my/html-in-PPT/issues)

<details>
<summary>修改模板、运行测试与报告问题</summary>

在 `assets/deck-template.html` 里编辑 `DECK CONTENT START/END` 之间的页面，交互逻辑在模板内联脚本中。导出入口是 `scripts/export_deck.mjs`；`scripts/new_deck.py` 只复制模板，不自动写作。

安装依赖和 Chromium 后运行 `npm test`。只验证编辑器用 `npm run test:editor`，混合导出用 `npm run test:hybrid`。[GitHub Actions](https://github.com/Silhouette-my/html-in-PPT/actions/workflows/platform-tests.yml) 在 Windows 和 macOS 测试编辑、放映、逐页导出、备注、首页链接、ZIP 与拒绝覆盖。Windows 启动器可单独运行 `node scripts/test_windows_present.mjs`，检查特殊路径、权限、并发隔离、退出清理及不含 Node.js、npm 和 Python 的启动环境。

跨屏测试使用模拟接口，Windows Office、物理屏幕及系统权限仍需在目标设备验证。报告问题请附系统、Node.js 版本、命令和报错，最小示例请先移除私人资料。

</details>

## 许可证

Silhouette-my 对其拥有版权的代码和文档采用 [MIT 许可证](LICENSE)。可以修改、分发和商用；分发软件副本或实质部分时，须保留版权与许可声明。你自己撰写的讲稿、研究数据和插图不会因此自动采用 MIT。

外部作者在 [#2（系统浏览器支持）](https://github.com/Silhouette-my/html-in-PPT/pull/2) 和 [#4（Windows 启动与双屏）](https://github.com/Silhouette-my/html-in-PPT/pull/4) 中贡献的内容，由原作者授权。[启动器引用的浏览器管理逻辑](scripts/present.cmd#L333-L355) 已附原作者的 MIT 声明。依赖项沿用各自许可证。

html-in-PPT 是独立项目，与 Microsoft PowerPoint 和 WPS Office 无隶属关系。
