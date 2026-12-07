# Mabel 和 Noodle · Customized Pet Tag

为 petbe.shop 制作的纸艺风作品，同一个网址，两种玩法：

- **`/` 纸绘本**：6 页立体翻页绘本（three.js），讲 Mabel 给布偶猫 Noodle 订制宠物牌的故事。
- **`/play/` 小游戏**：Godot 4.7 制作的《Noodle 离家出走》。WASD / 方向键走路，空格打开手机看 Pet Tag 定位，把 Noodle 找回来。手机上用左下方拖动走路，点右下角“手机”按钮看定位，横竖屏都能玩。

两页右上角的按钮可以互相切换。

## 目录
- `index.html`, `scene.js`, `harness.js`, `lib/` — 绘本
- `cutouts/` — 角色与道具素材（Codex / gpt-image 绘制）
- `godot/` — 游戏工程源码（用 Godot 4.7 打开 `project.godot`）
- `play/` — 游戏的 Web 导出（Godot → Export → Web，单线程版）
- `godot/fonts/` — 站酷快乐体子集（SIL OFL 1.1，见 `OFL.txt`）

## 本地预览
```
python -m http.server 8731
```
打开 http://localhost:8731
