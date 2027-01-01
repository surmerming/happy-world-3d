# 欢乐天地 V2-28 至 V2-35 续作交接

> 此处保留接续前的工作记录。下列待办已经复测，最新结果以[第四阶段验收](README.md)为准。

用户要求按完整优化建议从 V2-28 做到完成，中途不用停下询问。本次按用户要求压缩上下文、转到同项目新对话继续。原稿在 docs/park-3d/v2/10/brief.md，第四阶段计划在 docs/park-3d/V2-PLAN.md 末尾，上轮验收在 docs/park-3d/v2/20/README.md。已有大量未提交改动，保留本地工作，勿重置或覆盖旧版验收。中文回复。

## 当前实现

项目使用 pnpm、TypeScript、Three.js、Vite，主要源码在 prototype/park-3d。V2-28 到 34 均已写入工作区，V2-35 验收进行中。world/realm/river.ts 与 watershed.ts 处理简化守恒模型、支流和天鹅船，terrain-walk.ts 处理路外行走，voyage.ts 在同一地下空间按需保留五站并通过灯光隧道转场。app/expedition.ts 串联模式与漫步返回。interiors/walk/shops.ts、shop-scene.ts、index.ts 和 world/promenade/storefronts.ts 有 12 店陈列及店章。world/realm/neighbours.ts、canyon.ts、life.ts 增加动物、龙口、骨架、瀑布、水花。app/festivals.ts 和 styles/expedition.css 有 12 月找物故事。最新 pnpm typecheck 通过，check-avenue.mjs 已通过 12 家商铺和盖章，早期 check-realms 与铁路检查无碰撞命中，后续改过码头与隧道，需复测。

## 优先修复

1. 已发现天鹅船穿过树冠和湿地鸟舍、地面道路及铁路。看 docs/park-3d/v2/28/creek-0.jpg 到 creek-4.jpg。scripts/park/probe-river.mjs 是定位遮挡用的临时探针，已修正 ray.camera=w.camera，尚未重新运行。优先调支流中心线、清理河道障碍与处理过桥净空，避免遮住船。河道与船共用 reaches。码头与自动海岛背景已加。检查水量、操控、路外落脚和进出秘境的相机与位置。
2. node scripts/park/check-trails.mjs 上次在节庆误点断言失败，已加初始位置、鼠标悬停暂停和等待布局，待重跑。检查错选、12 月实际点击和存档。查看生成的 view-* 动物和过山车截图，修正穿模遮挡。脚本会输出 trails.json。浏览器命令需要时走正常沙箱审批。不要假定旧服务仍在线。
3. 测试脚本在 scripts/park。运行 pnpm build、node scripts/park/check-trails.mjs、PARK_STAGE=28 node scripts/park/check-realms.mjs、PARK_STAGE=28 node scripts/park/check-crossing.mjs（同端口顺序执行）、node scripts/park/check-rail.mjs v2/28/rail、node scripts/park/check-avenue.mjs、node scripts/park/check-v2-baseline.mjs 28/full --production 等。check-crossing 已适配从秘境回到漫步后再退出。避免让不同脚本的同名截图互相覆盖。检查移动布局、性能和中英文。整理新增代码格式，更新 docs/park-3d/v2/28/README.md、计划顶部当前版及根 README。若更新 compare.html 要先生成 28/views 并同步 check-v2-release.mjs。最终核对本地试玩服务和链接，清楚说明实测范围及尚存限制。
