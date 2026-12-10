/* ============================================================
   内容数据 —— 改这一个文件就能换掉整站内容
   ============================================================
   ⚠️ 目前除分类名称和作品文件外，其余文字均为占位。
      空字符串 = 这一处不渲染，等你把内容填进来。

   PARTS   每个方向 = 一卷独立的胶片，各有各的画面
           id / no / title / en / note  ← 这一卷的抬头
           scroll: true  ← 这一卷做成"可滑动的卷轴窗口"
           items         ← 这一卷的每一格
           （左右顺序 = 数组顺序；要加方向就把整块拷过来改 id / no）
   CARTS   页脚一排彩色胶片盒
   ============================================================ */

/* ---------- 各卷胶片 ---------- */
const PARTS = [
  {
    id: 'aivideo',
    no: '01',
    title: 'AI 视频生成',
    en: 'AI VIDEO',
    note: '',
    scroll: true,          /* ← 只有这一卷是可滑动的卷轴窗口 */
    items: [
      {
        no: '01',
        title: '', titleEn: '', year: '', role: '', tool: '',
        ratio: 'wide',           /* wide = 16:9 横幅 / tall = 竖幅 */
        poster: 'posters/baseball-runway.jpg',
        src: 'videos/baseball-runway.mp4',
        desc: '', tags: []
      },
      {
        no: '02',
        title: '', titleEn: '', year: '', role: '', tool: '',
        ratio: 'wide',
        poster: 'posters/bedroom-dressing.jpg',
        src: 'videos/bedroom-dressing.mp4',
        desc: '', tags: []
      },
      {
        no: '03',
        title: '', titleEn: '', year: '', role: '', tool: '',
        ratio: 'tall',           /* 9:16 竖幅：整体显示，两侧留深色底 */
        poster: 'posters/pillow-fight-vertical.jpg',
        src: 'videos/pillow-fight-vertical.mp4',
        desc: '', tags: []
      },
      {
        no: '04',
        title: '', titleEn: '', year: '', role: '', tool: '',
        ratio: 'wide',
        poster: 'posters/ballet-studio.jpg',
        src: 'videos/ballet-studio.mp4',
        desc: '', tags: []
      },
      {
        no: '05',
        title: '', titleEn: '', year: '', role: '', tool: '',
        ratio: 'wide',
        poster: 'posters/fries-four-panel.jpg',
        src: 'videos/fries-four-panel.mp4',
        desc: '', tags: []
      },
      {
        no: '06',
        title: '', titleEn: '', year: '', role: '', tool: '',
        ratio: 'wide',
        poster: 'posters/lab-flask.jpg',
        src: 'videos/lab-flask.mp4',
        desc: '', tags: []
      }
    ]
  }
];

/* ---------- 页脚：彩色胶片盒 ---------- */
const CARTS = [
  { c: '#F2A93B', t: 'RESEARCH' }, { c: '#3FA34D', t: 'TREND' },
  { c: '#E8386D', t: 'REEL' },     { c: '#3C6FE0', t: 'VIDEO' },
  { c: '#2FA89B', t: 'BRAND' },    { c: '#8B5CF6', t: 'STILL' },
  { c: '#F2A93B', t: 'COLOR' },    { c: '#E8386D', t: 'AI' },
  { c: '#2FA89B', t: 'MOTION' },   { c: '#3FA34D', t: 'STYLE' },
  { c: '#3C6FE0', t: 'LOOKS' },    { c: '#8B5CF6', t: 'TEXTURE' },
  { c: '#F2A93B', t: 'LIGHT' },    { c: '#E8386D', t: 'PORTRAIT' },
  { c: '#2FA89B', t: 'FRAME' },    { c: '#3FA34D', t: 'REEL' }
];
