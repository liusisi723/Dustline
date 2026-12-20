# 余烬撤离 · EMBER ZONE

一款原创的单人 3D 浏览器生存射击游戏。你进入一座废弃货运站：在安全区边界收缩前，利用集装箱和仓库掩护，摧毁 10 台巡逻无人机。击毁无人机会补充生命值和备用弹药。没有联网对战，不用安装插件或注册。

## 本地游玩

在项目根目录运行 `python -m http.server 8000`，打开 <http://localhost:8000/>，点击「开始行动」。需要支持 WebGL 2 的浏览器；请勿直接用 `file://` 打开（浏览器会限制 ES 模块）。渲染依赖已内置，无需连接第三方 CDN。

| 平台 | 操作 |
| --- | --- |
| 电脑 | WASD／方向键移动；鼠标瞄准，左键或空格开火；R 换弹；按住 Shift 冲刺；Esc 暂停 |
| 触屏 | 左侧摇杆移动，右侧空白区划动瞄准；按住「开火」连发，轻按「换弹」，按住「冲刺」加速；右上角暂停。竖屏和横屏都可以游玩 |

小地图上的白色箭头代表你，橙点代表仍在场的无人机，蓝线代表安全区。收缩时会出现状态提示。桌面浏览器如果禁用鼠标指针锁定，可在游戏画面按住鼠标左键拖动转向。

## 发布到 GitHub Pages

1. 将项目提交到目标仓库的 `main` 或 `master` 分支；不要上传 `.tools`。
2. 在仓库 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。
3. 推送后，或在 Actions 中手动运行 **Deploy Ember Zone to GitHub Pages**。成功后，请在部署记录中打开实际 URL（项目站点通常为 `https://<账号>.github.io/<仓库>/`）。

工作流先运行玩法测试，再发布网页和本地 Three.js 依赖；使用相对路径，兼容仓库子路径。现有 Pages 站点若用于其他内容，不要用本项目工作流覆盖。

## 验证与依赖

- 规则测试：`node --test tests/rules.test.mjs`（Node.js 22 推荐）。
- 浏览器冒烟测试：先启动本地静态服务器，安装 `playwright-core`，设置 `TEST_URL` 和 `EDGE_PATH` 后执行 `node tests/browser.cjs`；也可传入 `CHROMIUM_ENDPOINT` 使用独立测试浏览器。
- 以 HTML、CSS、JavaScript ES 模块编写，3D 场景和模型均由代码生成。Three.js r169 随项目附带，适用 `vendor/LICENSE` 中的 MIT 许可证。
