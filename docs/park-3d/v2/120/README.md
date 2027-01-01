# V2-120 起 · 极地站前雪线

[迭代计划](../../V2-PLAN.md) · [原稿第六节](../10/brief.md) · [雪山融水](../57/README.md) · [海湾冰淇淋和灯塔](../108/README.md)

在全景中找到极地世界，向北看圆顶馆和车站之间的步道。也可乘小火车至极地世界站。

|原景|调整后|
|---|---|
|![原有草地](before/high-map.jpg)|![站前雪线](123/high-map.jpg)|
|![初版雪地](survey/high-track.jpg)|![林带](123/high-track.jpg)|

## 分轮记录

- **120** 地形着色器根据世界坐标和高度计算不规则雪线。保留原有四季颜色，冬季沿用全园积雪。未移动车站、漂流轨道或场馆。[三档定点](120/checks.json) · [站前初版](survey/high-station.jpg)。
- **121** 减弱底纹噪声，利用已有地形采样和边界植被批次，在馆与站之间补 11 棵针叶树。[定点记录](121/checks.json) · [树冠初版](121/high-track.jpg)。
- **122** 雪层按枝条分布。每层高清、中档各六簇，流畅四簇。每档九个机位及环境组合，流畅启用减少动态效果。[三档记录](122/checks.json) · [春](122/high-spring.jpg) · [夏](122/high-track.jpg) · [秋](122/high-autumn.jpg) · [冬](122/high-winter.jpg)。
- **123** 错开与原树靠近的一棵松树。[逐树记录](123/checks.json)用地形射线复查根部高差，均小于 1 厘米。按树高的 23.5% 预留水平半径，再量到原步道路径采样点和轨道 3,201 个采样点，最小余量分别为 6.91、12.38 米。另用网格检测复核[排队通道及铁路八站](123/rail.log)。[流畅漂流](123/raft.log)完成一圈，路径一致，检查[提升带](123/raft/raft-lift.png)及[水池](123/raft/raft-pool.png)。日志保留 Vite 静态资源路径提示。[类型检查和构建](123/build.log)通过，主包 529.69 kB 和 Three.js 646.08 kB 仍有体积提示。
- **124** [生产包性能](124/snowline-performance.json)从站侧看雪松，黄昏、夜间和雨天各预热 20 帧后采样 90 帧。桌面 Chrome 159，1440×900 高清的 P95 帧间隔分别为 16.7、16.8、16.7 毫秒，390×844 流畅均为 16.8 毫秒。另从设施选择进入详情，模拟触控入馆、等待渲染、退出，确认场馆画布已移除。[六馆结果](124/venues/visits.json)未出现页面异常或 HTTP 错误。[极地世界](124/venues/polar_world.jpg) · [列车到站](123/rail/polar_world.jpg)。未逐项完成馆内任务，未测移动真机和长时间发热。

## 复测

固定镜头为桌面 Chrome 960×600。复测结果写入 retest。

```sh
out=docs/park-3d/v2/120/retest
mkdir -p "$out/rail" "$out/raft"
pnpm build
node scripts/park/check-snowline.mjs
node scripts/park/check-rail.mjs v2/120/retest/rail --queues
RAFT_SHOTS="$out/raft" node scripts/park/check-rafting.mjs
node scripts/park/profile-lagoon.mjs --snowline
PARK_STAGE=120/retest/venues node scripts/park/check-marine-venues.mjs
```
