# V2-163 起 · 动物牧场和糖果欢乐王国

[迭代计划](../../V2-PLAN.md) · [第六节第 8、9 项](../10/brief.md) · [V2-32](../28/README.md) · [V2-39](../36/README.md) · [树屋与铁路](../135/README.md)

## 动物牧场

从白色围栏之间的木道进场。左侧兔舍外有一白一棕两只兔子，花丛旁能找到小猪。右侧的南瓜田紧邻鸭池。越过矮脚马围栏可以看见筒仓旁的风车。点原有的进入按钮仍可进馆观察和喂食。

|原景|改造后|
|---|---|
|![南瓜横穿入口](before/high-plot.jpg)|![牧场布局](165-final/high-plot.jpg)|
|![羊圈里的小猪](before/high-pig.jpg)|![花丛旁的小猪](163/high-pig.jpg)|

- **163**　[三档行为](163/checks.json)。将小猪移出羊圈，活动半径限制为 1.25 米。修正休息和吃草时继续滑动的问题，低头动作增加过渡。检查行走、跑动、休息、吃草和迎客。外景牧场原有动物在减少动态效果下使用固定时间。
- **164**　[两兔追逐](164/high-pair.jpg)沿同一椭圆路线先后跳跃，落地后停下来觅食，游客靠近时转向并向游客移动。夜间无人时伏下。[三档记录](164/checks.json)。
- **165**　将双兔路线移向外侧草地。保留红谷仓、干草卷和原羊驼、矮脚马等动物，沿用林缘梅花鹿与鸭池。[初版南瓜田](165/high-beds.jpg)距木道中心线 2.20 米，缩小并向池边移动后为 2.72 米。[最终田垄](165-final/high-beds.jpg) · [风车](165-final/high-mill.jpg) · [夜窗](165-final/high-night.jpg) · [三档记录](165-final/checks.json)。扇叶在减少动态效果下停止。
- **166**　[构建](166/build.log)、[树屋双桥及滑梯](166/walk.log)、[列车穿树洞到牧场](166/train.log)、[八站和排队步道](166/rail.log)通过。[牧场到站视角](166/rail/petting-arrival.jpg)。
- **167**　[生产包触控](167/visits.json)从详情进入牧场和儿童馆。脚本打开兔子卡片后点击[投喂](167/feeding.jpg)，检查投喂计时和退出后画布移除。
- **168**　[生产包帧间隔](168/farm-performance.json)。桌面 Chrome 159，黄昏、夜间、雨天各预热 20 帧后采样 90 帧。1440×900 高清的 P95 均为 16.8 毫秒，390×844 流畅为 16.7、16.8、16.7 毫秒，竖屏模拟触控并减少动态效果。

净空记录单位为米。对南瓜田、风车塔身和扇叶定点顶点以及逐帧采样的猪、兔中心，测量到步道及铁路中心线采样点的水平距离。木道使用牧场局部坐标，兔舍使用围栏外接矩形。距离包含道路半宽，动物中心距离未扣除体宽。迎客通过移动园区的 Explorer 对象触发。

## 糖果欢乐王国

|原景|改造后|
|---|---|
|![入口灯柱](candy/before/high-entry.jpg)|![通道](candy/169/high-entry.jpg)|
|![原场地](candy/before/high-plot.jpg)|![积木和圆角软垫](candy/172/high-court.jpg)|

- **169**　取消彩虹门和甜甜圈拱门之间挡路的棒棒糖灯柱。[三档各 225 条射线](candy/169/checks.json)从 0.5 至 2.5 米高、3 米宽的通道射向主题装饰网格。
- **170**　鲸鱼喷泉旁增加[玩具机器人](candy/170-final/high-robot.jpg)，把整组循环的水泡改成独立上升的实例。初测发现气泡重生时仍可见，增设收缩后的空档，同时移开遮住机器人的路灯。[三档各 180 步](candy/170-final/checks.json)检查相邻两次半径都大于 1 厘米的泡泡，垂直位移最多 5.57 厘米。高清、中档、流畅分别为 32、22、12 个。[流畅夜景](candy/170-final/low-night.jpg)。
- **171**　外景预览采用[圆角软垫和连续底座](candy/171/high-court.jpg)。[三档](candy/171/checks.json)向下检测四色垫和中间过道，表面高度保持为 0.49 和 0.37 米。馆内仍使用原模型。
- **172**　粉色垫上增加[双塔积木城堡](candy/172/high-blocks.jpg)，与原有小积木相邻。[三档塔顶高度](candy/172/checks.json)为 4.75 米。积木和机器人为外景布景。
- **173**　[秋千第一视角](173/swing/eyes.jpg)、[竖屏](173/swing/phone.jpg)、[卡丁车](173/kart/kart.png)及碰撞、退出检查通过。[重新构建](173/build.log)后复测[两馆进入、投喂和退出](173/venues/visits.json)。主包 549.07 kB、Three.js 646.08 kB 仍有体积提示，开发服务器有静态资源路径提示。未测移动真机及长时间发热。

