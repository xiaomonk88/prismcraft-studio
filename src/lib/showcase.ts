/**
 * Homepage showcase images (static files in /public/showcase). All of them were generated with
 * this platform. To change the homepage pictures, replace the files and edit this list.
 */
export interface ShowcaseImage {
  key: string;
  src: string;
  width: number;
  height: number;
  /** Short label shown on the card */
  label: string;
  /** Which kind of scene it demonstrates */
  tag: string;
  alt: string;
}

export const SHOWCASE: Record<string, ShowcaseImage> = {
  serum: {
    key: "serum",
    src: "/showcase/serum.webp",
    width: 1097,
    height: 1200,
    label: "护肤精华 · 水波洞石台",
    tag: "电商主图",
    alt: "琥珀色精华瓶立在水中的洞石展台上，晨光与树影",
  },
  sneaker: {
    key: "sneaker",
    src: "/showcase/sneaker.webp",
    width: 1200,
    height: 800,
    label: "运动鞋 · 悬浮水花",
    tag: "电商主图",
    alt: "白绿配色跑鞋悬浮在空中，四周是凝固的水花",
  },
  food: {
    key: "food",
    src: "/showcase/food.webp",
    width: 1200,
    height: 800,
    label: "中式早餐 · 俯拍",
    tag: "餐饮美食",
    alt: "胡桃木桌上的小笼包、白粥和青瓷茶杯俯拍",
  },
  travel: {
    key: "travel",
    src: "/showcase/travel.webp",
    width: 1097,
    height: 1200,
    label: "云南高原湖 · 日出",
    tag: "旅游海报",
    alt: "日出时分的高原湖泊，湖面上一只木船，远处薄雾群山",
  },
  lifestyle: {
    key: "lifestyle",
    src: "/showcase/lifestyle.webp",
    width: 1097,
    height: 1200,
    label: "生活方式 · 封面留白",
    tag: "自媒体封面",
    alt: "拿铁、笔记本、干花和胶片相机的午后俯拍，上方留白",
  },
  brand3d: {
    key: "brand3d",
    src: "/showcase/brand3d.webp",
    width: 1200,
    height: 675,
    label: "3D 品牌视觉",
    tag: "UI 与品牌",
    alt: "薄荷绿、天空蓝和珍珠白的玻璃与陶土几何体悬浮",
  },
  interior: {
    key: "interior",
    src: "/showcase/interior.webp",
    width: 1200,
    height: 800,
    label: "日式极简客厅",
    tag: "家居空间",
    alt: "午后阳光下的日式极简客厅，亚麻沙发与原木",
  },
  fashion: {
    key: "fashion",
    src: "/showcase/fashion.webp",
    width: 896,
    height: 1200,
    label: "时装大片 · 逆光草地",
    tag: "人像时尚",
    alt: "身穿鼠尾草绿丝裙的女生走在金色草地中，逆光",
  },
  mugPackshot: {
    key: "mugPackshot",
    src: "/showcase/mug-packshot.webp",
    width: 1200,
    height: 800,
    label: "上传的白底商品图",
    tag: "原图",
    alt: "白底上的鼠尾草绿陶瓷咖啡杯",
  },
  mugScene: {
    key: "mugScene",
    src: "/showcase/mug-scene.webp",
    width: 1200,
    height: 800,
    label: "AI 生成的场景主图",
    tag: "生成结果",
    alt: "同一只陶瓷杯放在原木桌面上，旁边有干花和书",
  },
};

/** Gallery order (masonry). */
export const GALLERY_KEYS = ["serum", "sneaker", "travel", "food", "lifestyle", "brand3d", "fashion", "interior"];

/** Cover image per category id; unknown categories rotate through the gallery. */
export const CATEGORY_COVERS: Record<string, string> = {
  ecommerce: "sneaker",
  social: "lifestyle",
  "ui-brand": "brand3d",
  travel: "travel",
};
