# V2-135 起 · 极地小镇、熔岩巨龙与精灵树屋

[迭代计划](../../V2-PLAN.md) · [原稿第六节](../10/brief.md) · [站前雪线](../120/README.md) · [漂流与融水](../125/README.md)

从极地世界站沿蓝色菱形铺砖往山脚入口走。左手边三座木屋之间各有一家企鹅。这里是户外布景，原有场馆仍从山脚的蓝色门廊进入。

|原景|小镇|
|---|---|
|![步道](before/high-walk.jpg)|![山脚木屋](146/high-walk.jpg)|
|![夜间](before/high-night.jpg)|![夜景](146/high-night.jpg)|
|![站侧](before/high-track.jpg)|![站侧视线](146/high-track.jpg)|

## 逐轮验收

- **135**　[俯视选址](before/high-plot.jpg)。使用现有地形采样确定三个基座高度，屋身与暖窗各合并成一个网格。将[初版侧墙](survey/high-walk.jpg)重叠的饰板收窄为四角立柱。[修正后](135/high-walk.jpg) · [三档记录](135/checks.json)。
- **136**　[六只企鹅](136/high-front.jpg)合并成一个网格，调整雪檐出挑。三档均为静态造型，窗户不增加实时光源。高清和中档小镇共 5,556 个三角形，流畅 2,748 个。[高清近景](136/high-family.jpg) · [流畅及减少动态效果](136/low-family.jpg)。[三档记录](136/checks.json)测量各网格顶点到步道和铁路中心线采样点的最小水平距离，分别为 3.14 和 15.16 米。这些距离包含路面半宽。
- **137**　[铁路和排队检查](137/rail.log)未命中，八站顺序、切换视角与下车通过。[极地站](137/rail/polar_world.jpg) · [三档雪线](137/snowline/checks.json)复查 11 棵松树和四季地表。
- **138**　[冰洞三档](138/glacier/checks.json)各 1,296 个路径点，最小间距 3.64 米。[漂流整圈及提升带](138/raft.log)路径长 323.92 米，未遇阻挡。[融水 30 组](138/water/checks.json)包含双桥、雨夜和尾迹。
- **139**　[类型检查及构建](139/build.log)通过，主包 538.30 kB 与 Three.js 646.08 kB 有体积提示。[六馆触控](139/venues/visits.json)均能进入、渲染、退出并移除画布。[极地世界馆内](139/venues/polar_world.jpg)。
- **140**　[生产包穿洞](140/ride.json)横竖屏各记录 97 帧洞内画面，视线零命中，四视角和退出正常。
- **141**　[生产包性能](141/village-performance.json)在站侧朝小镇取景，黄昏、夜间、雨天各预热 20 帧再测 90 帧。桌面 Chrome 159 的 1440×900 高清和 390×844 流畅两种视口 P95 帧间隔均依次为 16.7、16.7、16.8 毫秒。竖屏启用减少动态效果。
- **142**　沿用原有列车，在蓝色开放车厢两侧加入冰峰图案，车顶加雪花，保留徽章、座位及车窗。[原车](train-before/high-train.jpg) · [站台近景](142/high-train.jpg) · [三档](142/checks.json)检查车饰局部包围盒，不改变车宽、车高和编组。
- **143**　北端的[雪人](143/high-snowman.jpg)和南端的[冰滑梯](143/high-slide.jpg)共用木屋网格。滑梯为静态模型，不提供乘坐操作。[三档记录](143/checks.json)最小步道、铁路采样距离为 3.04、13.27 米。
- **144**　[站前小雪](144/high-night.jpg)复用天气时钟，高清、中档、流畅分别为 216、144、72 片。雨、雪、雾及冬季使用园区原天气系统。[两时刻采样](144/checks.json)检查夜间极光和首片雪花的高度变化，流畅档模拟减少动态效果，二者均静止。
- **145**　[重新构建](145/build.log)主包 540.37 kB，Three.js 646.08 kB，仍有体积提示。[八站与排队步道](145/rail.log)和[生产包六馆](145/venues/visits.json)通过。开发服务器日志含 Vite 静态资源路径提示。
- **146**　首个仰视机位受漂流设施遮挡。上移后从山脊外侧拍摄[极光与索桥](146/high-aurora.jpg)，复查[三档定点](146/checks.json)、[流畅夜景](146/low-night.jpg)和[俯视布局](146/high-plot.jpg)。
- **147**　[加入飘雪后的生产包](147/village-performance.json)沿用第 141 轮机位和顺序。高清 P95 为 16.7、16.8、16.8 毫秒，流畅为 16.7、16.7、16.8 毫秒。
- **148**　[再次穿洞](148/ride.json)两种视口各有 96 帧洞内样本，视线零命中，四视角和退出均通过。

## 丛林飞龙过山车

