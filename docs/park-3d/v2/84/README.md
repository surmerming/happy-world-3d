# V2-84 起 · 蔚蓝海洋世界

[迭代计划](../../V2-PLAN.md) · [设计原稿第五、六节](../10/brief.md) · [樱花湖畔](../76/README.md)

选「鲸歌灯塔」看脚下的潮池，乘「海湾飞椅」到最高点后切换到全景，拖动画面绕塔看西岸。选海洋馆可搭乘海底列车。沙滩位于步道外侧，仅作景观。

|原景|调整后|
|---|---|
|![灯塔](before/bay.jpg)|![海湾](88/bay.jpg)|
|![潮池](before/high-pool.jpg)|![焦散与岸浪](87/high-pool.jpg)|

## 从岛缘到外湾

- **84** 从园区地形的西侧顶点推算岸线，水色从浅青过渡到深蓝。模型背景上逐渐淡出，沉浸模式接入远海。初测发现 [投影平面截断渐变](depth-test/high-sea.jpg)，调整深度写入后看 [同机位](84/high-sea.jpg)。[三档 21 组](84/checks.json)
- **85** 沿岸铺设白沙、湿沙、礁石和碎浪。[沙滩近景](85/high-beach.jpg) · [24 组](85/checks.json)
- **86** 错开石块，出海口两侧留出船道。在落水段和海面分别混合白浪，局部淡出底纸投影。[第一版直边](impact-test/high-mouth.jpg) · [投影穿过河面](shadow-test/high-mouth.jpg) · [修正后](86/high-mouth.jpg) · [24 组](86/checks.json)
- **87** 潮池保留列车经过时溅水的反馈，取消三层颗粒浪圈。高清、中档、流畅分别绘制 48、24、12 个水滴。流畅档省去焦散，外湾纵向采样从每米一次改为两米一次。[流畅潮池](87/low-pool.jpg) · [24 组](87/checks.json)
- **88** 系统减少动态效果下固定外湾、潮池、河口波纹、海底鱼群和灯塔闲置动画，隐藏喷溅。保留水位模拟及主动乘坐。[横竖屏实时检查](88/ride.log)比较约 900 毫秒内的世界时间、座位、鱼群、三处水面时钟和喷溅可见性，再登舱、暂停、恢复、切视角并退出。[手机全景](88/out-mobile.jpg) · [构建](88/build.log)

固定镜头使用 Chrome 960×600，隐藏控件并停止世界时钟，常规取第 8 秒，减少动态效果取第 8、16 秒。每档第二次静态取样只记数据。第 86 轮调整了河口取景范围。截图供目视检查，脚本检查运行错误和场景数据。

## V2-89 至 V2-92 · 交通、沙滩与生产包

V2-89 从鲸鲨馆登上海底列车，切换八处步行起点，检查节庆切换、客流及经营计数。[记录](89/crossing/crossing.json) · [车窗](89/crossing/reef.jpg) · [铁路八站](89/rail.log) · [常规飞椅](89/ride.log) · [首轮性能](89/bay-performance.json)

|V2-90 彩伞与躺椅|V2-91 整平座椅下的干沙|
|---|---|
|![遮阳伞](90/high-sand.jpg)|![座椅](91/high-sand.jpg)|

六组条纹伞和十二把躺椅与礁石合并绘制。[90 定点检查](90/checks.json) · [91 定点检查](91/checks.json) · [流畅档](91/low-sea.jpg)。三档分别从 24 个椅脚中心向下取样，均落在高度 −6.82 米的沙面，误差小于 1 毫米。[数据](91/views.log) · [排队步道和铁路复测](91/rail.log)。净空命中为空，日志另有 Vite 静态资源路径提示。

V2-91 [类型检查与构建](91/build.log)通过。主包 515.26 kB、Three.js 646.08 kB，均超出 500 kB 提示线。V2-92 复核 [24 个场馆资源](92/interiors.log)及[加帆船前的生产包性能](92/bay-performance.json)。从海侧看灯塔，日落、夜间、雨天分别预热 20 帧、采样 90 帧。1440×900 高清和 390×844 流畅两组的 P95 均依次为 16.8、16.7、16.7 毫秒。测试环境为桌面 Chrome 159，未测移动真机及长时发热。

## V2-93 · 海洋场馆入口

在生产包流畅档 390×844 下，通过设施选择接口打开详情，模拟触控点击入馆，等待控制器与首帧，再点击退出。覆盖 [鲸鲨馆](93/aquarium.jpg)、[海洋奇遇之旅](93/ocean_wonder.jpg)、[白鲸馆](93/beluga_theater.jpg)、[海豚剧场](93/dolphin_theater.jpg)、[海狮剧场](93/sea_lion_theater.jpg)和[极地世界](93/polar_world.jpg)。[六次结果](93/visits.json)无页面异常或 HTTP 错误。未逐项完成馆内任务。

初测用启动时的画布总数作为退出基线，误计了打开详情时生成的实时预览。改为跟踪每次入馆的渲染画布，退出后均已从文档移除。[画布记录](93/visits.log)中保留的是园区 gl 和详情 livePreview。此检查不测显存回收。

## V2-94 至 V2-96 · 外湾帆船

复用海盗湾双桅帆船的建模函数，按原尺寸的 74% 锚泊在灯塔南侧外海。外湾船只仅作景观，原有水炮仍在航程第四站。减少动态效果时固定船姿。船底用椭圆近似投影和水线。

|外湾初版|船影与水线|航程第四站|
|---|---|---|
|![帆船](94/high-ship.jpg)|![水线](95/high-ship.jpg)|![水炮](95/realms/stop-3.jpg)|

[94 三档](94/checks.json) · [95 三档](95/checks.json) · [间距](95/views.log)。第 8 秒，世界坐标包围盒沿分离轴与礁石、沙滩、河口和码头分别相距约 6.51、6.56、46.37、49.52 米。此为固定时刻检查。原航程五站依次触发互动，复测 [30 枚印章、列车五视角及四个园区事件](95/realms/realms.json)。[构建](95/build.log)通过，主包 515.95 kB、Three.js 646.08 kB 仍有体积提示。

V2-96 [三档 30 组](96/checks.json)核对外湾顶点数 955、955、480，减少动态效果下两次帆船变换矩阵一致。[支撑点和航道复测](96/views.log)通过。[最新生产包](96/bay-performance.json)按 V2-92 同一方法采样。日落、夜间、雨天 P95 在高清横屏均为 16.7 毫秒，流畅竖屏依次为 16.8、16.8、16.7 毫秒。[高清海湾](96/high-coast.jpg) · [流畅帆船](96/low-ship.jpg)

## 复测

在仓库根目录逐条执行。历史截图记录当轮效果，复测结果写到 retest。

```sh
out=docs/park-3d/v2/84/retest
mkdir -p "$out/realms" "$out/rail" "$out/ride" "$out/reduce" "$out/crossing"
pnpm build
node scripts/park/check-interiors.mjs
node scripts/park/check-bay.mjs
BAY_SHOTS="$out/ride" node scripts/park/check-lighthouse.mjs
BAY_SHOTS="$out/reduce" node scripts/park/check-lighthouse.mjs --reduce
PARK_STAGE=84/retest/crossing node scripts/park/check-crossing.mjs
node scripts/park/check-rail.mjs v2/84/retest/rail --queues
PARK_STAGE=84/retest/realms node scripts/park/check-realms.mjs
node scripts/park/check-marine-venues.mjs
node scripts/park/profile-lagoon.mjs --bay
```
