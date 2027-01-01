# 欢乐天地 V2-36 至 V2-45 · 从入口走到心仪的景点

[设计原稿](../10/brief.md) · [第五阶段计划](../../V2-PLAN.md) · [15 个机位对照](../compare.html) · [上轮验收](../28/README.md)

## 推荐试玩

1. 搜索「猫咪梦乡」，打开[详情卡](preview.jpg)，点「步行导航」。跟随小人[从主街出发](route.jpg)，途中可暂停或直接前往。[抵达后](arrived.jpg)镜头拉远，点「查看项目」再摸摸橘猫。
2. 点「探索乐园」，把天气切到细雨，试试「天鹅船」。沿岸花瓣、尾迹、水色和浮码头都可近看。退出后选「夜游」，在[火山](volcano.jpg)附近观察过车追光。
3. 点「摄影」，打开九宫格，切换到黄昏，跟拍[天空鲸鱼](stardust.jpg)。隐藏工具后轻点画面可恢复，保存的 PNG 只含园区画面。
4. 在「全年节庆」选月份，进入「节庆故事」。一、五、九月[找物](story.jpg)，二、六、十月[按序点亮](story-1.jpg)，三、七、十一月[配对](story-2.jpg)，四、八、十二月[记位置](story-3.jpg)。记忆关点「记好了」再翻牌。重玩会重新洗牌，已完成月份保留。

![飞过园区的鲸鱼及星尘](stardust.jpg)

## 对照原稿的实现及边界

|轮次|制作和验收|
|---|---|
|V2-36 步行导航|将道路、主街和湖畔广场栅格化，从主街起点搜索连通步道，避开主街摊位。37 个目的地共推进 17,490 个 0.05 秒步长，逐步检查连续性。终点到设施锚点的水平距离为 6–40 米。山顶、湖心和建筑内部仍由原有体验入口进入。[逐站记录](horizons.json)|
|V2-37 详情与摄影|详情每秒最多采样五次当前园区视图，沿用同一渲染器。摄影增加时段、九宫格和跟拍组合。[手机详情](card-en.jpg) · [暂停与跳转](directions-en.jpg) · [英文摄影](camera-en.jpg)|
|V2-38 水路|蓄水量控制三段河面、船和浮码头，最高上升 0.24 米，跟随相机高度受桥底限制。新增岸边泡沫、分区水色和[航行尾迹](boat.jpg)。晴雨各两支流、每条左中右三组操舵，共 16,362 个船体和镜头采样，未命中所测障碍。[净空](clearance.json) · [水量收支](trails.json)|
|V2-39 林地与牧场|小鹿、小猪、松鼠在行走、奔跑、觅食、休息和迎客间切换。靠近可改变朝向和活动目标。合并三处花丛，花茎随风摆动，九只蜜蜂采用实例化绘制。[林缘花丛](meadow.jpg)|
|V2-40 火山|车体位置驱动轨道灯色和亮点大小，熔岩随高度流动，火山口出现火星。减少动态效果时停止追光和火星。原过山车 600 个位置的车体与镜头检查未命中指定批次。[结果](realms.json)|
|V2-41 天空与中央湖|鲸鱼身后星尘沿历史航迹散去，夜空有流星。中央湖喷泉交替出现旋转水型和波浪，潮汐演出时着色。非演出时每 38 秒安排一段静水，供[海豚跃水](dolphin.jpg)。|
|V2-42 等候队伍|37 个点位各展示最多四名排队游客，随模拟人数、雨天和夜间切换人物、雨伞和手灯。满员测试同时打开 148 把伞，修正交叉路口伞沿和蜜蜂位置后复测通过。[雨天铁路](rain/) · [人数与服务](crossing.json)|
|V2-43 节庆|逐月测试误选和完成，核对 12 个月存档及重玩。沿用 park.festival.v1。另用英文模拟触屏测试[八月记忆](memory-en.jpg)、[二月横屏](order-wide.jpg)、一月完成及刷新恢复。|
|V2-44 自适应画质|自动档在启动三秒后按两秒窗口统计帧率，持续低帧降低像素比，连续三个健康窗口才回升。模拟慢帧和恢复时，桌面和触控策略均从像素比 2 降至 1.2 后恢复到 2。四档手动设置固定。|
|V2-45 回归|生产构建、[导航避让和搜索](navigation.json)、[八站上下车](stations.json)、[夜游](night.json)、12 店盖章、五站秘境、30 星护照和[四个页面入口及八组对照](release.json)通过。|

### 覆盖范围

- 原稿第 1–2、6–10、14–15 节沿用既有六层地形、八区地标、商街、区域铺装、两种背景和铁路。此次重点补齐步行、花境和乘客活动。未重新迁移全园建筑，也未逐件制作建议中的每一种建筑、植物或动物。
- 第 3–5、11–13、18 节沿用潮汐巡游、主湖、四时段和各区灯光。水路为三段简化蓄水模型，未对整座岛模拟流体。动物在预设范围内响应游客，排队人物为抽样展示。光效采用材质、粒子和着色器，未引入全屏体积光或真实水幕投影。
- 第 16–17、19–20 节新增导航、实时预览、摄影、节庆和自动分辨率。导航从主街固定起点出发，按平面连通关系选路，不保证所有动态游客及树冠都能避开。资产沿用现有管线，未批量转换 KTX2 或 Meshopt。
- [桌面中文](full/1440-zh.json)、[桌面英文](full/1440-en.json)、[手机中文](full/390-zh.json)、[手机英文](full/390-en.json)各执行 37 个点位两次进出，共 296 次。随后调整节庆提示和队伍位置，另做专项复测、构建和入口检查。Vite 提示 Three.js 分块压缩前超过 500 kB。

### 性能

[独立采样](performance.json)使用无头 Chrome 及流畅画质，每个视口各开三个新浏览器上下文，表中为三次中位数，单位毫秒。P95 为帧间隔的第 95 百分位，列车每帧推进一秒模拟时间。手机尺寸采用桌面模拟，真机温升、显存和持续帧率仍待实测。

|视口|首次就绪|全景 P95|列车 P95|喷泉 P95|
|---|---:|---:|---:|---:|
|1440 × 900|1386|16.7|16.8|16.8|
|390 × 844|1385|16.8|16.8|16.7|

## 复测命令

在仓库根目录依次运行。验收材料保存在本目录，历史截图另行保留。

```sh
pnpm build
mkdir -p docs/park-3d/v2/36/{rail,rain,touch}
node scripts/park/check-horizons.mjs
node scripts/park/check-pocket.mjs
node scripts/park/probe-river.mjs
node scripts/park/check-trails.mjs
PARK_STAGE=36 node scripts/park/check-realms.mjs
PARK_STAGE=36 node scripts/park/check-crossing.mjs
node scripts/park/check-rail.mjs v2/36/rail
node scripts/park/check-rail.mjs v2/36/rain --queues
node scripts/park/check-avenue.mjs
node scripts/park/check-touch.mjs v2/36/touch
node scripts/park/check-language.mjs
node scripts/park/check-v2-baseline.mjs 36/full --production
node scripts/park/check-v2-navigation.mjs 36
node scripts/park/check-v2-night.mjs 36
node scripts/park/check-v2-stations.mjs 36
node scripts/park/check-v2-views.mjs 36/views
node scripts/park/check-v2-release.mjs 36
node scripts/park/check-v2-performance.mjs 36
```