- **149**　接续[第 33 轮](../28/README.md)和[第 40 轮](../36/README.md)。[实测](149/canyon.json)原喷火起点离龙口轨道中心 28.83 米，触发位置和龙口模型分别使用两套坐标。
- **150**　[喷火位置](150/jaw.jpg)改用龙口截面，起点距截面中心 5.59 米，朝轨道外上方喷出。车头接近时触发，减少动态效果时清除残留火焰。首轮记录的 nearest 只统计到进入一米范围前，下一轮修正采样顺序。
- **151**　[高清](151/high/canyon.json) · [中档](151/medium/canyon.json) · [流畅](151/low/canyon.json)均在车头进入龙口一米内观察到火焰，切换减少动态效果后火焰与火星隐藏。沿 600 个轨道位置检查原六组网格和新增火焰包围盒。包围盒包括从零到最大伸长的范围，扣除车体 1.15 米和镜头 0.6 米检测半径后最小余量 1.136 米。[构建通过](151/build.log)。

使用桌面 Chrome 和触控模拟，未测移动真机、长时间发热或全部馆内任务。默认园区的过山车直接使用外景车头相机。

- **152**　[生产包乘坐](152/ride.json)从设施详情进入第一视角，在龙口中心 20 米内，横屏采到 110 帧、竖屏 106 帧。沿镜头中心前方 4 米检测峡谷、龙眼、熔岩和显示中的火焰，均未命中。横屏有 105 帧火焰处于显示状态，模拟减少动态效果的竖屏为零。[横屏](152/high.jpg) · [竖屏](152/low.jpg)。

- **153**　[连续两次穿越](153/ride.json)无视线命中，但横屏在车头距离龙口超过 40 米时仍有 8 帧残焰。
- **154**　以距龙口 4 至 18 米的平滑曲线控制喷火，不再按上一帧时间递减。缩小伸缩幅度和频率。[高清](154/high/canyon.json) · [中档](154/medium/canyon.json) · [流畅](154/low/canyon.json) · [构建](154/build.log)。
- **155**　[生产包连续三次过龙口](155/ride.json)，覆盖两整圈。横竖屏分别记录 1,805 和 1,801 帧，距龙口超过 20 米均无火焰。两档视线检查均未命中，竖屏减少动态效果全程没有喷火，正常退出。

## 精灵树屋

- **156**　从[园区](156/high-tree.jpg)和[吊桥](156/high-bridge.jpg)核对原有书屋、红顶星图馆、金顶花房、螺旋滑梯与树洞列车。
- **157**　在青叶吊桥外侧新增树枝、三条藤蔓与松鼠，保留林地原有动物。[吊桥视角](157/high-bridge.jpg) · [初版尾巴](157/high-bough.jpg)。
- **158**　将尾巴改为连续曲面，起跳和落地时身体前后倾斜。[近景](158/high-bough.jpg) · [三档采样](158/checks.json)。每八秒取 97 个时刻，活动跨度 3.7 米，起跳约 10.5 厘米。流畅档模拟减少动态效果，躯干与尾巴保持静止。

- **159**　[五节车穿树洞](159/train.log) · [双桥与滑梯](159/walk.log) · [构建](159/build.log)。
- **160**　[林间光束与花粉](160/high-bridge.jpg)晴天显示，流畅档 36 粒，其余两档 90 粒。[三档定点](160/checks.json)检查雨雪雾及夜间隐藏、晴天恢复，流畅档减少动态效果下花粉停止移动。[夜景](160/high-night.jpg)延续原有萤火虫。
- **161**　[构建](161/build.log)主包 543.03 kB 和 Three.js 646.08 kB 仍有体积提示。[中英文步行](161/walk.log)经过三间屋、两座桥和滑梯，检查返回与退出。[五节车和镜头](161/train.log)均穿过树洞到达牧场。[铁路八站和排队](161/rail.log)通过。

- **162**　[树屋生产包性能](162/canopy-performance.json)从吊桥外侧看树屋。高清横屏和流畅竖屏在黄昏、夜间、雨天的 P95 帧间隔均依次为 16.8、16.8、16.7 毫秒。竖屏模拟触控和减少动态效果。

## 复测当前工作区

从仓库根目录执行，输出写在 retest 下。原始分轮截图不随复测更新。

```sh
out=docs/park-3d/v2/135/retest
mkdir -p "$out/rail" "$out/raft"
pnpm build
node scripts/park/check-village.mjs
node scripts/park/check-canopy.mjs
mkdir -p "$out/train" "$out/walk"
TREE_SHOTS="$out/train" node scripts/park/check-treehouse.mjs
TREE_SHOTS="$out/walk" node scripts/park/check-tree-walk.mjs
node scripts/park/profile-lagoon.mjs --canopy
SNOWLINE_SHOTS="$out/snowline" node scripts/park/check-snowline.mjs
node scripts/park/check-rail.mjs v2/135/retest/rail --queues
node scripts/park/check-glacier.mjs ../135/retest/glacier
RAFT_SHOTS="$out/raft" node scripts/park/check-rafting.mjs
MELTWATER_SHOTS="$out/water" node scripts/park/check-meltwater.mjs
PARK_STAGE=135/retest/venues node scripts/park/check-marine-venues.mjs
node scripts/park/check-glacier-ride.mjs ../135/retest/ride
node scripts/park/check-canyon-ride.mjs
node scripts/park/profile-lagoon.mjs --village
for q in high medium low; do
  PARK_STAGE=135/retest/canyon/$q PARK_QUALITY=$q node scripts/park/check-realms.mjs --canyon
done
```
