# 欢乐天地 V2-28 至 V2-35 · 天鹅船和十二个月的故事

[设计建议](../10/brief.md) · [第四阶段计划](../../V2-PLAN.md) · [15 个机位对照](../compare.html) · [上一阶段](../20/README.md)

## 从哪里开始

- 首页点「探索乐园 → 天鹅船」。默认从花湾出发，按 A、D 或两侧箭头调整横向位置。点「停船」可暂停，再点「继续」。点「溪流」或「花湾」会立即换线并重新出发。两条支流都通向外湾，靠岸前自动回中。切成细雨后，水流和航速会逐渐增加。
- 选「自由漫步」后用 W、S 前后移动，用 A、D 或拖动转向。顶部菜单可换到八区起点。在草地上试试「探秘」，点「下一站」穿过灯环，点「退出」回到原地，再退出回全景。
- 打开大门详情，进入中心大街，靠近店面进店领取纪念品。店章、节庆和寻宝护照分别在本机浏览器保存。清除网站数据会清除记录。
- 在「全年节庆」选月份，再进入「节庆故事」。根据提示找齐三个目标，点「下个月」切换。八月完成后可看天空鲸鱼。关闭故事会恢复打开前的节庆设置。

![花湾出航](boat.jpg)

## 逐项验收

|轮次|实现和验证|
|---|---|
|V2-28 水路|两条支流从鸟舍南侧汇合，经步道和铁路下方到达[外湾](bay.jpg)。共用中心线、水面标高与流量。晴天模拟 30 秒、雨天 120 秒，出口流量从约 4.00 增到 6.80，累计收支误差小于 10⁻⁹。[水量及停靠记录](trails.json)|
|V2-29 漫步|首次进入时从场景三角面建立地面高度和障碍网格。用移动输入走到道路外，记录落脚坐标，验证湖心和边界外不可落脚。[八区起点](crossing.json)|
|V2-30 秘境|地下五站按访问顺序创建，同一次旅行内复用，结束后释放。检查各站互动、[隧道](tunnel.jpg)转场和返回时人物坐标。减少动态效果时跳过隧道。|
|V2-31 商街|两侧各六家，增加企鹅邮局、柠檬咖啡馆等。逐家检查滑门、出入、橱窗阻挡和 12 枚店章。两家书店使用同类陈列。|
|V2-32 动物|[牧场小猪](view-pig.jpg)、[林缘小鹿和松鼠](view-deer.jpg)、[湖面鸭群](view-duck.jpg)有各自的活动路线、转向和步态或浮动。|
|V2-33 火山|沿过山车布置[龙口](view-109.jpg)、[水帘](view-187.jpg)、[石门](view-228.jpg)、[骨架](view-353.jpg)，低位掠水触发水花。对 600 个轨道位置检查车体和车头镜头与所选场景批次的距离。[结果](realms.json)|
|V2-34 节庆|[手机尺寸故事](story.jpg)逐月点击错误目标及三个正确目标，核对 12 个月去重存档。英文触屏模拟另测一月、刷新恢复和[天鹅船操作](boat-en.jpg)。|
|V2-35 回归|生产构建、[中英导航及搜索](navigation.json)、[八站上下车](stations.json)、[夜游三档画质](night.json)、电影档阴影、30 星护照、横屏触控和[旧版入口与画面对照](release.json)。|

## 测试范围

- Chrome 生产包测试覆盖[桌面中文](full/1440-zh.json)、[桌面英文](full/1440-en.json)、[手机中文](full/390-zh.json)、[手机英文](full/390-en.json)。每组 37 个点位各进出两次，共 296 次。随后拓宽栈桥泊位并调整自动回中，重新构建并单独复测水路。
- [天鹅船净空](clearance.json)按每步 0.05 秒推进，两条航线分别保持左舵、直行、右舵。每步检查一个镜头球和五个船体球，合计 9,180 个采样，未命中所测可见非实例网格。铁路另测 3,200 个断面。采样无法穷举所有动态障碍与角度。
- 水量采用三个蓄水区的简化模型，流量控制水纹和航速，水位固定。船只沿指定水道运行。路外地面使用约一米网格，细小障碍和移动游客可能穿过角色。秘境由按钮切站。十二个月共享找物玩法，各有文案、场景和目标。动物按预设路线活动。
- 构建通过，Vite 提示 Three.js 分块压缩前超过 500 kB。手机测试均使用桌面 Chrome 模拟视口或触控，真机温升、显存和长时间运行仍待验证。

## 生产包性能

[原始采样](performance.json)使用无头 Chrome、流畅画质，每个视口各新开三次浏览器上下文，取中位数。列车每帧加速推进一秒模拟时间。P95 为帧间隔的第 95 百分位，单位均为毫秒。

|视口|就绪|全景 P95|列车 P95|喷泉 P95|
|---|---:|---:|---:|---:|
|1440 × 900|1374|16.8|16.7|16.7|
|390 × 844|1391|16.8|16.8|16.7|

## 在仓库根目录复测

按顺序执行，避免共用端口或影响性能采样。对照页直接打开仓库中的 HTML，生产静态站无需部署验收目录。

```sh
pnpm build
mkdir -p docs/park-3d/v2/28/{rail,touch}
node scripts/park/probe-river.mjs
node scripts/park/check-trails.mjs
PARK_STAGE=28 node scripts/park/check-realms.mjs
PARK_STAGE=28 node scripts/park/check-crossing.mjs
node scripts/park/check-rail.mjs v2/28/rail
node scripts/park/check-avenue.mjs
node scripts/park/check-touch.mjs v2/28/touch
node scripts/park/check-language.mjs
node scripts/park/check-v2-baseline.mjs 28/full --production
node scripts/park/check-v2-night.mjs 28
node scripts/park/check-v2-stations.mjs 28
node scripts/park/check-v2-navigation.mjs 28
node scripts/park/check-v2-views.mjs 28/views
node scripts/park/check-v2-release.mjs 28
node scripts/park/check-v2-performance.mjs 28
```
