# 欢乐天地 V2 · 发布验收

[拖动查看 15 组同机位对照](../compare.html) · [总计划](../../V2-PLAN.md) · [运行基线](../01/README.md) · [导览测试](../02/README.md)

## 场景改造

| 轮次 | 实现与边界 | 验收证据 |
|---|---|---|
| 03 光影 | 调整日光方向、阴影偏移、半球光和地面遮蔽，保留白天、夕阳、夜晚三档 | [雪峰改前](../before/polar_world.jpg) / [改后](../03/polar_world.jpg) · [缆车站](../03/cable_west.jpg) |
| 04 中轴 | 用片元到湖心的椭圆距离计算水深色带，添加岸线浪花和瀑布落水泡沫。沿用 12 秒时钟，在尾声让湖面光环向中心收拢，呼应珍珠和主喷泉 | [入口视线](axis.jpg) · [点亮珍珠](pearl-high.jpg) · [四站巡游](night.json) |
| 05 儿童区 | 在原有道路下铺设三块相接的彩色场地，增加矮花境与星形、水滴、赛车格纹门头，保留赛道和喷水装置 | [改前](../before/kids.jpg) / [改后](kids.jpg) · [近景](../05/cheer_playland.jpg) |
| 06 主街 | 依照 12 间商店的主题和墙面位置布置橱窗。步行场景保留滑门和货架，补充窗台花箱。主轴两侧设座椅与盆栽 | [街景](avenue.jpg) · [橱窗](market.jpg) · [入口车站](gate.jpg) |
| 07 西区 | 滨岸灰岩向雪盖过渡，漂流南侧增加阔叶植物，猫咪梦乡附近补樱花。根据实际曲线留出行车与镜头空间 | [滨岸](coast.jpg) · [天鹅船](west.jpg) · [樱花林](grove.jpg) |
| 08 东区与山脊 | 牧场林缘和树屋下种植草丛与蕨类。依据过山车路线筛选岩石位置。山脊增加低层薄雾 | [林缘](east.jpg) · [岩壁](../08/jungle_coaster.jpg) · [山脊](ridge.jpg) |
| 09 夜游 | 主街两侧嵌入暖色灯带，樱花林与树屋附近布置萤火虫。减少动态效果时萤火虫停止漂移，潮汐灯光秀不触发 | [夜游全景](night.jpg) · [主街](avenue-night.jpg) · [萤火虫](grove-night.jpg) |

## 回归范围

在 macOS 无头 Chrome 159.0.8154.113 中运行。手机指 390×844 模拟视口，部分用例启用触控，并非手机真机。桌面基准为 1440×900。同机位对照另用 1200×760 高画质，隐藏 UI。动态设施未锁定到相同帧。

- [桌面中文](1440-zh.json)、[桌面英文](1440-en.json)、[手机中文](390-zh.json)、[手机英文](390-en.json) 各 37 个点位。每个点位从导览聚焦并进入、退出两次，共 296 次。判据沿用基线，覆盖启动和重入，不代表逐一玩完全部项目。[搜索与避让](navigation.json) 覆盖全名首条匹配、放大、切换语言、搜索亲子服务中心、双击入口。
- [列车记录](stations.json) 覆盖 8 站停车、下车目的地、重上车和下一站。V2-06 仍能复现[四类旧命中](../02/clearance.json)。其中樱花湖畔的命中来自飘落花瓣，绿化命中来自樱花树冠，极地步道命中来自山脚。V2-07 调整花瓣摆幅、植树间距和岩壁下缘，未改轨、未改测量阈值。西区、东区和最终版本的 rail 均返回[空命中](clearance.json)。检查包含 3200 个轨道断面、车顶视角及步道采样，未穷举所有动画时刻。
- 图鉴测试覆盖旧进度迁移、复习、掌握、[极地徽章](award.jpg)、[海洋徽章](ocean-award.jpg)和[刷新后保留](progress.jpg)。观察题抽测企鹅、北极熊、海豹、鱼群与水母。三轮重复访问五个场馆，垃圾回收后[未发现被保留的场馆实例](reentry.json)。
- [生产入口实测](release.json) 使用多页面预览，避免 SPA 回退掩盖缺失文件。首页与备用园区页各有 37 项，旧版有 24 项，[旧图鉴](atlas-legacy.jpg)独立挂载。检查三个天鹅船模型的位置随时间变化，并解码全部 15 对对照图。
- [画质分档](night.json) 实测高、中、低档主喷泉水滴为 3136、2352、1568 个，萤火虫为 160、88、48 个。玻璃反射立方体单面宽度分别为 128、64 像素和关闭。三档均验证日夜切换、巡游四站、点亮珍珠、喷泉尾声和退出。

## 性能复测

下表单位为毫秒。生产预览、中文、低画质、像素比 1，每种尺寸独立打开三个浏览器上下文。可交互时间从导航开始到场景就绪且遮罩允许点击。其余列先取每轮 requestAnimationFrame 间隔的 P95，再取三轮中位数。旋转和喷泉各采集 90 帧，列车按每帧最多 20 个 50 毫秒步长加速，覆盖 8 站并回到首站。不可将结果当作实机全程帧率。

| 视口 | 版本 | 首次可交互 | 旋转 | 加速环园 | 喷泉 |
|---|---|---:|---:|---:|---:|
| 1440×900 | [V2-01](../01/performance.json) | 1102 | 16.7 | 16.8 | 16.8 |
| 1440×900 | [V2-09 最终构建](parallel/performance.json) | 1044 | 16.7 | 16.8 | 16.7 |
| 390×844 | [V2-01](../01/performance.json) | 1111 | 16.7 | 16.8 | 16.7 |
| 390×844 | [V2-09 最终构建](parallel/performance.json) | 1074 | 16.7 | 16.7 | 16.8 |

验收时先测了[原单入口构建](performance.json)，随后发现其未生成备用园区页和旧图鉴。补齐后，[多页初测](production/performance.json)的两组可交互中位数为 1430 和 1396，超过基线 10%。[第一次优化](final/performance.json)并行请求树木资源并等首帧绘制后解除遮罩，测得 1284 和 1336。追踪请求发现各场馆预览仍需等待园区主模型解码。最终将独立模型并行下载，挂载时才等待园区，并减少小尺寸铺装装饰的几何细分。最终各项均在排查线内。

## 构建和复测

从仓库根目录运行以下命令。生产文件位于 dist，按相对路径提供静态服务。构建包含旧动物图鉴引用的模型、照片及配音，整个目录约 817 MiB。园区首页不会一次加载全部图鉴资产。Vite 仍提示主场景和 Three.js 分块压缩前超过 500 kB。未上传到外部托管。

```sh
pnpm typecheck
pnpm build
node scripts/park/check-language.mjs
node scripts/park/check-v2-release.mjs
node scripts/park/check-v2-night.mjs
node scripts/park/check-v2-baseline.mjs latest --production
node scripts/park/check-v2-navigation.mjs latest
node scripts/park/check-v2-stations.mjs latest
node scripts/park/check-v2-performance.mjs latest
```

其他专项脚本均在 scripts/park 下。按区域运行 check-fountain、stream、show-audio、kart、interiors、avenue、rail、lighthouse、rafting、kitty、wheel、treehouse、tree-walk、cable、descent、balloon、ridge、elevation、train、sound、touch、tour、walk-previews 和 reentry。tour 分别使用 park all 和 progress 两组参数。

尚未覆盖 iOS Safari、Android Chrome 真机，弱网下载、持续运行温升、耗电与触控手感仍需在实际设备上验证。
