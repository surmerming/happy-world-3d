# V2-108 起 · 海湾冰淇淋

[迭代计划](../../V2-PLAN.md) · [原稿第五、第六及第八节](../10/brief.md) · [前一段滨海栈道](../97/README.md)

从「漫步」选择「海湾冰淇淋」，在柜台前选草莓、芒果或薄荷。再点一次取消。沿蓝色菱形标记穿过露台，右转即可走到鲸鲨馆步道。走远时口味栏自动收起，手里的甜筒会保留到换起点或退出漫步。体验不扣金币，不影响主街经营计数。露台桌椅供观景，未新增坐下动作。

## 店面和休息区

- **108** 先取样 [鲸鲨馆步道与 357 个网格点](before/checks.json)，复用原来位于 (−139, −15) 的红顶小亭。不占用西岸窄沙滩，也无需跨越铁路。保留原遮棚、窗台和屋顶，增加甜筒招牌、冰柜和海洋色墙面。[初版侧面](108/high-shop.jpg)的救生圈方向错误，修正为[竖挂](108-finish/high-lane.jpg)。[三档验收](108-finish/checks.json)。
- **109** 木平台和两米宽的木栈道连接鲸鲨馆步道。追加第九个漫步起点，使用海洋区的环境声。原有八个起点和旅客自动路线保留。[俯视](109/high-site.jpg) · [三档行走坐标](109/checks.json)。
- **110** 平台左侧长椅、右侧遮阳伞和双人桌，中央留出转身和通行空间。流畅档省略桌上的甜点。[三档行走](110/checks.json) · [排队步道和列车八站](110/rail.log)。
- **111** 在柜台附近增加三种可切换口味。[三档检查](111/checks.json)覆盖连续选取、重复取消、带走及退出清理。
- **112** 把手持甜筒接在角色手臂上，固定握持角度。[检查](112/checks.json)比较握点和手掌中心，并用英文模拟触控。发现[横屏遮挡](112/low-landscape.jpg)。

|原有亭子|改造后|
|---|---|
|![原售卖窗](before/high-shop.jpg)|![海湾小店](110/high-shop.jpg)|
|![草地](before/high-site.jpg)|![休息平台](110/high-site.jpg)|

## 漫步和转身

- **113** 在窄屏正对柜台时拉远，短横屏将口味选择移到右边，保留方向键。[390×844](113/low-taste.jpg) · [844×390](113/low-landscape.jpg) · [控件边界](113/checks.json)。
- **114** 加入檐下灯串、五盏栈道灯和柜台灯带。沿用场景光照模式，黄昏和夜间点亮，无闪烁动画。初测发现手动渲染漏调 sky.update，补齐后重测。[黄昏](114/high-sunset.jpg) · [夜景](114/high-night.jpg) · [三档记录](114/checks.json)。
- **115** 漫步起点、柜台、转角和临水小径各转一周，横竖屏各测 72 个方向。向角色头部发射线，检查原售卖亭、店铺新增网格和岩石。[初测](115-before/views.json)每个视口有 53 个方向遮挡。[第一次调整](115/views.json)仍有遮棚遮挡。将停步线后移并调整相机避让范围，[最终 576 个方向](115b/views.json)在这三类网格上均无命中，头部中心在屏内。该检查未覆盖所有行走点或实例化树木。
- **116** [最终步行和选味](116/views/checks.json)在三档画质各从新增起点前进至柜台，退回、转向、经转角回到鲸鲨馆步道。桌面中文，流畅档英文模拟触控及减少动态效果。主街 [12 家商店和集章](116/avenue.log)通过。交通脚本[初测](116/crossing.log)把 Estuary gulls 计为河道，已改为核对编号和完整名称。[复测](116/crossing/crossing.json)保留原八处漫步起点、37 处服务点、三段河道和主街经营计数。

## 交通和生产包

V2-116 [铁路八站和排队步道](116/rail.log)检测无命中，[减少动态效果飞椅](116/ride.log)横竖屏通过。日志中的 Vite 静态资源路径提示仍存在。

V2-117 用 [生产包](117/build.log)从第九个漫步起点选芒果，再经「探秘」进出并返回原起点，重新选草莓后退出。两种视口均在店前取景，对黄昏、夜间、雨天各预热 20 帧，采样 90 帧。[Chrome 159 数据](117/gelato-performance.json)如下。移动端为桌面模拟触控，未测真机和长时发热。

|视口|黄昏 P95|夜间 P95|雨天 P95|
|---|---|---|---|
|[1440×900 高清](117/high-rain.jpg)|16.8 ms|16.7 ms|16.8 ms|
|[390×844 流畅，减少动态效果](117/low-rain.jpg)|16.7 ms|16.8 ms|16.8 ms|

## 灯塔扫光

V2-118 沿实际轨道以每秒 8 米模拟列车经过灯塔，比较每秒 30 次和 60 次更新。旧版从扫海转向列车时，[峰值角速度](118-before/beacon.json)为 15.07 和 15.82 弧度每秒，单帧透明度变化 0.189。将速度上限设为每秒 2.4 弧度，亮度复用灯塔原有列车接近系数。[复测](118/beacon.json)峰值为 2.4，单帧变化分别约 0.014、0.007。保留日间和夜间亮度差别。

V2-119 [定步长检查](119/beacon.json)三档各测两种更新频率。列车最近点的朝向误差小于 0.087 弧度，离开后八秒旋转一周。减少动态效果时连续 60 次更新光束方向和亮度保持不变。[夜间](119/high-night.jpg) · [常规飞椅](119/ride.log) · [减少动态效果飞椅](119/reduce.log) · [构建](119/build.log)。主包 527.88 kB、Three.js 646.08 kB 仍超过 500 kB 提示线。

## 复测

在仓库根目录执行。固定镜头为桌面 Chrome 960×600，操作视口另见分轮记录。历史截图保留，复测写入 retest。

```sh
out=docs/park-3d/v2/108/retest
mkdir -p "$out/rail" "$out/ride" "$out/reduce" "$out/crossing"
pnpm build
node scripts/park/check-gelato.mjs retest/views
node scripts/park/check-gelato-view.mjs retest
node scripts/park/check-avenue.mjs
PARK_STAGE=108/retest/crossing node scripts/park/check-crossing.mjs
node scripts/park/check-rail.mjs v2/108/retest/rail --queues
node scripts/park/check-beacon.mjs retest
BAY_SHOTS="$out/ride" node scripts/park/check-lighthouse.mjs
BAY_SHOTS="$out/reduce" node scripts/park/check-lighthouse.mjs --reduce
node scripts/park/profile-lagoon.mjs --gelato
```
