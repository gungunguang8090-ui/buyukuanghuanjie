# 捕鱼狂欢节

**捕鱼狂欢节，狂欢不停歇！** 打开网页就能玩的捕鱼小游戏。原生 JavaScript 加 Canvas 2D，没有依赖，不用构建。

**免费在线试玩，不用下载：<https://buyukuanghuanjie.cn/>**

![游戏主视觉](img/hero.webp)

- 三片海域，各有一条鱼王，两分钟一局
- 三门炮台，三个技能：冰冻、锁定、灯笼雷
- 13 种普通鱼，捕到的会记进图鉴
- 手机和电脑都能玩，成绩只存在自己的浏览器里
- 免费，没有充值，金币只是分数，不能提现

## 本地运行

```bash
git clone https://github.com/gungunguang8090-ui/buyukuanghuanjie.git
cd buyukuanghuanjie
python3 -m http.server 8000
```

浏览器打开 `http://localhost:8000`。直接双击 `index.html` 不行，浏览器不允许这样加载模块脚本。

## 操作

| 操作 | 鼠标 / 触屏 | 键盘 |
|---|---|---|
| 瞄准 | 移动 | ← → |
| 开炮 | 按住连发 | 空格 |
| 换炮 | 点右下角 | 1 2 3 |
| 冰冻 / 锁定 / 灯笼雷 | 点左下角 | Q W E |
| 暂停 | 点「暂停」 | P |

## 改成你自己的

| 文件 | 内容 |
|---|---|
| `js/data.js` | 所有数值：鱼的血量、金币、游速，海域的鱼群，炮台，技能冷却，每局时长 |
| `js/game.js` | 游戏本体：鱼群、炮弹、碰撞、画面、声音 |
| `js/site.js` | 页面：选海域、按钮、结算、图鉴 |
| `img/` | 图片。鱼头朝右、背景透明；炮口朝上 |

加一种鱼：在 `FISH` 里加一行，把同名的 `.webp` 放进 `img/`，再写进某片海的 `pool`。

鱼的摆尾没有用序列帧：每条鱼只有一张图，绘制时切成竖条，越靠近尾巴上下摆得越多（`drawFish`）。

## 协议

代码用 [MIT](LICENSE)，随便用、随便改。`img/` 里的图片和「捕鱼狂欢节」名称不在 MIT 范围内，只供本项目使用；做自己的版本请换成自己的图。标题字体是[得意黑](https://github.com/atelier-anchor/smiley-sans)的子集，用 SIL OFL 1.1，见 `fonts/OFL.txt`。
