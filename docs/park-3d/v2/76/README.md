# V2-76 起 · 樱花湖畔

[迭代计划](../../V2-PLAN.md) · [水体与小镇原稿](../10/brief.md) · [上一段雨林水路](../68/README.md)

选「樱花湖畔」，将视角移到木桥内侧，放大看三艘天鹅船之间的水面。想看全景，可以登上摩天轮，点「高空观景」，向左上方拖动画面回望木桥。「看向园区」恢复默认朝向。

|原景|薄荷浅滩、石草、锦鲤与花瓣|
|---|---|
|![原景](before/high-lake.jpg)|![湖面](79/high-lake.jpg)|
|![原岸线](before/high-bank.jpg)|![岸线](79/high-bank.jpg)|

## 水面

|轮次|改动与复核|证据|
|---|---|---|
|76|沿原有 144 段湖岸向内约 9 米渐变，夜间降低亮度。保留原水面网格、岸石、木桥、轮影与天鹅船航线|[白天](76/high-lake.jpg) · [夜间](76/high-night.jpg) · [18 组](76/checks.json)|
|77|将卵石和水草分簇绘入湖底贴图，采样偏移随波纹变化。高清、中档、流畅分别为每米 20、12、8 像素|[高清](77/high-bank.jpg) · [流畅](77/low-bank.jpg) · [18 组](77/checks.json)|
|78|按切线朝向绘制红白和金色锦鲤，加入胸鳍、尾摆和水下投影。三档分别 7、5、3 尾|[鱼群](78/high-fish.jpg) · [桥外](78/high-bridge.jpg) · [21 组](78/checks.json)|
|79|错开游动半径，粉色花瓣在水面随波转动。每档沿一圈取 720 个时刻，鱼心最小间距分别为 1.656、1.656、3.486 米|[近景](79/high-fish.jpg) · [流畅](79/low-lake.jpg) · [夜景](79/high-night.jpg) · [21 组](79/checks.json)|

定点截图使用 960×600 无头 Chrome，隐藏导览控件并暂停世界时间推进。常规取第 8 秒，减少动态效果比较第 8、16 秒。每档统计含第二次静态取样。石草、锦鲤和花瓣共用现有水面绘制，不参与拾取或物理碰撞。距离检查针对鱼心，不涵盖鳍尖或船体。摩天轮倒影沿用原有近似算法。

## V2-80 · 交通与性能

[排队步道和铁路](80/rail.log)净空命中为空，八站顺序、换视角与下车通过。[摩天轮](80/wheel.log)验证中英文横竖屏登舱、最高点暂停、回正、恢复、退出与上车。查看[上车](80/wheel/wheel-start.jpg)及[默认最高点](80/wheel/wheel-top-phone.jpg)。

[生产包](80/build.log)在锦鲤近景预热 20 帧后，各采 90 帧。[日落、夜间、雨天 P95](80/cherry-performance.json)在 1440×900 高清依次为 16.8、16.8、16.8 毫秒，390×844 流畅为 16.8、16.7、16.7 毫秒。对应 V2-80、桌面 Chrome 159，未测移动真机和长时发热。

## V2-81 · 从轿厢回望

|原舱底遮挡|保留开放窗框后|
|---|---|
|![调整前](81-before/wheel-lake-phone.jpg)|![调整后](81/wheel-lake-phone.jpg)|

[初测](81-before/wheel-lake.jpg)中，湖心投影已在屏幕中央，乘客仍只能看到舱底。乘坐时隐藏本舱不透明顶底壳，保留窗框、悬臂及其他轿厢，下车后恢复。座位位置、轮速和默认朝向不变。[桌面复测](81/wheel-lake.jpg) · [视线记录](81/wheel.log)。最高点向右转 17 次、向下 10 次，在画面中心附近取 5×5 条射线，横竖屏各有 0 条在 3 米内命中湖畔设施。远处轮辐仍会挡住部分湖面。

## V2-82 至 V2-83 · 减少动态效果与最终复测

开启系统减少动态效果时，固定水面、锦鲤、花瓣、天鹅船和园内花饰的动画时间。无人乘坐时摩天轮和轮影同步停转，主动乘坐后仍可观景、暂停和恢复。[流畅档实时记录](82/wheel.log)在世界时钟推进时比较两次水面时钟、轮角和鱼群坐标，间隔约 900 毫秒。随后复测[横屏](82/wheel-lake.jpg)和[竖屏](82/wheel-lake-phone.jpg)乘坐及退出。[类型检查与构建](82/build.log)通过，主包 509.23 kB、Three.js 646.08 kB 超过 Vite 的 500 kB 提示线。

V2-83 以最终代码复测[常规乘坐](81/wheel.log)与[三档湖面](83/checks.json)。[高清桥景](83/high-bridge.jpg) · [中档岸边](83/medium-bank.jpg) · [流畅静水](83/low-still.jpg)

## 复测命令

从仓库根目录执行，性能测试单独运行。历史截图对应当轮实现，复测目录使用当前代码。

```sh
out=docs/park-3d/v2/76/retest
mkdir -p "$out/rail" "$out/wheel" "$out/reduce"
pnpm build
node scripts/park/check-cherry.mjs
WHEEL_SHOTS="$out/wheel" node scripts/park/check-wheel.mjs --cherry
WHEEL_SHOTS="$out/reduce" node scripts/park/check-wheel.mjs --cherry --reduce
node scripts/park/check-rail.mjs v2/76/retest/rail --queues
node scripts/park/profile-lagoon.mjs --cherry
```
