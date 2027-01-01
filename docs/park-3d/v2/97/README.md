# V2-97 起 · 滨海木栈道与浮码头

[原规划](../../V2-PLAN.md) · [设计原稿第五、六节](../10/brief.md) · [灯塔和外湾](../84/README.md)

从「探索乐园 → 天鹅船」出发，花湾和溪流两条航线都会在两面粉旗之间靠泊。用全景看河口两岸，切换夜游看栈道灯。两端台阶接到自然岸坡。最近的园区步道隔着铁路，栈道作为景观保留，没有新增过轨步行线、下船入口或导航节点。

|改造前|改造后|
|---|---|
|![两座浮台](before/high-dock.jpg)|![接桥和浮筒](101/high-dock.jpg)|
|![铁路与河口](before/high-site.jpg)|![栈道两岸](101/high-site.jpg)|
|![天鹅船到站](before/high-arrival.jpg)|![海鸥滑翔](101/high-glide.jpg)|

## 分轮验收

- **97** [原场景地形与道路取样](before/terrain.log)。南北两座木栈道采用固定桩基，两座接桥共用几何。按实时高差更新倾角和长度，岸端固定在 −3.52 米，另一端对接浮台。三档各测 0、0.12、0.24 米水位，[18 组端点](97/checks.json)通过。台阶和岩石问题转入下一轮。
- **98** [初版俯视](97/high-site.jpg)发现北岸岩石悬空，[岸边近景](survey/high-bank.jpg)发现台阶被坡面吞没。将原岩石移回北岸，按实测坡度调整台阶。[三档地形射线](98/checks.json)测得两端中心与坡面高差约 18 厘米和 4 毫米。[北岸](98/high-bank.jpg) · [南岸](98/high-bank2.jpg) · [铁路八站和排队步道](98/rail.log) · [双水位行船](98/clearance.json)。
- **99** 补两只浮筒、八个护舷和随水纹变化的泡沫，复用河面着色器。[近景](99/high-dock.jpg) · [三档实船到站及退出](99/checks.json)。[流畅档碰撞复测](99/clearance.json)在两条路线各跑左、中、右三种输入。低水位 9,180 个、高水位 7,182 个采样球，静态可见网格中船身及镜头命中均为空。检测跳过实例网格、河面与漂花。
- **100** 十盏桩灯在黄昏和夜间亮起，三段河水随光照变暗，河口叠加暖色倒影。[黄昏](100/high-sunset.jpg) · [流畅夜景](100/low-night.jpg) · [日夜与减少动态效果](100/checks.json)。
- **101** 保留高空鸟群，在出海口下游加一组低飞海鸥。高清、中档各五只，流畅三只，合并绘制。检查 0、6 秒位姿变化，减少动态效果下 8、16 秒与起点一致。[三档记录](101/checks.json) · [船上视角](101/low-glide.jpg)。

## 复测方式

固定镜头使用桌面 Chrome 960×600，中文。定点水位通过切换湿地蓄水量模拟。连续降雨另用场景天气和逐秒更新，非实时等待。模拟视口不代表移动真机。复测在仓库根目录执行，结果另存 retest。

```sh
out=docs/park-3d/v2/97/retest
mkdir -p "$out/rail" "$out/ride" "$out/reduce"
pnpm build
node scripts/park/check-landing.mjs retest/views
node scripts/park/probe-river.mjs "$out/clearance.json"
node scripts/park/probe-river.mjs "$out/portrait.json" --portrait
PARK_STAGE=97/retest/bay node scripts/park/check-bay.mjs
BAY_SHOTS="$out/ride" node scripts/park/check-lighthouse.mjs
BAY_SHOTS="$out/reduce" node scripts/park/check-lighthouse.mjs --reduce
node scripts/park/check-rail.mjs v2/97/retest/rail --queues
node scripts/park/profile-lagoon.mjs --landing
```

## V2-102 至 V2-104 · 降雨、海面与岸坡

**102** [三档降雨](102/views/checks.json)逐秒推进至第 320 秒，每 30 秒记录水位、浮台基准和北接桥末端。第 150 秒水位已升至上限 0.24 米。流畅档减少动态效果下保留水位变化和天鹅船操作。另测 [海湾 30 组](102/bay/checks.json)、[常规飞椅](102/ride.log)、[减少动态效果飞椅](102/reduce.log)和[排队通道、铁路八站](102/rail.log)。日志中有 Vite 静态资源路径提示。加鲸鱼前的[生产包](102/build.log)和[两种视口性能](102/landing-performance.json)留作比较。

**103** 复用海洋区鲸鱼造型，在外湾水面加小鲸鱼、水线和八秒一次的喷水。使用同一组实例绘制水滴，按高清、中档、流畅最多分配 48、28、14 个。减少动态效果时固定鲸鱼姿态，关闭喷雾。[三档检查](103/checks.json)测水面标高、2.4 秒喷雾、6 秒间歇及静止姿态。

|近景|天鹅船视角|
|---|---|
|![喷水](103/high-calf.jpg)|![到站](103/high-spout.jpg)|

**104** 补岸脚石块、水生植物和台阶扶手连接。缩短北侧台阶水平进深，保持南侧不变。[复测](104/checks.json)两侧末级中心与地形高差分别约 11.5 和 3.7 毫米，均小于 2 厘米。该检查只覆盖台阶中心点。[北岸近景](104/high-bank.jpg) · [南岸近景](104/high-bank2.jpg) · [水位与船道复测](104/clearance.json) · [构建](104/build.log)。主包 521.14 kB 和 Three.js 646.08 kB 仍超出 Vite 500 kB 提示线。

## V2-105 至 V2-106 · 竖屏靠泊

**105** [生产包初测](105/landing-performance.json)使用桌面 Chrome 159，中文，1440×900 高清鼠标及 390×844 流畅模拟触控。在天鹅船中暂停、恢复、切换两条支流并加速推进至终点，确认退出后船体隐藏。窄屏开启减少动态效果。操作通过，但竖屏到站几乎看不到码头。

**106** 在最后 14 米根据宽高比逐渐拉远并抬高镜头，宽高比大于等于 1 的取景不变。两条支流都停在 x ≈ −199、z ≈ 44.92。[横屏](106/high-stream.jpg) · [竖屏双水位净空](106/portrait.json) · [构建](106/build.log)。主包 521.22 kB，Three.js 646.08 kB。

|105 竖屏|106 竖屏|
|---|---|
|![靠泊前版](105/low-stream.jpg)|![两侧浮台](106/low-stream.jpg)|

[生产包复测](106/landing-performance.json)在码头外侧每个环境预热 20 帧后采 90 帧。黄昏、夜间、雨天的 P95 帧间隔，高清依次为 16.7、16.7、16.8 毫秒，流畅依次为 16.7、16.8、16.7 毫秒。性能采样先于乘船操作。未测移动真机或持续发热。

## V2-107 · 进港视线

[横屏](107/landscape.json)与[竖屏](107/portrait.json)分别覆盖高低水位、溪流和花湾、左转、居中、右转。进入 x < −184 的河段后，每 0.05 秒从镜头向船尾、船心和天鹅头部各发一条射线。每种宽高比各 608 个船位，共 3,648 条射线，静态可见网格遮挡为零。实例网格、水面和漂花未纳入此项。两种比例的船体及相机碰撞检测也通过。
