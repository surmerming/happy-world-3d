# 欢乐天地 HAPPY WORLD · 3D 导览

浏览器里的儿童动物乐园 3D 导览图：自由逛园区、坐小火车穿园、进馆近距离观察真实动物。

项目使用 pnpm 11、TypeScript 严格模式、Three.js 和 Vite。运行时只需要浏览器和静态文件，不需要应用服务器、数据库、密钥或自建 API。

[V2-49 至 V2-56 中央湖水体与光影](docs/park-3d/v2/49/README.md) · [V2-46 至 V2-48 分类导览与八区预览](docs/park-3d/v2/46/README.md) · [V2 迭代计划](docs/park-3d/V2-PLAN.md) · [15 组园区改造对照](docs/park-3d/v2/compare.html) · [V2-36 至 V2-45 试玩及复测方法](docs/park-3d/v2/36/README.md)

点击设施卡里的「步行导航」，可从主街沿步道自动走到设施附近。在摄影模式内切换时段，打开九宫格构图。

从首页打开「探索乐园」，可乘天鹅船从两条支流前往外湾、在自由漫步中进入五站秘境，或选择月份体验节庆故事。进入大门的中心大街可收集 12 枚店章。

## 页面入口

- `/`（index.html）：**3D 导览主站**，欢乐天地园区、设施内部、小火车与讲解都在这里。
- `/atlas.html`：早期的双语动物图鉴（React + Three.js），保留可访问，但不再是首页。
- `/prototype/park-3d.html`：3D 导览的另一个入口，与首页内容一致；校验脚本和 `docs/park-3d/PLAN.md` 仍按这个路径运行。

## 开发与验证

使用 Node.js 24 LTS 或本项目已测试的 Node.js 26，安装 package.json 指定的 pnpm 版本。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

- `pnpm typecheck` 执行类型检查。
- `pnpm build` 检查类型后生成包含三个 HTML 入口的 dist。旧图鉴的独立模型也在发布目录中，整包约 817 MiB。
- `pnpm preview` 在本地预览 dist。

类型检查覆盖 3D 导览主入口及其依赖、双语图鉴和 Vite 配置。

园区回归脚本在 scripts/park，自带 vite 服务并驱动本机 Chrome，用法按轮次传参，例如 `node scripts/park/check-tour.mjs 11`。各脚本覆盖导览、内部场景、轨道、声音、触控和表演音频，可单独执行：`check-interiors.mjs`、`check-rail.mjs`、`check-belugas.mjs`、`check-garden.mjs`、`check-sound.mjs`、`check-touch.mjs`、`check-show-audio.mjs`。

## 目录

- prototype/park-3d —— 3D 导览全部源码。`main.ts` 是入口，`app/` 是页头、图例、详情卡、图鉴、乘车 HUD 等界面，`world/` 是园区外围场景、水景、植被、小火车与镜头，`interiors/` 是各设施的内部场景、自由行走与讲解点，`assets/` 是配置、GLB、讲解与导览音频，`styles/` 按模块拆分的样式。
- prototype/park-3d/assets/facilities.json —— 基础配置，含园区中英文名、24 个设施、讲解点、轨道站点、内部场景 GLB 与音轨。默认版由 main.ts 增补至 37 个点位，`?v=1` 保留 24 个。页头标题、副标题和浏览器标签都从 `park` 字段读取，改名只需改这里。
- src —— 早期双语图鉴（React 界面、`map.ts` 展馆视图、`habitats/` 三维生活场景、`catalog.ts` 词条、`audio/` 预生成语音）。其中 `src/models` 的 GLB 仍被 3D 导览的白鲸等模型引用，不要删除。
- scripts —— 建模与音频流水线（`scripts/park` 为园区 Python 建模脚本，`scripts/*.py` 为动物模型与语音脚本）。
- docs/park-3d —— 迭代计划 `PLAN.md`、场馆改造对比页，以及按轮次归档的验证截图。
- art —— 建模源文件与预览图，不参与网页部署。

## 静态部署

把 dist 中的内容上传到静态托管目录，用 HTTP 或 HTTPS 访问 index.html。资源使用相对路径，可部署到子目录。无需在生产环境运行 Node.js。语音使用随包发布的 mp3，任何设备音色和音量一致，不依赖联网或本机 TTS 服务。

