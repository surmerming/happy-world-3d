# 欢乐天地 3D 乐园迭代计划

目标是让孩子通过观察学到动物知识。动物保留真实比例、物种特征和运动方式，环境追求皮克斯式动画电影的圆润造型、明亮配色和光影层次，保留小柚、自由行走和小火车。

**00–28 已执行完毕。** 末尾记录了全园回归结果、复测命令与真机验证缺口。 每轮可以使用独立上下文。开始前先读本文件和最近的交接记录，检查工作区，保留用户已有改动。用户已要求连续执行。每轮验收后，更新进度、证据和下一轮入口，直接继续下一轮，无需等待用户确认。若一轮太大，按动物或场景拆小并记下未完成项。避免多个对话同时改同一目录。

## 路线与验收

| 轮次 | 交付 | 最低验收 |
|---|---|---|
| 00 | 百鸟园名称和搜索统一，存档初始画面 | 两版地图能搜到六种鸟，异种占位不冒充目标 |
| 01 | 极地馆导览镜头与讲解卡 | 白鲸、企鹅、熊、海豹讲解时能看到对应动物，卡片和小柚不挡主体。拖动、切换自由模式、离馆正常 |
| 02 | 极地馆白鲸模型试点 | 对比 src/models 两版，检查比例、朝向、水线、材质和加载开销。失败保留同种模型，离馆后无延迟挂载 |
| 03 | 白鲸游动与换气 | 尾部上下传动、转弯连贯、浮出水面可观察。用连续画面核对，避免穿岸 |
| 04 | 企鹅、北极熊、海豹逐种升级 | 各自一轮，复用已验证的加载逻辑。验证脚底、体型、关节动作、休息与移动切换 |
| 05 | 极地栖息地与灯光 | 雪坡、分层冰面、水线、远山和接触阴影。相同机位对比，白色主体有轮廓，游览路径畅通 |
| 06 | 极地观察课 | 小柚提出问题，镜头展示证据，孩子点选后获得解释并可重看。明确南北极分区，核实知识来源 |
| 07 | 鲸鲨馆 | 分轮完成鲸鲨游动、海床与水光、观察任务。对比鲸鲨和白鲸尾部运动，主角游过时不被隧道框架挡住 |
| 08 | 百鸟园 | 分轮处理栖枝落脚、振翅与滑翔、植被和鸟喙观察。追踪移动目标，处理模型缺失时的讲解状态 |
| 09 | 牧场、森林与其他动物馆 | 一馆一轮，逐一核对实际物种、动作及可见的知识点，给每馆留一道观察任务 |
| 10 | 全园外景与图鉴 | 分轮做地形、植被、建筑、标签和探索记录。验证火车七站、地图搜索以及刷新后记录恢复 |
| 11 | 全园回归 | 比较首载、帧时间、模型下载量和多次进出后的内存，按实测做分级画质。列明未测设备 |

## 每轮操作

- 入口为 prototype/park-3d.html，默认花园版，?v=1 为另一版。运行 node_modules/.bin/vite --host 127.0.0.1。浏览器可用 playwright-core 和本机 Chrome。通过 .legend-item[data-id="polar_world"] 选馆，再点 #enterInterior。
- 配置在 prototype/park-3d/assets/facilities.json。01 先看 interiors/walk 下的 index.ts、guide.ts、actors.ts、cards.ts、mover.ts 和相关样式。检查讲解使用的固定点与动物实时位置。自动镜头要允许手动接管。优先验证白鲸，再覆盖其他讲解点。
- 建模脚本在 scripts/park，模型在 src/models。抽查的白鲸、北极熊、帝企鹅和鲸鲨两版 GLB 均无内嵌骨骼动画。先验证模型，再选择绑定或局部形变。避免全园预加载。
- 项目 tsconfig 未覆盖原型，单独执行以下命令。实际进馆检查桌面和手机布局，记录浏览器错误、观察结果和限制。每轮在本目录按编号保存代表性截图，尽量复用基线 1100×710。不要将模拟器性能当作真机结果。

```sh
node_modules/.bin/tsc --noEmit --skipLibCheck --target es2022 --module esnext --moduleResolution bundler --strict --types vite/client prototype/park-3d/main.ts
```

## 交接记录

