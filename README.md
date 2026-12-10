# Jingjing's Portfolio

个人影像作品集 —— **纯静态站点**：没有构建步骤、没有依赖包、没有后端、没有数据库。

**线上地址**
- GitHub Pages：https://jingjingw1427-cloud.github.io/jingjing-portfolio/
- 备用站点：https://kflhy7317chjf.space.mcode.cn/

## 目录结构

```
index.html        页面骨架（主页 → 作品 → 联系方式 三段式）
styles.css        全部样式
data.js           ★ 内容都在这里：作品标题/描述/标签、联系方式
app.js            交互逻辑（卷轴拖动、灯箱、声音、导航）
posters/          6 张视频封面
videos/           6 支视频原片
打开作品集.command  macOS 双击即可本地预览（需要 python3）
GUIDE.md          改内容的说明书
```

## 怎么改内容

只改 `data.js` 一个文件就能换掉整站文字：

```js
const PARTS = [
  {
    id: 'aivideo',
    no: '01',
    title: 'AI 视频生成',
    items: [
      { no: '01', title: '作品标题', desc: '作品说明', tags: ['标签'],
        poster: 'posters/xxx.jpg', src: 'videos/xxx.mp4', ratio: 'wide' }
    ]
  }
];

const CONTACT = { email: '...', wechat: '...', phone: '...' };
```

规则：**空字符串 = 那一处不渲染**（不显示虚线占位框）。

改完 `styles.css` / `app.js` / `data.js` 后，务必递增 `index.html` 里的版本号
（`?v=20261210-7`），否则浏览器会吃 CDN 的旧缓存。

## 本地预览

```bash
python3 -m http.server 8956 --bind 127.0.0.1
# 然后打开 http://127.0.0.1:8956/
```

## 部署

推到 `main` 分支即由 GitHub Pages 自动发布。
