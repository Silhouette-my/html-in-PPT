# 让 Agent 只改选中的对象

在本地 [示例](../assets/deck-template.html) 中 Shift 点选封面标题和右侧图形，打开“开始 → Agent 修改”（或“审阅 → Agent 局部修改”）。展开“查看将要复制的内容”，核对后点击“复制选区信息”。将这段 JSON 发给 Agent，例如：

> 请按 html-deck 的 v1 补丁格式，把标题里的“想法”改为“推理”，保留换行与着色；将封面图形左移 32 px。只返回 JSON，沿用我提供的 revision 和对象 ID。

把结果粘回原窗口，选择“预览改动”。检查当前页码、对象名、ID、选区外提示和前后值，再**确认应用**。⌘ / Ctrl + Z 一次撤销整批。要交付时保存 HTML 副本。这里没有在线 AI、后台传输、实时多人同步或 API 密钥；分享哪段上下文由你决定。

```json
{
  "version": 1,
  "revision": "用选区 JSON 中的实际 revision 替换",
  "operations": [
    {"action":"text","id":"cover-title","find":"想法","text":"推理"},
    {"action":"move","id":"cover-art","dx":-32,"dy":0}
  ]
}
```

## 操作约定

一批 1–100 个对象，**同一 ID 只能出现一次**。只接受列出的键和类型，颜色为 `#RRGGBB`，数值不用字符串。每次编辑、撤销、重做都会换 revision，页号和对象名只用于显示。对象移页请用“格式 → 移动到”保留 ID，复制则生成新 ID。旧补丁被拒绝时重新取上下文，不能擅自替换版本号跳过比对。

| action | 除 id、action 之外的字段 |
| --- | --- |
| text | `text` 最多 10,000 字，换行用 `\n`。可选 `find` 指定单个文字节点内的唯一片段，保留其他格式；不指定时替换整段为纯文本。 |
| move | `dx`、`dy` 至少一个，设计像素，范围分别为 ±6400、±3600。 |
| geometry | 自由对象的 `x`、`y`（旋转前左上角）、`w`、`h`、`angle`（顺时针角度），至少一个。坐标 ±6400 / ±3600，尺寸 1–6400 / 1–3600，角度 ±360。移动或调整后对象须与 1600×900 画布相交；先在界面中转换自动布局、解除组合。 |
| style | 文字：`color`、`fontSize` 6–400 px、`fontWeight` 整数 100–900、`fontFamily`（字体菜单值）、`lineHeight` 0.7–4 倍、`letterSpacing` −20 至 100 px、`textAlign`（left/center/right/justify）。文字和形状可设 `backgroundColor`，形状可设 `borderColor`、`borderWidth` 0–60 px，图片和形状可设 `borderRadius` 0–1600 px，所有类型支持 `opacity` 0–1。 |
| component | `params` 中只使用选区给出的参数、范围和步长。曲线为 `k, mid`，弹簧为 `damping, stiffness`，立方体为 `yaw, pitch`。写入文稿初值，现场滑块不会改写它。 |
| chart | 模板条形图的 `legend`、`axisTitle`、`axisMax`（0.001–10⁹）、`data`，可选其一或组合。数据为 1–10 个 `{"label":"甲","value":75,"color":"#2563EB"}`，值在 0 到轴上限之间。 |
| cell | `row`、`column` 从 0 开始，`text` 为纯文本；第 0 行是表头。 |
| table | `cells` 为等长的二维字符串数组，含表头 2–20 行、1–12 列；也可只改 `headerFill`、`rowFill`、`borderColor`、`fontSize`（8–120 px）。 |

独立检查排版：长标题、大表格或密集图表可能需要扩大对象、缩短内容或分成两页。新表格和条形图可从“插入”创建，双击进入数据编辑器；组件初值在“格式”中编辑。

## 本地接口

在自己的可信页面中使用 `window.htmlDeck.editor`。它的 `version` 为 1，独立于放映 API 的版本。以下示例中 `patch` 是上面的对象或 JSON 字符串。

```js
const editor = window.htmlDeck.editor;
const selected = editor.getContext();
const changes = editor.preview(patch);   // 只读，含当前页码和前后值
// 人工核对 changes 后再调用：
editor.apply(patch);                    // 重新校验，整批一条历史
```

只复制所选对象的结构化描述，不含整份 HTML、未选页面、讲稿、图片字节、隐藏脚本或本次计时与动画状态。补丁以文稿内的稳定 ID 寻址，可以涉及选区外对象；请核对预览。校验先于写入，锁定对象、重复/缺失 ID、过期版本、未知操作、事件属性、任意 HTML 或越界参数导致整批拒绝。该入口用于数据交换，不会隔离 HTML 作者自己写的 JavaScript；只运行可信文稿。