### 00 已完成
- baseline/ 下有 park、polar_world、aquarium、wetlands 四张初始 JPG。极地首屏白鲸卡片遮挡视线，动物不清晰。
- 移除 world/garden/descriptions.ts 中过期的百鸟园覆盖，改用 facilities.json 统一介绍和搜索标签。realbirds.ts 隐藏异种占位，失败后再次进馆可重新请求。
- 原型类型检查通过。Chrome 实测两版地图六个名字均能找到百鸟园，详情含双角犀鸟，默认版六个模型请求成功。未模拟断网，缺失物种仍有静态讲解点，留给 08。太阳锥尾鹦鹉可搜索，现有五个讲解点未增加。

### 01 已完成 · 极地馆导览镜头与讲解卡
- 在 facilities.json 补海豹讲解点。interiors/walk/polar.ts 分开定义停靠点和机位，路线依次经过白鲸、海豹、雪屋、北极熊、发光冰洞和企鹅。镜头读取动物实时世界坐标，白鲸另随朝向转动。讲解期间小柚和标签暂时退场，底部卡片自动展示 7 秒，手点标签打开则等关闭。收卡后恢复原视角，小柚继续带路。
- 修复关闭讲解卡后 cardId 未清导致带游暂停的问题。拖动可接管特写，自由行走从步道机位接续，避免落进水池。极地馆点「回到入口」会切至自由模式。
- [桌面白鲸](01/beluga.jpg)、[海豹](01/seal.jpg)、[北极熊](01/bear.jpg)、[企鹅](01/penguin.jpg)、[行走](01/walk.jpg)。[手机白鲸](01/beluga-mobile.jpg)、[海豹](01/seal-mobile.jpg)、[北极熊](01/bear-mobile.jpg)、[企鹅](01/penguin-mobile.jpg)。四种动物可见，字幕卡和小柚未遮住主体。
- 原型严格类型检查通过。Chrome 无头浏览器默认版 1100×710、?v=1 手机模拟 390×844 进馆检查六站，站间通过测试脚本推进控制器时间。实测鼠标拖动、关闭讲解卡、海豹站自然计时收卡、自由行走 W 键、恢复自动带游及按钮离馆，桌面另点白鲸标签重开后关闭。未见页面异常或控制台错误。未测真机触控、横屏手机或完整实时长循环。
- 验证期间工作区另有 actors.ts、belugas.ts 和白鲸机位方向的并行改动，已保留。截图包含当时加载的白鲸，水面会遮住部分身体。01 只验收导览。下一轮 02 先核对已有白鲸加载与运动实现及其他交接，按 02 验收项查漏，保持 ACTOR__beluga_0 跟踪锚点。

### 02 白鲸模型已完成
- interiors/walk/belugas.ts 在极地馆按需加载 beluga-whale-web.glb。选用有贴图的 2.08 MB、44628 顶点版本，普通版 0.27 MB、6798 顶点、无贴图。两只共享几何体与贴图，按原模型体量设为 3.35 和 2.95 场景单位。沿用原节点和场馆销毁机制，资源失败保留同种模型。
- 跟拍移到白鲸左侧，原右侧视角难看清眼睛。Chrome 提前离开与拦截 GLB 请求分别验证，未挂载迟到模型，原模型仍可绘制。

### 03 白鲸运动已完成
- 使用两组顶点变形驱动尾部上下摆动。沿水池对角线错相巡游，周期性上浮换气并带起水纹。是水面运动示意，未模拟呼吸孔开合。现有水面不透明，05 可继续优化水下可见度。
- 原型严格类型检查及 node scripts/park/check-belugas.mjs 通过。Chrome 独立加载真实场馆与跟拍镜头，截图 whale-2.jpg、whale-4.jpg、whale-7.jpg。40 秒内每 0.1 秒每 39 个顶点抽样，归一化池岸距离最大 0.86，冰面距离最小 1.33。此为抽样验证。
- 04 从帝企鹅开始。保留导览锚点和白鲸回归测试，陆地和游泳姿势分别处理。下一轮接手时按最新进度连续执行至 11。

### 04a 帝企鹅
- pack-wildlife.mjs 从原贴图模型简化并保留颜色，9 只共享 0.65 MB 资源。交替抬脚、侧移重心、停步转头，水中俯卧划翼。严格检查、Chrome [特写](04/penguin.jpg)通过。脚下阴影偏移留给 05。步态为局部形变。

### 04b 北极熊
- 雪丘增设平顶支撑，成熊转头和呼吸，幼熊缩放为 44%，变速绕行并交替提爪。Chrome [成熊](04/bear.jpg)通过。幼熊沿用成熊比例，未做独立幼体骨架。

### 04c 斑海豹
- 两只错开落在同一块浮冰上，腹部贴冰，间歇抬头、抬后鳍，保留原模型失败回退。Chrome [斑海豹](04/seal.jpg)、[白鲸](04/beluga.jpg) 无页面错误。05 对照使用相同跟拍参数。

