# 烛阴·昼夜行 / Zhulong: Day-Night Run

一款用 [Game-Anything](https://github.com/HKUDS/Game-Anything) 的 **Guided 引导创作**模式制作的东方修仙风贪吃蛇：钟山符阵盘上的灵蛇烛阴，吞昼灵睁眼入昼、吞夜灵闭眼入夜，操控两列随时辰翻转的门墙，吞满 18 颗灵气化神飞升。

A xianxia-flavoured grid snake made with Game-Anything's Guided mode: eat day orbs to open your eyes for day, night orbs to close them for night, and bend two rune walls whose halves turn solid or misty with the hour.

## 直接游玩 / Play now

- 单文件离线版（当前构建，已在中英文各试跑首步/结算/重开）：双击 `qa/sessions/classroom-gJCTLb/student.html`（简体中文/English 可切换，无需网络）。
- 或在本工作区运行 `npx --no-install ga serve snake`，打开终端打印的地址，加 `?lang=zh-CN` / `?lang=en` 切换语言，`?seed=N` 固定灵珠位置。

## 玩法 / How to play

- 19×13 符阵盘；点「开始」后灵蛇先在岔口停驻，按方向键 / WASD 或屏幕方向按钮起步，之后才按节拍自动前进。屏幕方向键始终显示四个方向（当前不可掉头的反向键以虚线标出并给出提示），中央的「直行」保持朝向走一格。**P / Esc** 暂停，R 在暂停或结算后重开。
- 盘面同时悬着 **昼灵（日纹金珠）** 与 **夜灵（月纹银珠）**：吃昼灵 → 睁眼入昼，**阳障实、阴障虚**；吃夜灵 → 闭眼入夜，**阴障实、阳障虚**。
- 两列门墙 x=6（上阳下阴）与 x=13（上阴下阳），随境界逐段显现。只有被当前时辰虚化的半墙可穿过；站在虚化门前却转向绕开、或撞上当前时辰实化的门，都是「视为昼，瞑为夜」的误解。
- 盘面右侧的「此刻」图例和每列门墙旁的中英文标牌直接写出此时哪类门「虚 · 可穿过」、哪类门「实 · 挡路」；顶部时辰栏也同步显示「可过：阴障 / 阳障」。
- 每吞一颗灵珠蛇身加长、灵气 +1；每突破一重境界速度提一档并多显一段门墙。撞阵壁、撞当前实化的门或咬到自己即结束，结算写明原因；失败处会标出朱砂叉。
- 吞满 18 颗灵气即飞升；本地记录**最高灵气**与**最快飞升步数**。

## 美术 / Art

数字绢本水墨 + 朱砂鎏金符箓：人面蛇身烛阴（昼睁眼、夜闭眼，随境界长角生鳞起光环），石青符阵盘、四角石灯与紫雾云海；全部由项目自有 Canvas 绘制脚本按 `design/art-bible.json` 生成，音效由 Web Audio 代码合成。

## 目录 / Layout

- `game/` — 浏览器可玩包（`rules.js` 纯规则、`main.js` 视图与音频、`i18n/` 中英文本、`assets/gen/keyart.png` 主视觉）
- `design/` — 需求、概念、美术圣经、动效计划、规则来源与验收记录
- `requirements.json` — 冻结的需求契约（《山海经·海外北经》等规则来源）
- `qa/sessions/classroom-eaGJjk/` — 全班离线单文件与导出回执
- `agents/informed.mjs` — 参考策略（BFS 安全觅食）

## 验收状态 / Status

- Guided 步骤 1–6 完成（需求契约、三方案与独立评审、方案选择、美术指南、模板接入、画风确认 approve）。
- 当前构建（`sha256:d7ade9f0…`）快速校验 12 项全部 PASS（launch、render、input、controls、onboarding、readability、ux、outcome、difficulty、groundTruth、i18n、copy），含 outcome（informed 92% / random 0% / idle 0%，胜局中位数 ~517 步）、difficulty（ρ=1.00）、groundTruth（规则案例 + 误解对照）。
- 独立构建评审 15/16，真实决策 2/2（`design/slice-scores.json`，reviewer slice-r4）；当前 `ga shots` 与 `ga shots --art` 的 zh-CN / en 首步、成功与失败帧同步更新。
- 本轮修复：点开始后灵蛇停驻，按第一次方向输入才起步；节拍放缓为 2.6s→1.8s（逐级加速），给读盘与输入留出时间；四个屏幕方向键常显（不可掉头的反向键虚线标注），中央新增「直行」；P / Esc 均可暂停。盘面右侧「此刻」图例、门墙旁标牌与顶部时辰栏共同写明当前可穿过的门类。
- 已为当前构建重新导出单文件离线版（`qa/sessions/classroom-gJCTLb/student.html`），zh-CN / en 的首步、结算与重开试跑通过。
- **尚未完成**：独立盲玩体验（experience）尚未通过——历轮盲玩在自动驾驶的输入延迟与节拍上反复失手，未取得「一胜一负 + 同态两分支 + 真实重试」回执；随后才能进行 greybox 主人试玩确认、完整 `ga verify` 与发布。`qa/audio-route.json` 也尚未落地。

## License

MIT，见 `LICENSE`。