## 跨区复测

- **174**　[牧场三档](174/checks.json)和[反向设置](174-inverted/checks.json)交叉覆盖开启与关闭减少动态效果。三档都核对了六类原有动物节点，记录鸭子起止距离、猪和兔的位置、风车转角及夜窗状态。步道和铁路中心线最小采样距离分别为 6.13 和 54.92 米，兔子中心距兔舍围栏至少 2.26 米。[儿童区反向设置](candy/174-inverted/checks.json)与第 172 轮互补，三档均验证气泡的移动与静止。

- **175**　[牧场](175/farm-performance.json)与[儿童区](175/candy-performance.json)两种视口各测黄昏、夜间和雨天，12 组 P95 帧间隔为 16.7–16.8 毫秒。此轮在加入赛车、列车和鲸鱼泡泡之前。

## 糖果赛车、列车与鲸鱼喷泉

- **176**　[总览](176/high/kart-map.png)与[驾驶](176/high/kart.png)共用三组马卡龙和棒棒糖。沿 614 个截面取赛道中心到布景顶点的水平距离，扣除 4.4 米护栏范围，最小余量 4.49 米。[高清](176/high/log.txt) · [中档](176/medium/log.txt) · [流畅](176/low/log.txt)。三档通过 153 米赛道和六块加速板一致性、漂移蓄力、三圈结算、重开、碰撞和退出检查。[构建](176/build.log)。
- **177**　保留蓝色开放车厢的雪山装饰，在黄色末节增加[巧克力车顶和窗下饰板](candy/177/high-coach.jpg)。[三档局部包围盒](candy/177/checks.json)横向不超过 1.087 米，顶点高度不超过 3.447 米。
- **178**　[构建](178/build.log)、[双视口五节车和镜头穿树洞到牧场](178/train.log)和[八站、排队检查](178/rail.log)通过。
- **179**　[鲸鱼喷泉](candy/179/high-whale.jpg)和机器人共用透明泡泡材质。高清、中档、流畅分别配置 30、20、10 个实例，减少动态效果时同时固定喷泉和水帘水珠。[三档](candy/179/checks.json)与[反向设置](candy/179-inverted/checks.json)对比第 8 和第 9 秒的实例矩阵。[流畅夜景](candy/179/low-whale-night.jpg)。
- **180**　[馆内五个导览点](180/splash.log)、[四股地喷互动](180/splash-stage/splash-action.jpg)、路线避障、自由行走与导览切换通过。[构建](180/build.log)后复测[牧场投喂和儿童馆触控](180/venues/visits.json)。主包 551.12 kB 和 Three.js 646.08 kB 仍有体积提示。

## 侏罗纪探险营地

- **181**　[原聚焦镜头](181/fossil_dig-map.png)前方有车站立柱，视线被截断。[馆内](181/fossil_dig-walk.png)有独立的工具、头骨和骨架讲解点。
- **182**　[从车站西侧观察](182/high/fossil_dig-map.png)，避开站台立柱。[窄屏](182/low/fossil_dig-map.png)头骨仍接近右边缘，下一轮拉远并移动目标点。
- **183**　[横屏](183-pass/high/fossil_dig-map.png) · [竖屏](183-pass/low/fossil_dig-map.png)。两组蛋窝和蕨丛位于外景棚边。[初始位置](183/high/preview.log)距穿过沙地的东西向步道中心线只有 0.05 米，缩小并内移后，装饰顶点到步道、铁路采样中心线及入口中线的最小水平距离为 3.01、14.39、4.23 米。沿用原沙地底板，步道经过底板处仍显示沙面。核对外景与馆内原有八组模型顶点一致。[高清](183-pass/high/preview.log) · [中档](183-pass/medium/preview.log) · [流畅竖屏](183-pass/low/preview.log)。

- **184**　[类型检查及生产构建](184/build.log)通过，主包 552.16 kB、Three.js 646.08 kB 有体积提示。390×844 模拟触控，从详情进入牧场、儿童欢乐天地、卡丁车、戏水广场及考古沙地，逐一确认渲染、退出和移除画布。[五馆结果](184/venues/visits.json) · [竖屏考古](184/venues/fossil_dig.jpg)。
- **185**　加入鲸鱼泡泡、车厢和营地后复测[牧场](185/farm-performance.json)与[儿童区](185/candy-performance.json)。桌面 Chrome 159 模拟横竖屏，黄昏、夜间和雨天共 12 组，P95 帧间隔 16.7–16.8 毫秒。未测移动真机。

## 星际影院与夜间烟花