主站和原型页默认使用中文。点击地图顶栏的 **EN / 中文** 会重新加载园区，并在浏览器保存选择。也可用 `?lang=en` 或 `?lang=zh` 临时指定语言。讲解、观察题与解析共用当前语言，图鉴进度与静音设置跨语言保留。

`pnpm build` 会将园区资源复制到 dist。运行 `node scripts/park/check-language.mjs` 可在本机 Chrome 验证构建产物的语言切换及音频播放。

## 素材与模型

图鉴与导览共用一套写实模型。河马、亚洲象、大熊猫、巨嘴鸟和鲸鲨的模型原件位于 `public/assets/images`，运行 `node scripts/prepare-models.mjs` 批量生成 `src/models/*-web.glb`，保留原始材质和贴图。非洲狮、白犀牛和帝企鹅使用独立脚本生成：

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python scripts/build-lion.py
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python scripts/build-emperor-penguin.py
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python scripts/build-white-rhino.py
```

三个脚本共用 `scripts/project-animal.py`，使用 Blender 细分 `src/models` 中的原始网格并把 PNG 原图投影到可见表面。网页仅加载导出的 `*-web.glb`。其余动物走 `python3 scripts/build-missing.py` 的自动对齐流程，可用 `BLENDER` 环境变量指定可执行文件。

园区模型（外围地形、建筑、设施内部、写实鸟类等）由 `scripts/park` 下的 Blender 脚本生成，输出到 `prototype/park-3d/assets`，其中 `pack-wildlife.mjs` 负责把贴图原型简化并打包到 `assets/wildlife`。

### 草原乐园

萌宠牧场站的 `alternate` 指向独立场馆 `savanna`，两馆共用原轨道和站台。草原外景位于牧场东侧、车站出口对面，占地约 23 × 28 米。运行 `node scripts/park/build-savanna.mjs` 重建草原乐园。两馆的全景和内景共用各自的场景模型与动物配置，全景省略草原远山背景。动物位置、大小和双语问答在 `interiors/walk/resident-data.ts` 中。仅更新本馆配音可运行 `~/AI/Qwen3-TTS/.venv/bin/python scripts/park/qwen-voice.py --savanna --publish`。

### 中英文儿童配音

主站使用本机 Qwen3-TTS 1.7B Base 离线配音。中英文都由小女孩讲解和解析、小男孩提问。两种音色使用 VoiceDesign 生成的合成样音，保存在 `docs/park-3d/voice-preview/{girl,boy}.wav`。讲解和提问先读名称，留出停顿，再读正文。后处理用 Rubber Band 保持音高，用 FFmpeg 统一音量。英文稿在 `prototype/park-3d/locale/{stops,questions}.json`，中文取自 `assets/facilities.json`、`main.ts` 和 `interiors/walk/lessons-zh.ts`。

在装有模型、Node.js、Rubber Band、ffmpeg 和 ffprobe 的 Apple Silicon Mac 上运行以下命令。第一步在系统临时目录缓存 WAV，可中断续跑。第二步更新两个语言的 MP3 和时长索引。

```sh
~/AI/Qwen3-TTS/.venv/bin/python scripts/park/qwen-voice.py
~/AI/Qwen3-TTS/.venv/bin/python scripts/park/qwen-voice.py --publish
```

早期图鉴语音沿用 `scripts/narrate.py` 与 `scripts/normalize-pace.py`。

## 仓库体积

建模源文件 `art/*.blend` 和 `public/assets/images` 下的 PNG 母图、GLB 原件不纳入版本库（见 .gitignore），需要时可用上面的脚本重新导出；其余代码、园区资产、图鉴 WebP 与预生成音频都在仓库里。

## 内容说明

动物按真实比例、物种特征和运动方式呈现，环境追求动画电影的圆润造型与明亮配色。讲解内容来自公开科普资料，包括[圣迭戈动物园](https://animals.sandiegozoo.org/animals/takin)、[蒙特雷湾水族馆](https://www.montereybayaquarium.org/animals-the-ocean/animals-a-to-z/garden-eels) 与 [NOAA 白鲸科普](https://www.fisheries.noaa.gov/species/beluga-whale/science)。发布前请复核素材许可与动物特征。
