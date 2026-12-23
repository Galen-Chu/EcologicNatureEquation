import { defineConfig } from 'vite';
import { fileURLToPath, URL } from 'node:url';

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

// 每款遊戲一個進入點（docs/04 §2）：新增遊戲時在 input 加一行
// PAGES=1 時掛在 /EcologicNatureEquation/ 前綴下（GitHub Pages 專案網址）
export default defineConfig({
  base: process.env.PAGES === '1' ? '/EcologicNatureEquation/' : '/',
  build: {
    rollupOptions: {
      input: {
        index: r('index.html'),
        juzhen: r('pages/juzhen.html'),
        wujin: r('pages/wujin.html'),
        xingzhen: r('pages/xingzhen.html'),
        huanzhen: r('pages/huanzhen.html'),
        daoliu: r('pages/daoliu.html'),
        xianji: r('pages/xianji.html'),
        pingheng: r('pages/pingheng.html'),
        oula: r('pages/oula.html'),
        shuilu: r('pages/shuilu.html'),
        pindi: r('pages/pindi.html'),
        cunluo: r('pages/cunluo.html'),
        yinshui: r('pages/yinshui.html'),
        fanpai: r('pages/fanpai.html'),
        hecheng: r('pages/hecheng.html'),
        heliu: r('pages/heliu.html'),
        xunhuo: r('pages/xunhuo.html'),
        fuyu: r('pages/fuyu.html'),
        shuzhi: r('pages/shuzhi.html'),
        tuishi: r('pages/tuishi.html'),
        zhuanpan: r('pages/zhuanpan.html'),
      },
    },
  },
});
