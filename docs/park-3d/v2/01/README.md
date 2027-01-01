# V2-01 · 运行基线

在 macOS 的 Chrome 159.0.8154.113 中运行。桌面为 1440×900，竖屏为 390×844 并启用触控。两种尺寸均为无头浏览器，未覆盖真机。

| 视口与语言 | 逐项记录 | 全景 | 主入口 | 湖岸 | 儿童区 | 山脊 | 列车 |
|---|---|---|---|---|---|---|---|
| 1440-zh | [37 / 37](1440-zh.json) | [图](1440-zh-overview.jpg) | [图](1440-zh-gate.jpg) | [图](1440-zh-center_lake.jpg) | [图](1440-zh-cheer_playland.jpg) | [图](1440-zh-ridge_bridge.jpg) | [图](1440-zh-train.jpg) |
| 1440-en | [37 / 37](1440-en.json) | [图](1440-en-overview.jpg) | [图](1440-en-gate.jpg) | [图](1440-en-center_lake.jpg) | [图](1440-en-cheer_playland.jpg) | [图](1440-en-ridge_bridge.jpg) | [图](1440-en-train.jpg) |
| 390-zh | [37 / 37](390-zh.json) | [图](390-zh-overview.jpg) | [图](390-zh-gate.jpg) | [图](390-zh-center_lake.jpg) | [图](390-zh-cheer_playland.jpg) | [图](390-zh-ridge_bridge.jpg) | [图](390-zh-train.jpg) |
| 390-en | [37 / 37](390-en.json) | [图](390-en-overview.jpg) | [图](390-en-gate.jpg) | [图](390-en-center_lake.jpg) | [图](390-en-cheer_playland.jpg) | [图](390-en-ridge_bridge.jpg) | [图](390-en-train.jpg) |

## 检查边界

- 每个 JSON 的 viewport、lang、browser 适用于同文件的所有 visits。每个 ID 通过导览列表按钮查找，确认产生聚焦动画，快进至结束，点击详情主按钮，再从相应出口返回。每个点位重复两次。cycles 记录实际按钮 ID 与退出选择器。
- 24 个内部场景以渲染器已有绘制调用为进入条件，12 个户外体验以乘坐状态与退出按钮就绪为条件，猫咪梦乡以打哈欠动画出现为条件。退出后检查外景恢复且无在途乘坐。四组共 296 次进出。使用 DOM 点击，未逐项验证手指可达性或完整游玩时长。
- 四组均检查 / 与 /prototype/park-3d.html 的 37 项配置、/?v=1 的 24 项配置和 /atlas.html 应用挂载。旧入口只验证启动。errors 收集页面异常和 HTTP 失败，控制台错误由 tour 另查。
- 首轮两页均未挂载已有搜索模块。桌面中文/英文全景显示 34/30 个标签，手机为 11/8 个。搜索修复、逐站下车、附属景物和铁路净空结果见 [V2-02](../02/README.md)。

## 性能口径

[原始三轮数据](performance.json) 来自本地生产预览，每轮新建浏览器上下文，中文、低画质、设备像素比 1。ready 是导航开始到场景对象存在且加载层允许交互的毫秒数。每轮连续采集全景旋转 90 帧、列车八站到再次抵达首站、中心湖演出进入播放后 90 帧的 requestAnimationFrame 间隔，分别取 P95，再取三轮中位数。列车每个渲染帧额外推进最多 20 个 50 毫秒模拟步，适用于同脚本对照。未测正常时长乘车的帧率和完整演出尾段。

从仓库根目录运行 pnpm build，再运行 node scripts/park/check-v2-baseline.mjs 与 node scripts/park/check-v2-performance.mjs。默认输出到 v2/latest，避免覆盖本轮记录。