- **186**　[原屋顶](cinema/before/high-facade.jpg)和[飞船停机坪](cinema/186/high-facade.jpg)。保留鲸鱼浮雕、5D 招牌、入口和原片。飞船为静态外景，舷窗和两列指示灯不增加实时光源。[三档局部边界](cinema/186/checks.json)均在屋顶内。
- **187**　[构建](187/build.log)及[六馆竖屏触控](187/venues/visits.json)通过。进入影院，点击入座，检测原视频播放超过 0.15 秒后暂停，确认动感特效默认关闭，退出并移除画布。未播放全片。
- **188**　同机位下把左上方湖面烟花的[白色方块](cinema/186/high-night.jpg)改为[带柔光的圆形粒子](cinema/188/high-night.jpg)。仅对烟花禁用雾色混合，按每组粒子的年龄渐亮和淡出。[三档时刻采样](cinema/188/checks.json)。
- **189**　[交换动态设置](cinema/189/checks.json)后再次验证白天和减少动态效果时烟花隐藏。[构建](189/build.log)与[六馆](189/venues/visits.json)通过。

## 旋转木马、转转杯与热气球

- **190**　外景转盘、原十匹木马和六只杯子使用同一减动开关。南侧取景受影院遮挡，移到[北侧](rides/190-north/high-carousel.jpg)。[三档](rides/190/checks.json)和[反向设置](rides/190-north/checks.json)对比第 8、9 秒的 17 个运动量。
- **191**　外景复用原有木马网格搭建上层展示台，增加王冠、青白条纹顶棚和灯带。[初版](rides/191/high-carousel.jpg)仍能看到旧顶棚的斜面。
- **192**　[抬高并封平底座](rides/192/high-carousel.jpg)，保留下层原有乘坐方式。上层仅作外景展示。[三档各 64 个时刻](rides/192/checks.json)上层马匹世界包围盒高度范围约为 15.15–18.02 米，位于台面和顶棚之间。[夜景](rides/192/high-night.jpg)。
- **193**　保留雪人、入口拱门与六只杯子。两侧增加[夹心饼干](rides/193/high-tea.jpg)，[三档采样](rides/193/checks.json)新增装饰最低点比杯组最高点高约 0.12 米。
- **194**　[热气球](rides/194/high-balloon.jpg)沿用原有十六片球囊和吊篮，八色拼接与[登乘台](rides/194/high-landing.jpg)外圈呼应，保留登乘缺口。[三档反向设置](rides/194/checks.json)复查木马和杯组。

- **195**　[构建](195/build.log)通过，主包 555.29 kB、Three.js 646.08 kB 有体积提示。[热气球飞行](195/flight.log)完成中英文横竖屏登乘、转向、外景、暂停、整圈飞行、降落、重飞及退出。[横屏](195/balloon/outside.jpg) · [竖屏](195/balloon/outside-phone.jpg)。[生产包八馆](195/venues/visits.json)逐一触控进出，检查画布移除、牧场投喂、影院入座和暂停。

- **196**　[木马与转转杯生产包帧间隔](196/rides-performance.json)。黄昏、夜间、雨天各测 90 帧，高清横屏 P95 依次为 16.7、16.8、16.8 毫秒，流畅竖屏为 16.8、16.8、16.7 毫秒。均为桌面 Chrome 159，竖屏模拟触控和减少动态效果。

## 复测命令

从仓库根目录执行。复测使用 retest 子目录，不改写分轮结果。

```sh
out=docs/park-3d/v2/163/retest
mkdir -p "$out/rail" "$out/walk" "$out/train" "$out/swing" "$out/kart"
pnpm build
node scripts/park/check-farm.mjs retest
for area in --cinema --rides; do
  node scripts/park/check-farm.mjs retest "$area"
  node scripts/park/check-farm.mjs retest/inverted "$area" --invert
done
mkdir -p "$out/balloon"
BALLOON_SHOTS="$out/balloon" node scripts/park/check-balloon.mjs
node scripts/park/check-farm.mjs retest/inverted --invert
node scripts/park/check-farm.mjs retest --candy
node scripts/park/check-farm.mjs retest/inverted --invert --candy
TREE_SHOTS="$out/walk" node scripts/park/check-tree-walk.mjs
TREE_SHOTS="$out/train" node scripts/park/check-treehouse.mjs
node scripts/park/check-rail.mjs v2/163/retest/rail --queues
SWING_PREVIEW="$out/swing/" node scripts/park/check-swing.mjs
for q in high medium low; do
  mkdir -p "$out/kart/$q"
  KART_QUALITY="$q" KART_SHOTS="$out/kart/$q" node scripts/park/check-kart.mjs
done
node scripts/park/check-tour.mjs v2/163/retest/splash-stage splash_pad
for q in high medium low; do
  mkdir -p "$out/camp/$q"
  WALK_PHONE=$([ "$q" = low ] && echo yes) PARK_QUALITY="$q" WALK_SHOTS="$out/camp/$q" node scripts/park/check-walk-previews.mjs --fossil --camp
done
node scripts/park/check-marine-venues.mjs --farm
node scripts/park/profile-lagoon.mjs --farm
node scripts/park/profile-lagoon.mjs --candy
node scripts/park/profile-lagoon.mjs --rides
```