### 05 极地环境
- 实例化远山、雪帽与外圈雪坡，双层冰岸、水线、冷色轮廓光、软接触阴影。新增远景在原步道外，未更改行走边界。原型严格检查和 Chrome 四机位通过。[企鹅](05/penguin.jpg) · [熊](05/bear.jpg) · [海豹](05/seal.jpg) · [白鲸](05/beluga.jpg)。对白鲸下潜遮挡另做池底裁切，06 复验。

### 06 极地观察课
- 四题带分区、实时跟拍、解释与重看。自动停留 18 秒，答后由孩子选择继续。裁开池底恢复水下可见度。严格检查、Chrome 两版各四题点击与重看通过。[白鲸尾鳍](06/beluga.jpg) · [手机企鹅](06-mobile/penguin.jpg) · [手机熊掌反馈](06-mobile/bear-answer.jpg)。
- 核对资料 [澳大利亚南极计划](https://www.antarctica.gov.au/about-antarctica/animals/penguins/)、[北极熊国际](https://polarbearsinternational.org/polar-bears/polar-bear-facts/adaptations-characteristics/)、NOAA [白鲸](https://www.fisheries.noaa.gov/species/beluga-whale)和[斑海豹](https://www.fisheries.noaa.gov/species/spotted-seal)、[WDC 鲸尾与鱼尾](https://uk.whales.org/whales-dolphins/why-do-whale-and-dolphin-tails-go-up-and-down/)。

### 07a 鲸鲨游动
- 7.6 单位贴图鲸鲨沿切线巡游，尾部左右行波，抬高泳层与跟拍机位。严格检查、Chrome [隧道上方跟拍](07a/whale_shark.jpg)和问答重看通过。

### 07b–c 海床与对照题
- 共享网格卵石、动态水光和顶光，讲解点自动进入观察题。[桌面](07/whale_shark.jpg) · [手机](07-mobile/whale_shark.jpg) · [对照反馈](07/whale_shark-answer.jpg)。两版 Chrome 点击和重看通过，抽查时隧道在主体下方。

### 08a 水鸟与栖枝
- 6 种鸟改用轻量贴图副本，天鹅下沉到水线，鹈鹕站立，犀鸟上栖架。第一次目录 URL 解析失败时验证了缺失提示，修正后 Chrome 计数 17。[天鹅](08a/swan.jpg) · [鹈鹕](08a/pelican.jpg) · [犀鸟](08a/hornbill.jpg)。

### 08b–c 飞行与鸟喙
- 分种翼色、扇形飞羽、振翅和滑翔交替。移动标签和特写跟随实例，新增太阳锥尾鹦鹉讲解，六种都有题。Chrome 双版及严格检查通过。[巨嘴鸟](08/toucan.jpg) · [彩虹吸蜜鹦鹉](08/lorikeet.jpg) · [太阳锥尾鹦鹉](08/conure.jpg) · [竖屏](08-mobile/toucan.jpg)。截图后将外圈叶丛压回地表并前移飞行机位减轻翅膀遮脸。飞羽是程序几何，贴图身体仍是收翼姿态。

### 09b 森林
- 场景动物是蝴蝶，萤火虫是光点效果。新设蝴蝶站，沿切线转向，点灯加速用累计时间避免跳位。Chrome [成对扇翼](09b/butterfly.jpg)问答重看通过。

### 09a 牧场
- 核对羊驼、羊、马、山羊、兔和鸭。新增山羊站，兔子跳跃分为腾空和停步。初测镜头穿兔舍，收紧轨迹改跟第二只兔，复测 [长耳](09a/rabbit.jpg)与[山羊角](09a/goat.jpg)均清楚。

### 09c 海洋奇遇
- 核对球内蝠鲼、海龟、礁鲨、鱼群、水母。改伞盖收缩，降低水母发光，Chrome [伞盖题](09d/jelly.jpg)及重看通过。

### 09d 海底餐厅
- 跟拍成群小鱼，点餐时连续加速。初测支架挡镜，改从群外拍摄，[复测](09d/fish.jpg)通过。后续切换为海洋灯光。

### 09e–g 动物剧场
- 三场分别按演出时间显示可揭晓的观察题。[海豚穿环](09e/dolphin_theater.jpg)、[海狮跃起](09e/sea_lion_theater.jpg)、[白鲸同步跃水](09e/beluga_theater.jpg)。Chrome 入座后脚本定位到相应幕，点开答案通过。沿用表演模型及编舞，未把训练动作作为野外习性。餐厅和水母[灯光](09e/fish.jpg)[复测](09e/jelly.jpg)通过。中心湖为船和喷泉，无实景动物。

### 10a 地形、植被、建筑与标签
- 草坡斑块与树下遮蔽、暖色树冠、冷色补光、屋顶材质和标签间距。两版启用避让与隐藏标签退出键盘焦点。Chrome [花园版](10a/park.jpg)，check_garden 静态检查 23 设施 7 站。

### 10b 图鉴与全园联测
- 图鉴按观察过的题目记录（含尝试后读到解释），本机 localStorage 保存，可点卡片定位场馆。两版 Chrome 通过六鸟、帝企鹅和斑海豹检索、刷新恢复两条记录、图鉴跳转及 7 个不同站点到站。火车由脚本以 0.05 秒步长推进。[图鉴](10/atlas.jpg) · [手机](10-mobile/atlas.jpg) · [末站](10/train.jpg)。

### 11 全园回归与分级
- Chrome 无头、Vite 本地、1100×710、DPR 1。每档新建浏览器，首载计至 __park 就绪，地图和极地馆各采 16 个 rAF 间隔。每次离馆等 450 ms，CDP 主动 GC 后记录 JS 堆。单次采样只作定位，不代表 GPU 用时、显存、长期泄漏或真机帧率。

| 档位及原始数据 | 首载 ms | 地图三角形 | 极地三角形 | 两处帧间隔中位数 ms | 初始 → 四次离馆 JS 堆 MB |
|---|---:|---:|---:|---:|---|
| [分级前](11/before.json) | 518 | 3248920 | 697864 | 17 | 9.54 → 10.98 → 11.89 → 11.98 → 13.02 |
| [高](11/high.json) | 501 | 3248920 | 697864 | 17 | 9.55 → 11.01 → 11.21 → 11.01 → 11.11 |
| [中](11/medium.json) | 550 | 2497512 | 697864 | 17 | 9.54 → 11.01 → 11.21 → 11.31 → 11.42 |
| [低](11/low.json) | 852 | 1064045 | 330790 | 17 | 9.17 → 10.17 → 10.34 → 10.49 → 10.34 |

- 四档 GLB 传输相同，首载 5099947 B，首次极地后累计 10070339 B，四次累计 10074839 B（含响应头与缓存再验证）。低档减少绘制量，未观察到首载或帧时间改善。按逻辑核心数和粗指针启发式选择树冠细节、像素比、反射与阴影，可用 ?quality=low、medium、high 覆盖。释放 Draco 解码器、提示计时器、背景纹理与实例缓冲。[高](11/high.jpg) · [低](11/low.jpg)。
- 8 秒、每 0.05 秒、每 7 个顶点抽样一次。陆地企鹅最低点变化 ≤ 0.012，熊 ≤ 0.001，斑海豹约 0.246，未逐趾验证。鲸鲨最低点 ≥ 5.619，隧道上方可见。[连续截图目录](11-motion/)含 1.2、3.65、5.3 秒五种动物。check-belugas 独立复测冰距 1.328，岸距 0.860，延迟返回和失败回退通过。
- 单独注入损坏的犀鸟模型，剩 16 只且[隐藏题目](11/missing.jpg)，撤销拦截后再进馆恢复 17 只和[犀鸟特写](11/hornbill.jpg)。两次测试之间刷新页面以清空已加载原型缓存。
- 未测 iOS Safari、Android 真机、触控和横屏、独显/集显差异、弱网与长时间热降频。截图中部分动作是程序形变与训练表演示意。保留了原型中牧场、剧场等风格化模型，未进行全物种骨骼重建。

#### 复测命令
在仓库根目录运行，截图写入 docs/park-3d 下由首参数指定的目录。打包脚本仅在需要重新生成贴图模型副本时运行，依赖 macOS sips。

```sh
node scripts/park/check_garden.mjs
node scripts/park/check-belugas.mjs
node scripts/park/check-tour.mjs 11 all missing bird_paradise,hornbill,toucan,lorikeet,conure
node scripts/park/check-tour.mjs 11-motion polar_world,penguin,bear,seal,beluga whale_shark,whale_shark
node scripts/park/check-tour.mjs 11-auto polar_world,penguin,beluga,seal,bear whale_shark,whale_shark bird_paradise,hornbill,conure,toucan,lorikeet,pelican,swan petting_zoo,rabbit,goat forest,butterfly underwater_restaurant,fish ocean_wonder,jelly atlas
node scripts/park/check-tour.mjs 11-mobile all petting_zoo,rabbit forest,butterfly underwater_restaurant,fish ocean_wonder,jelly atlas
node scripts/park/profile-tour.mjs high
node scripts/park/profile-tour.mjs medium
node scripts/park/profile-tour.mjs low
```

#### 最终联测
- 两版均逐个进入 23 个场馆，检测有效绘制后点击离开。未完整播放电影或跑完每项乘骑。脚本推进小柚路线，覆盖七个步行展区全部 16 道题；逐题打开、答题、重看，刷新后[图鉴 16/16](11-auto/atlas.jpg)，七站再次通过。剧场另有三条限时观察提示，未计入图鉴。
- [小兔](11-mobile/rabbit.jpg) · [蝴蝶](11-mobile/butterfly.jpg) · [穹顶鱼群](11-mobile/fish.jpg) · [水母](11-mobile/jelly.jpg)。竖屏 390×844 为经典版 Chrome 视口模拟。
- 水母复查还发现按前缀匹配会同时动画父组和多材质子网格，导致触手脱离伞盖。改用根节点匹配，水母特写期间临时隐藏球架及其他游动物，收卡恢复。[桌面复测](11-auto/jelly.jpg)和[手机复测](11-mobile/jelly.jpg)均可见完整伞盖与触手，原型严格类型检查通过。

## 后续优化 12–20
### 12 导览与小屏
- 图鉴与搜索把所选讲解点通过详情传给独立场馆实例，定位后从该站继续。匹配场馆讲解点名称。修复声音切换与语音清单返回时的已销毁检查。按讲解卡所占面积调整投影，短横屏左右分栏。
- check-touch.mjs 模拟触控 667×375 和 320×568，五个漏搜词均命中，图鉴帝企鹅进馆首站 penguin；[横屏](12/landscape.jpg)、[竖屏](12/small.jpg)、[牧场](12/farm.jpg)。check-sound.mjs 按钮「开」变「关」，语音请求延迟 1.8 秒期间离馆新增键盘监听残留 0。严格类型检查通过。

### 13 关节和步态
- 按局部坐标蒙皮，帝企鹅颈、双脚和鳍肢、北极熊颈与四肢各自绑定骨骼。企鹅沿浮冰往返、停步转身，幼熊缩短躯干、增大头部并交错迈步。共用原贴图，骨骼独立释放。[迈步](13-motion/penguin-1.2.jpg) · [转身](13-motion/penguin-3.65.jpg) · [熊](13-motion/bear-1.2.jpg)。严格检查和 8 秒抽样通过，最低点波动企鹅约 0.02、幼熊约 0.032，非逐脚逆运动学。

### 14 极地环境
- 增加浮冰边缘、细裂纹、积雪颗粒、企鹅趾印与晶簇，按视角改变水面反光。白鲸换气间歇下潜，第四号企鹅跳水再上岸，海豹分为休息和滑水两只。Chrome [冰面](14/penguin.jpg)、[水面](14/beluga.jpg)、[海豹](14/seal.jpg)通过。水面是透明混合和程序高光。白鲸回归冰距 1.328、岸距 0.860，通过失败与早退检查。

### 15 鲸鲨馆
- 添加分形珊瑚扇、动态光束、随进食周期向口部汇聚的浮游生物粒子、下颌形变与变速摆尾。闭合模型上模拟滤食，不含口腔内部。[取食](15-motion/whale_shark-1.2.jpg)、[巡游](15-motion/whale_shark-5.3.jpg)。严格检查与 Chrome 8 秒抽样通过，最低点 5.62。

### 16 飞鸟
- 肩、肘、腕三段层级带动覆羽与初级飞羽，滑翔时减小振幅。三种飞鸟各一只按航线减速、落枝、收翼与起飞。Chrome 加载 17 只，[展翼](16-motion/toucan-1.2.jpg)和[落枝](16-motion/toucan-12.jpg)。根据原网格脚趾相对尾尖高度二次修正栖枝高度。飞羽为独立程序几何，保留原模型贴图躯干。

### 17 牧场与森林
- 项目无匹配的兔、山羊等贴图模型。用程序几何重做兔子，增加分离耳根、眼睑、鼻尖、胡须和后腿动作。羊、羊驼和马保留原造型，改用局部低头咀嚼，蹄子不随身体弹跳。蝴蝶增加触角和翅斑，观察点增加花草。[兔](17/rabbit.jpg) · [山羊](17/goat.jpg) · [蝴蝶](17/butterfly.jpg)。严格检查、Chrome 点选与重看通过。

### 18 听题与慢放
- narrate-lessons.mjs 用 macOS Tingting 和 FFmpeg 离线合成 16 题和 16 段解释，普通站保留原有导览录音。ffprobe 检查 32 个片段均有时长（2.49–9.41 秒）。Chrome 触控模拟确认题目、解释两个音源均开始播放，支持重听与静音。浏览器限制自动播放时可按重听。
- 再看一次回到开题时的动物时钟，前 7 秒半速。游客与讲解时钟分离。[横屏](18/landscape.jpg)、[慢放](18/small.jpg)、[兔子](18/farm.jpg)通过。

### 19 图鉴与复习
- 已发现、已观察、已掌握三阶段按最高进度保存。旧版只记录尝试，迁移为已观察。新增待复习筛选和五枚主题徽章。
- Chrome 桌面和 390×844 模拟均验证旧记录、答错复习、答对掌握、极地徽章和刷新恢复。[徽章](19/award.jpg) · [手机图鉴](19-mobile/progress.jpg)

### 20 全园光影、植被、建筑与性能
- 地图太阳按钮可切换[白天](20/park.jpg)与[夕阳](20/sunset.jpg)，同步改变天色、主光方向、色温和阴影。餐厅和牧场沿用园区砖石表面处理。[近景](20/near.jpg)恢复树冠细枝叶，中高画质在距离 360 和 430 之间保留当前细节，避免反复切换。地图相机静止时跳过重复标签布局，观察卡打开时跳过隐藏的热点层。
- Chrome 同一脚本高画质全景[优化前](20-before/high.json) 3,248,920 → [优化后](20/high.json) 2,486,056 三角形，减少 23.5%。就绪 501 → 506 ms，帧间隔中位数均为 17 ms。[低画质](20/low.json)全景 1,064,045 三角形。四次进出极地后高画质 GC 后 JS 堆 9.59 → 11.42 MB，短测不能证明长期稳定或代表手机 GPU。近景和重置验证了细节切换。
- 复查修正了餐厅鱼群。14 条鱼分组实例化，独立摆尾、延迟跟随转向，新增水下渐变、光束、浮游颗粒。特写时隐藏遮挡物，退出恢复。[桌面](20/fish.jpg) · [手机](20-mobile/fish.jpg)。搜「鱼群」优先定位餐厅，保留鲸鲨馆结果。手机测试默认使用新版园区，轮次带 classic 可测旧版。
- 原型严格类型检查、园区资源检查、23 馆逐一绘制并退出、[16 题](20-auto/atlas.jpg)自动导览路线及逐题开卡答题重看、[火车七站](20-auto/train.jpg)、静音和延迟离馆、横竖屏触控与图鉴进度通过。极地 8 秒顶点抽样验证岸上稳定及企鹅、海豹入水高度变化。手机均为 Chrome 模拟，仍需真机长时间运行和听感评估。未逐项体验完整乘骑或电影。

复测命令

```sh
node scripts/park/check_garden.mjs
node scripts/park/check-tour.mjs 20 park sunset lod underwater_restaurant,fish all
node scripts/park/check-tour.mjs 20-mobile park sunset progress underwater_restaurant,fish
node scripts/park/check-tour.mjs 20-motion polar_world,penguin,seal
node scripts/park/check-tour.mjs 20-auto polar_world,penguin,beluga,seal,bear whale_shark,whale_shark bird_paradise,hornbill,conure,toucan,lorikeet,pelican,swan petting_zoo,rabbit,goat forest,butterfly underwater_restaurant,fish ocean_wonder,jelly atlas
node scripts/park/check-touch.mjs 20-touch
node scripts/park/check-sound.mjs
node scripts/park/profile-tour.mjs high
node scripts/park/profile-tour.mjs low
```

### 21 场馆模型与环境
- [入场基线](21-before/)涉及 23 馆。原看台的坐姿复用了站立头高，头身分离。部分场馆四周没有地形，服务中心和入口的跟随镜头贴近柜台。[初次重建](21/)后复查发现，树冠会挡住旋转木马，新增地面也盖住极地池底。这两项已在最终版修正。
- Blender 重新导出了全部 23 个场馆内部 GLB。新增 pavilion.py，共用曲面片和肋条，重建演出棚顶、后台、看台基座和观众坐姿。过山车补桁架、岩壁瀑布，驾校增加街屋，木马改条纹曲面顶，牧场重做谷仓双坡屋顶。步行区增加分枝树、铺地和地形。主地图建筑未重建。
- [改造前后对照](compare.html)可切换全部场馆。比较的是入场体验，部分机位有调整，动画相位也有差异。

### 22 近景与复测
- [鲸鲨馆](22/whale_shark.jpg)增加弧形玻璃、承重肋和地灯，[餐厅](22/underwater_restaurant.jpg)增加座椅和穹顶玻璃，[中心湖](22/center_lake.jpg)改为扇贝曲面舞台。另有冰屋错缝砌块、蝴蝶翅脉、攀爬网、戏水鲸鱼、考古棚架和影院座椅等。修正了导览停靠构图及竖屏字幕位置。
- [桌面](22/)与[手机竖屏模拟](22-mobile/)分别进入 23 馆并离开。实测对比页的 46 张图能解码，滑块可切换。七馆 16 题导览、答题、重看与七站通过。[六项乘骑](22-ride/)测试上车后视角，[三个剧场](22-stage/)测试演出关键时刻的观察提示。未完整播放影院影片，未覆盖乘骑每一帧或真机长时间运行。
- 原型严格类型检查及资源检查通过。比对构建前副本，原有节点名均保留。23 个场馆 GLB 合计从 3,092,684 增至 5,177,256 字节，按馆加载，共 1,137,842 个三角形，不含运行时加载的动物与实例化植被。动画动物仍沿用原有骨骼或程序驱动，部分小道具、远景与配角保留简化造型。

复测命令

```sh
node scripts/park/check-interiors.mjs
node scripts/park/check_garden.mjs
node scripts/park/check-tour.mjs 22 compare survey
node scripts/park/check-tour.mjs 22-mobile compare survey
node scripts/park/check-tour.mjs 22-ride carousel coaster river_rafting drop_tower polar_teacups kids_driving_school
node scripts/park/check-tour.mjs 22-stage sea_lion_theater dolphin_theater beluga_theater
node scripts/park/check-tour.mjs 22-auto polar_world,penguin,beluga,seal,bear whale_shark,whale_shark bird_paradise,hornbill,conure,toucan,lorikeet,pelican,swan petting_zoo,rabbit,goat forest,butterfly underwater_restaurant,fish ocean_wonder,jelly atlas
```

## 23 · 牧场近景与进食

在 farm_animals.py 中重建山羊、小马、绵羊、羊驼共 8 只动物。使用连续截面塑形，补足蹄、耳、眼、鬃毛、角及卷毛。meadow.ts 联动颈、头、下颌与耳朵，草叶改成弯曲的尖叶。补齐观察机位。对照见 [山羊](compare.html#goat)、[小马](compare.html#pony)、[羊驼](compare.html#alpaca)、[绵羊](compare.html#sheep)。23-before-motion 已包含新增机位。

在 10 秒内采样 161 次，每隔三个顶点抽查。调整前小马口鼻曾低于地面约 7 厘米，调整后 8 只动物蹄部最低值均为 0，口鼻最低点离地约 1.9 至 7.1 厘米。桌面与竖屏复测通过。

## 24 · 极地地貌

geology.py 生成分层雪峰、冰洞内壁和冰柱，调整雪岸与北极熊落脚点，冰屋加深门洞。保留已有动物动作。13 个极地模型通过动作检查。观察去往六个停靠点的自动导览通过。[冰洞](compare.html#ice_cave) · [冰屋](compare.html#igloo) · [北极熊](compare.html#bear)

## 25 · 三个水上剧场

重塑海豚和海狮的鳍，增加摆动，海狮顶球跟随鼻尖。调整吊索、圆环、跳跃路径和穿环前后的下潜过渡。首个穿环使用侧面机位，保留全景和手动转向。桌面与 390×844 竖屏检查了三个剧场的观察提示、七次穿环的轨迹中心与起落边界位置。测试检查的是角色原点和脚本目标，未检测整个网格与环的碰撞。[海豚](compare.html#dolphin-show) · [海狮](compare.html#sea_lion-show) · [白鲸穿环](25-stage/beluga-pass.jpg)

本轮重建五馆，更新五张入场图，对比页新增十组近景。全园 23 馆进出、33 组对比图片解码和滑块、独立 TypeScript 严格检查及两项资产检查通过。23 个场馆 GLB 合计从 5,177,256 增至 6,481,536 字节，按馆加载。竖屏使用桌面 Chrome 模拟，低端真机帧率和显存仍需实测。后续优先处理羊毛重复纹理、非穿环跳跃的动作衔接和远景雪山棱角。

复测命令

```sh
node scripts/park/check-tour.mjs 23-motion petting_zoo,goat,sheep,pony,alpaca
node scripts/park/check-tour.mjs 24-motion polar_world,bear,igloo,ice_cave,penguin
node scripts/park/check-tour.mjs 25-stage dolphin_theater sea_lion_theater beluga_theater
node scripts/park/check-tour.mjs 25-mobile-stage dolphin_theater sea_lion_theater beluga_theater
node scripts/park/check-tour.mjs 25-mobile-motion petting_zoo,goat,alpaca
node scripts/park/check-tour.mjs 25-auto petting_zoo,rabbit,goat polar_world,penguin,seal,bear,beluga
node scripts/park/check-tour.mjs 25 survey,petting_zoo,polar_world,dolphin_theater,sea_lion_theater,beluga_theater
node scripts/park/check-tour.mjs 25 compare all
node scripts/park/check-interiors.mjs
node scripts/park/check_garden.mjs
```

## 26 · 森林乐园

[花园外观](26/forest-garden.jpg)和[馆内](compare.html#forest)共用 forest_lodge.py 中的古树、木屋和滑梯。馆内新增林下植物、苔石和环形步道。自动导览从古树开始，六个讲解点之间按行程插值。讲解文字固定在左下角，避免镜头抬高后文字随小柚离开画面。旧版地图外壳保留原样。

Chrome 桌面和 390×844 模拟竖屏分别检查六站，修正了遮住滑梯的树冠和穿出滑面的支架。[树屋](26-stage/treehouse.jpg) · [竖屏滑梯](26-mobile-stage/slide.jpg) · [蘑菇](26-mobile-stage/mushroom.jpg)。自动触发蝴蝶问答、对比页、两项资产检查和原型严格类型检查通过。馆内 forest.glb 从 338,868 增至 661,016 字节。手机真机性能未测。

```sh
node scripts/park/check-tour.mjs 26 survey,forest forest-garden compare
node scripts/park/check-tour.mjs 26-stage forest
node scripts/park/check-tour.mjs 26-mobile-stage forest
node scripts/park/check-tour.mjs 26-auto forest,butterfly
```

## 27 · 欢乐戏水广场

[花园外景](27/splash_pad-garden.jpg)和[馆内](compare.html#splash_pad)共用 splash_models.py 的蓝鲸喷泉、螃蟹拱门、遮阳伞和棕榈树。馆内六股水从鲸鱼头顶落入圆池，两座拱门各有九道水帘，四组地喷轮流升起。自动导览沿外圈绕行，从两侧穿过拱门。旧版地图外观保留原样。

桌面和 390×844 竖屏模拟检查了五站，验证踩水花后四股地喷同时升高、自由行走切换、路线采样避障、两项资产检查、对比页与原型严格类型检查。[水帘](27-stage/arch.jpg) · [竖屏喷泉](27-mobile-stage/ball.jpg) · [遮阳区](27-stage/shade.jpg)。馆内模型从 95,760 增至 285,800 字节。真机性能未测。

```sh
node scripts/park/check-tour.mjs 27 survey,splash_pad splash_pad-garden compare
node scripts/park/check-tour.mjs 27-stage splash_pad
node scripts/park/check-tour.mjs 27-mobile-stage splash_pad
```

## 28 · 海底观察餐厅

[园区外观](28/underwater_restaurant-garden.jpg)增加贝壳门头、珍珠顶饰和双侧伞座。[馆内](compare.html#underwater_restaurant)调整肋架、木地板、环形地毯和照明，新增四组临窗桌椅，重做珊瑚吊灯、餐盘、厨师、鲨鱼鳍招牌和上菜托盘。窗外增加珊瑚、礁石和沙底水光。观鱼问答期间临时隐藏餐厅家具，收卡恢复。

Chrome 桌面及 390×844 竖屏模拟分别检查五站、点餐上菜、鱼群问答和自由行走切换。自动问答、路线中心线采样避障、对比页、原型严格类型检查和两项资产检查通过。[临窗餐位](28-stage/window.jpg) · [儿童套餐](28-mobile-stage/kids-meal.jpg) · [鱼群特写](28-mobile-stage/fish.jpg)。馆内模型从 233,948 增至 768,324 字节。未测低端手机真机帧率。

```sh
node scripts/park/check-tour.mjs 28 survey,underwater_restaurant underwater_restaurant-garden compare
node scripts/park/check-tour.mjs 28-stage underwater_restaurant,fish
node scripts/park/check-tour.mjs 28-mobile-stage underwater_restaurant,fish
node scripts/park/check-tour.mjs 28-auto underwater_restaurant,fish
```
