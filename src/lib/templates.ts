import type { IndustryPreset } from "@/types/studio";

export const BUILTIN_PRESETS: IndustryPreset[] = [
  // ==================== 电商视觉 ====================
  {
    id: "ecom-hero-scene",
    industry: "ecommerce",
    name: "商品场景主图",
    description: "突出商品质感与使用场景，适用于淘宝、京东、独立站详情页",
    defaultAspectRatio: "1:1",
    defaultStyleId: "commercial-photo",
    defaultQuality: "hd",
    fields: [
      {
        key: "product",
        label: "商品名称与外观",
        type: "text",
        placeholder: "例：磨砂琥珀玻璃瓶装精华液，配金色滴管",
        required: true,
      },
      {
        key: "scene",
        label: "摆放场景 / 道具",
        type: "select",
        defaultValue: "warm travertine marble podium with subtle water ripples and botanical shadow",
        options: [
          {
            label: "洞石大理石展台 + 光影树影",
            value: "warm travertine marble podium with subtle water ripples and botanical shadow",
          },
          {
            label: "极简几何石膏台 + 柔和渐变背景",
            value: "minimalist geometric plaster pedestal with soft pastel gradient backdrop",
          },
          {
            label: "温馨原木桌面 + 日系家居氛围",
            value: "natural oak wooden table in a sunlit cozy modern living room",
          },
          {
            label: "科技感深色岩板 + 金属反光台面",
            value: "sleek dark slate stone surface with subtle metallic reflections",
          },
          {
            label: "户外自然绿植 + 清晨露珠",
            value: "outdoor natural moss stone surrounded by fresh green leaves and morning dew",
          },
        ],
      },
      {
        key: "lighting",
        label: "打光氛围",
        type: "select",
        defaultValue: "soft golden morning sunlight with crisp specular highlights",
        options: [
          { label: "自然晨光 + 柔和长影", value: "soft golden morning sunlight with crisp specular highlights" },
          { label: "专业影棚柔光箱（均匀通透）", value: "professional studio softbox lighting, clean highlights" },
          { label: "高级暗调轮廓光（奢华感）", value: "dramatic moody rim lighting, luxury dark key studio light" },
          { label: "清透冷调高光（科技/护肤）", value: "bright cool airy high-key studio lighting" },
        ],
      },
      {
        key: "angle",
        label: "拍摄视角",
        type: "select",
        defaultValue: "eye-level hero shot with shallow depth of field",
        options: [
          { label: "平视英雄视角（主图首选）", value: "eye-level hero shot with shallow depth of field" },
          { label: "45° 俯拍（展示立体结构）", value: "45-degree three-quarter studio angle" },
          { label: "微距特写（强调细节材质）", value: "macro close-up highlighting material craftsmanship" },
          { label: "90° 平铺俯拍（Flatlay）", value: "top-down flatlay editorial composition" },
        ],
      },
      {
        key: "extra",
        label: "补充细节（可选）",
        type: "text",
        placeholder: "例：画面右侧留白方便放卖点文案，不要出现文字",
      },
    ],
    promptTemplate:
      "Commercial e-commerce product photography of {{product}}, placed on {{scene}}. {{lighting}}, {{angle}}, clean uncluttered background, no text or watermark. {{extra}}",
  },
  {
    id: "ecom-packshot",
    industry: "ecommerce",
    name: "极简白底 / 纯色棚拍",
    description: "干净无干扰的商品白底图或纯色底图，方便直接抠图上架",
    defaultAspectRatio: "1:1",
    defaultStyleId: "commercial-photo",
    defaultQuality: "hd",
    fields: [
      {
        key: "product",
        label: "商品主体描述",
        type: "text",
        placeholder: "例：白色无线降噪头戴式耳机，香槟金金属转轴",
        required: true,
      },
      {
        key: "backdrop",
        label: "背景底色",
        type: "select",
        defaultValue: "pure seamless #FFFFFF white cyclorama background",
        options: [
          { label: "纯白无影棚底（#FFFFFF）", value: "pure seamless #FFFFFF white cyclorama background" },
          { label: "高级浅灰棚底（#F3F4F6）", value: "clean light neutral gray studio backdrop" },
          { label: "暖米白质感棚底", value: "soft warm off-white seamless paper backdrop" },
          { label: "纯黑高级暗调棚底", value: "pure matte black studio backdrop with subtle rim light" },
        ],
      },
      {
        key: "shadow",
        label: "阴影处理",
        type: "select",
        defaultValue: "soft natural contact shadow underneath",
        options: [
          { label: "自然柔和接触阴影", value: "soft natural contact shadow underneath" },
          { label: "极轻悬浮阴影", value: "very subtle floating drop shadow" },
          { label: "镜面微倒影", value: "clean glossy reflection on the floor surface" },
        ],
      },
      {
        key: "extra",
        label: "角度与细节要求",
        type: "text",
        placeholder: "例：居中构图，四周保留 15% 边距，高清晰度无文字",
      },
    ],
    promptTemplate:
      "Clean e-commerce packshot studio photo of {{product}}, centered composition with balanced margins, isolated on {{backdrop}}, {{shadow}}, crisp product edges, accurate true-to-life colors, no text, no watermark. {{extra}}",
  },
  {
    id: "ecom-banner",
    industry: "ecommerce",
    name: "大促 Banner 背景图",
    description: "自带文案留白区域的电商首页横幅与活动视觉底图",
    defaultAspectRatio: "16:9",
    defaultStyleId: "3d-c4d",
    defaultQuality: "hd",
    fields: [
      {
        key: "theme",
        label: "活动/品类主题",
        type: "text",
        placeholder: "例：春季焕新美妆护肤节、双11数码狂欢",
        required: true,
      },
      {
        key: "palette",
        label: "主色调",
        type: "select",
        defaultValue: "fresh spring pastel pink, ivory white and champagne gold",
        options: [
          { label: "春日粉金（美妆/女性）", value: "fresh spring pastel pink, ivory white and champagne gold" },
          { label: "大促炽热红金（双11/年货）", value: "festive crimson red and metallic gold" },
          { label: "清爽科技蓝紫（3C/数码）", value: "sleek electric blue, deep navy and silver" },
          { label: "高级森系绿白（食品/健康）", value: "fresh botanical sage green and warm cream" },
        ],
      },
      {
        key: "negativeSpace",
        label: "文案留白区域",
        type: "select",
        defaultValue: "generous clean negative space on the left half for headline typography",
        options: [
          { label: "左侧大面积留白（放主标题）", value: "generous clean negative space on the left half for headline typography" },
          { label: "右侧大面积留白", value: "generous clean negative space on the right half for headline typography" },
          { label: "居中留白，四周装饰元素", value: "clean open center area framed by decorative elements around the edges" },
        ],
      },
      {
        key: "extra",
        label: "装饰元素补充",
        type: "text",
        placeholder: "例：飘浮的丝带、玻璃展台、光斑粒子，不要生成任何文字",
      },
    ],
    promptTemplate:
      "Commercial e-commerce promotional banner background for {{theme}}, color palette of {{palette}}, {{negativeSpace}}, floating decorative stage elements, high-end advertising art direction, strictly no text or letters. {{extra}}",
  },

  // ==================== 自媒体运营 ====================
  {
    id: "social-xhs-cover",
    industry: "social",
    name: "小红书爆款封面配图",
    description: "3:4 竖版高点击率配图，预留标题留白，拿去直接加字即可发帖",
    defaultAspectRatio: "3:4",
    defaultStyleId: "editorial-lifestyle",
    defaultQuality: "hd",
    fields: [
      {
        key: "topic",
        label: "笔记主题与画面主角",
        type: "text",
        placeholder: "例：极简书桌改造，原木桌面上的笔记本电脑、手冲咖啡和绿植",
        required: true,
      },
      {
        key: "mood",
        label: "氛围与色调",
        type: "select",
        defaultValue: "bright airy cream and warm sunlight vibe, clean healing aesthetic",
        options: [
          { label: "奶油治愈系（高赞家居/好物）", value: "bright airy cream and warm sunlight vibe, clean healing aesthetic" },
          { label: "多巴胺明快撞色（吸睛种草）", value: "vibrant dopamine color palette, energetic youthful pop aesthetic" },
          { label: "高级清冷杂志感（穿搭/干货）", value: "chic minimalist high-fashion editorial mood, muted neutral tones" },
          { label: "胶片复古质感（探店/旅行）", value: "nostalgic 35mm Kodak film tone, warm cozy storytelling atmosphere" },
        ],
      },
      {
        key: "textSpace",
        label: "后期加字留白区",
        type: "select",
        defaultValue: "clean uncluttered negative space in the upper third for bold title text overlay",
        options: [
          { label: "顶部 1/3 留白（经典大标题位）", value: "clean uncluttered negative space in the upper third for bold title text overlay" },
          { label: "底部 1/3 留白", value: "clean uncluttered negative space in the lower third for caption overlay" },
          { label: "居中满构图（纯图流）", value: "full balanced editorial frame with centered visual focal point" },
        ],
      },
      {
        key: "extra",
        label: "细节补充（可选）",
        type: "text",
        placeholder: "例：不要在画面中生成文字，画面主体清晰有质感",
      },
    ],
    promptTemplate:
      "Scroll-stopping vertical social media cover photo featuring {{topic}}, {{mood}}, {{textSpace}}, crisp focal subject, natural depth of field, strictly no embedded text or watermarks. {{extra}}",
  },
  {
    id: "social-wechat-header",
    industry: "social",
    name: "公众号 / 文章头图",
    description: "16:9 横版深度文章头图，适配公众号、知乎、博客专栏",
    defaultAspectRatio: "16:9",
    defaultStyleId: "3d-c4d",
    defaultQuality: "hd",
    fields: [
      {
        key: "topic",
        label: "文章核心主题 / 概念",
        type: "text",
        placeholder: "例：AI 时代个人生产力升级，大脑与发光的几何模块连接",
        required: true,
      },
      {
        key: "visualStyle",
        label: "视觉表达方式",
        type: "select",
        defaultValue: "conceptual editorial illustration with clever visual metaphor",
        options: [
          { label: "概念隐喻插画（深度长文/科技财经）", value: "conceptual editorial illustration with clever visual metaphor" },
          { label: "电影级宽银幕纪实摄影", value: "cinematic widescreen documentary photography, atmospheric storytelling" },
          { label: "极简抽象几何视觉", value: "minimalist abstract geometric art direction, clean modern publication header" },
        ],
      },
      {
        key: "tone",
        label: "情绪基调",
        type: "select",
        defaultValue: "thoughtful, inspiring, clean modern palette",
        options: [
          { label: "理性克制 / 专业深度", value: "thoughtful, inspiring, clean modern palette" },
          { label: "温暖治愈 / 人文关怀", value: "warm, empathetic, golden hour soft tones" },
          { label: "先锋锐利 / 科技趋势", value: "bold futuristic, sleek dark contrast with glowing accents" },
        ],
      },
      {
        key: "extra",
        label: "补充画面要求",
        type: "text",
        placeholder: "例：画面居中偏右，无文字无水印",
      },
    ],
    promptTemplate:
      "Widescreen editorial article header image representing {{topic}}, {{visualStyle}}, {{tone}}, balanced 16:9 composition suitable for publication banner, no text or typography. {{extra}}",
  },
  {
    id: "social-video-thumb",
    industry: "social",
    name: "视频封面 / 缩略图底图",
    description: "高对比、强视觉焦点的 B站 / YouTube / 视频号封面底图",
    defaultAspectRatio: "16:9",
    defaultStyleId: "cyber-tech",
    defaultQuality: "hd",
    fields: [
      {
        key: "subject",
        label: "封面核心主体",
        type: "text",
        placeholder: "例：桌面上发光的最新款超薄笔记本电脑，周围环绕抽象数据流光环",
        required: true,
      },
      {
        key: "contrast",
        label: "视觉冲击力",
        type: "select",
        defaultValue: "high contrast dramatic rim lighting, vivid focal subject popping out from blurred background",
        options: [
          { label: "强轮廓光 + 景深虚化（数码评测）", value: "high contrast dramatic rim lighting, vivid focal subject popping out from blurred background" },
          { label: "明亮高饱和撞色（知识科普/vlog）", value: "bright high-saturation complementary colors, punchy crisp lighting" },
          { label: "悬疑电影感暗调（故事/深度解析）", value: "cinematic dramatic chiaroscuro lighting, mysterious storytelling mood" },
        ],
      },
      {
        key: "layout",
        label: "构图布局",
        type: "select",
        defaultValue: "main subject positioned on the right side, clean dark space on the left for big thumbnail title",
        options: [
          { label: "主体居右，左侧留给大号标题", value: "main subject positioned on the right side, clean dark space on the left for big thumbnail title" },
          { label: "主体居左，右侧留给大号标题", value: "main subject positioned on the left side, clean space on the right for big thumbnail title" },
          { label: "左右对比分屏构图", value: "dynamic split-screen before-and-after visual contrast composition" },
        ],
      },
      {
        key: "extra",
        label: "补充要求",
        type: "text",
        placeholder: "例：不要自动生成文字，保持主体边缘锐利",
      },
    ],
    promptTemplate:
      "Eye-catching YouTube / Bilibili video thumbnail background featuring {{subject}}, {{contrast}}, {{layout}}, ultra clear focal point readable even at small thumbnail size, strictly no text. {{extra}}",
  },

  // ==================== UI 与品牌 ====================
  {
    id: "ui-app-icon",
    industry: "ui-brand",
    name: "App 图标 / 产品 Icon",
    description: "可直接作为设计参考的 iOS / macOS / Web 应用图标",
    defaultAspectRatio: "1:1",
    defaultStyleId: "glassmorphism",
    defaultQuality: "hd",
    fields: [
      {
        key: "metaphor",
        label: "核心图形隐喻",
        type: "text",
        placeholder: "例：一只由棱镜光线构成的纸飞机，象征极速 AI 创作",
        required: true,
      },
      {
        key: "material",
        label: "图标材质风格",
        type: "select",
        defaultValue: "Apple macOS Big Sur style 3D frosted glass and glossy soft resin",
        options: [
          { label: "Apple 磨砂玻璃拟态（Glassmorphism）", value: "Apple macOS Big Sur style 3D frosted glass and glossy soft resin" },
          { label: "极简扁平几何矢量（Linear / Notion 风）", value: "ultra clean minimalist flat geometric vector icon, crisp modern SaaS style" },
          { label: "精致 3D 软黏土质感（可爱/消费级）", value: "cute tactile 3D matte clay render with soft studio shadows" },
          { label: "深色金属拉丝 + 霓虹微光（AI 工具）", value: "sleek dark anodized titanium metal with subtle luminous accent edge" },
        ],
      },
      {
        key: "colors",
        label: "配色方案",
        type: "text",
        defaultValue: "deep indigo, vibrant electric violet and soft cyan highlight",
        placeholder: "例：深邃靛蓝渐变、电光紫与冰川青高光",
      },
      {
        key: "extra",
        label: "细节补充",
        type: "text",
        placeholder: "例：圆角方形图标居中展示，纯白或深色极简背景，无任何文字",
      },
    ],
    promptTemplate:
      "Modern mobile app icon design featuring {{metaphor}}, rendered in {{material}}, color scheme of {{colors}}, centered inside a clean squircle app icon shape on a minimal neutral background, crisp silhouette, recognizable at small sizes, no text or letters. {{extra}}",
  },
  {
    id: "ui-brand-logo",
    industry: "ui-brand",
    name: "品牌 Logo 图形灵感",
    description: "极简几何、负空间、现代科技或消费品品牌的标志图形探索",
    defaultAspectRatio: "1:1",
    defaultStyleId: "minimal-vector",
    defaultQuality: "hd",
    fields: [
      {
        key: "concept",
        label: "品牌核心意象 / 字母",
        type: "text",
        placeholder: "例：将字母 A 与山峰、星芒结合的抽象符号",
        required: true,
      },
      {
        key: "vibe",
        label: "品牌气质",
        type: "select",
        defaultValue: "modern AI technology startup, sharp, trustworthy and forward-looking",
        options: [
          { label: "前沿科技 / AI / SaaS", value: "modern AI technology startup, sharp, trustworthy and forward-looking" },
          { label: "高端精品 / 咖啡 / 生活方式", value: "refined boutique lifestyle brand, timeless elegance and warmth" },
          { label: "年轻潮流 / 创意工作室", value: "bold creative studio, playful geometric modernism" },
          { label: "金融 / 企业级专业机构", value: "authoritative enterprise brand, stable geometric symmetry" },
        ],
      },
      {
        key: "structure",
        label: "图形结构手法",
        type: "select",
        defaultValue: "minimalist geometric logomark using clever negative space",
        options: [
          { label: "极简几何 + 负空间", value: "minimalist geometric logomark using clever negative space" },
          { label: "单线连续极简线条（Monoline）", value: "clean continuous monoline vector emblem" },
          { label: "黄金比例网格抽象符号", value: "abstract golden-ratio grid geometric symbol" },
          { label: "经典复古徽章印记", value: "clean modern badge emblem silhouette" },
        ],
      },
      {
        key: "palette",
        label: "色彩要求",
        type: "text",
        defaultValue: "monochrome obsidian black on pure crisp white background",
        placeholder: "例：纯白底黑白单色、或深蓝配翠绿双色",
      },
    ],
    promptTemplate:
      "Professional brand identity logomark design: {{concept}}, tailored for {{vibe}}, crafted as a {{structure}}, {{palette}}, flat 2D vector presentation, clean sharp curves, scalable brand mark, no mockup clutter, no extra random text.",
  },
  {
    id: "ui-3d-hero",
    industry: "ui-brand",
    name: "官网 Hero 3D 运营视觉",
    description: "用于产品官网首屏、SaaS Landing Page、空状态与功能配图",
    defaultAspectRatio: "16:9",
    defaultStyleId: "3d-c4d",
    defaultQuality: "hd",
    fields: [
      {
        key: "concept",
        label: "要表达的业务/功能概念",
        type: "text",
        placeholder: "例：云端数据安全加密、多端协同工作流、智能数据分析面板",
        required: true,
      },
      {
        key: "theme",
        label: "网页背景适配",
        type: "select",
        defaultValue: "pure deep dark mode background (#09090B) with subtle ambient glow",
        options: [
          { label: "深色官网（Dark Mode #09090B）", value: "pure deep dark mode background (#09090B) with subtle ambient glow" },
          { label: "浅色纯白官网（Light Mode #FFFFFF）", value: "clean pure white background (#FFFFFF) with soft airy studio shadows" },
          { label: "柔和渐变科技背景", value: "smooth modern mesh gradient background in soft indigo and lavender" },
        ],
      },
      {
        key: "styleDetail",
        label: "渲染质感",
        type: "select",
        defaultValue: "isometric floating frosted glass cards, glowing nodes and smooth metallic accents",
        options: [
          { label: "等距悬浮磨砂玻璃 + 发光节点", value: "isometric floating frosted glass cards, glowing nodes and smooth metallic accents" },
          { label: "极简抽象流体与几何雕塑", value: "abstract iridescent glass ribbon and sculptural geometric forms" },
          { label: "精致微缩 3D 软黏土场景", value: "playful isometric 3D matte clay miniature diorama" },
        ],
      },
      {
        key: "extra",
        label: "构图补充",
        type: "text",
        placeholder: "例：主体偏右，左侧留白放官网主标题，无文字",
      },
    ],
    promptTemplate:
      "High-end SaaS website hero 3D visual illustration representing {{concept}}, {{styleDetail}}, set on {{theme}}, ultra clean UI art direction, studio lighting, crisp edges, strictly no readable text. {{extra}}",
  },

  // ==================== 旅游视觉 ====================
  {
    id: "travel-scenic-hero",
    industry: "travel",
    name: "景区风光 / 目的地大片",
    description: "国家地理质感的目的地宣传图，适用于文旅推广、携程/飞猪商品图、小红书种草",
    defaultAspectRatio: "3:4",
    defaultStyleId: "editorial-lifestyle",
    defaultQuality: "hd",
    fields: [
      {
        key: "destination",
        label: "目的地与核心景观",
        type: "text",
        placeholder: "例：川西雪山下的碧蓝湖泊与木栈道、京都岚山清晨竹林小径、新疆赛里木湖花海",
        required: true,
      },
      {
        key: "timeWeather",
        label: "时段与光线气候",
        type: "select",
        defaultValue: "golden hour sunrise sunlight casting warm glow with light morning mist",
        options: [
          { label: "清晨日出金色光 + 薄雾", value: "golden hour sunrise sunlight casting warm glow with light morning mist" },
          { label: "晴朗通透蓝天 + 白云倒影", value: "crystal clear blue sky, vibrant turquoise reflections, crisp daylight" },
          { label: "日落晚霞粉紫天空（氛围感）", value: "dramatic sunset dusk with warm amber and pastel rose twilight sky" },
          { label: "蓝调时刻 + 温暖灯光（夜景）", value: "blue hour twilight with warm glowing lanterns and cozy ambient lights" },
          { label: "细雨烟雾江南/山林意境", value: "poetic misty rain atmosphere, soft diffused overcast light, serene clouds" },
        ],
      },
      {
        key: "perspective",
        label: "镜头视角",
        type: "select",
        defaultValue: "sweeping wide-angle travel photography with foreground depth",
        options: [
          { label: "广角沉浸风景（前景带入感）", value: "sweeping wide-angle travel photography with foreground depth" },
          { label: "无人机航拍上帝视角", value: "cinematic aerial drone bird's-eye view showcasing grand landscape" },
          { label: "旅行者背影入画（强代入感）", value: "back view of a lone traveler admiring the vast breathtaking view, sense of scale" },
          { label: "长焦空间压缩感（雪山/古镇）", value: "telephoto lens compression highlighting layered mountains and architecture" },
        ],
      },
      {
        key: "extra",
        label: "季节与细节补充（可选）",
        type: "text",
        placeholder: "例：秋季金黄落叶、画面顶部留白方便加标题、不要出现游客拥挤人群",
      },
    ],
    promptTemplate:
      "Breathtaking editorial travel photography of {{destination}}, {{timeWeather}}, {{perspective}}, authentic colors, National Geographic and Condé Nast Traveler magazine quality, crisp natural detail, no text or watermarks. {{extra}}",
  },
  {
    id: "travel-hotel-stay",
    industry: "travel",
    name: "精品民宿 / 度假酒店氛围",
    description: "突出窗景、空间设计与松弛度假感，适用于酒店详情页与民宿推广",
    defaultAspectRatio: "4:3",
    defaultStyleId: "editorial-lifestyle",
    defaultQuality: "hd",
    fields: [
      {
        key: "space",
        label: "空间与窗外景观",
        type: "text",
        placeholder: "例：悬崖海景落地窗卧室、莫干山竹林泡池露台、大理洱海全景侘寂风客厅",
        required: true,
      },
      {
        key: "decor",
        label: "建筑与软装风格",
        type: "select",
        defaultValue: "warm wabi-sabi natural wood, linen textiles and travertine stone",
        options: [
          { label: "侘寂原木风（大理/莫干山热门）", value: "warm wabi-sabi natural wood, linen textiles and travertine stone" },
          { label: "热带海岛奢华度假（无边泳池）", value: "tropical luxury resort architecture, infinity pool, rattan and teak wood" },
          { label: "东方新中式庭院（青瓦白墙）", value: "refined modern Chinese courtyard aesthetic, timber beams and zen garden" },
          { label: "北欧极简雪景木屋", value: "cozy Nordic minimalist cabin with fireplace and panoramic snow view" },
        ],
      },
      {
        key: "atmosphere",
        label: "生活气息与光影",
        type: "select",
        defaultValue: "warm afternoon sunlight streaming through sheer curtains, freshly brewed tea on the table",
        options: [
          { label: "午后斜阳穿白纱 + 茶歇点缀", value: "warm afternoon sunlight streaming through sheer curtains, freshly brewed tea on the table" },
          { label: "清晨柔光 + 精致漂浮/窗边早餐", value: "soft morning sunlight with artisan breakfast tray overlooking the view" },
          { label: "黄昏暖灯初上 + 静谧私汤热气", value: "dusk blue hour outside with warm cozy interior lighting and gentle steam" },
        ],
      },
      {
        key: "extra",
        label: "补充要求（可选）",
        type: "text",
        placeholder: "例：建筑摄影水平校正、无变形、画面干净高级",
      },
    ],
    promptTemplate:
      "Luxury boutique hotel and vacation stay architectural photography of {{space}}, designed in {{decor}}, {{atmosphere}}, tranquil slow-living holiday vibe, straight vertical lines, editorial interior magazine quality, no text. {{extra}}",
  },
  {
    id: "travel-guide-poster",
    industry: "travel",
    name: "旅游攻略封面 / 路线海报底图",
    description: "预留清晰文案排版区的旅游路线海报、跟团游/自由行宣传背景图",
    defaultAspectRatio: "3:4",
    defaultStyleId: "editorial-lifestyle",
    defaultQuality: "hd",
    fields: [
      {
        key: "route",
        label: "路线 / 目的地主题",
        type: "text",
        placeholder: "例：瑞士雪山景观火车穿越阿尔卑斯山谷、云南大理环海公路敞篷车",
        required: true,
      },
      {
        key: "mood",
        label: "视觉调性",
        type: "select",
        defaultValue: "fresh airy cyan-blue and warm sunlight tones, joyful summer escape mood",
        options: [
          { label: "清新治愈（淡蓝/薄荷绿/暖阳）", value: "fresh airy cyan-blue and warm sunlight tones, joyful summer escape mood" },
          { label: "电影胶片复古（富士 NC 滤镜感）", value: "nostalgic Fujifilm classic chrome color grading, cinematic roadtrip aesthetic" },
          { label: "高端定制奢游（沉稳大气）", value: "prestigious luxury travel editorial tone, rich natural contrast and refined elegance" },
        ],
      },
      {
        key: "textZone",
        label: "标题文案留白区",
        type: "select",
        defaultValue: "open clean sky negative space in the upper third for large poster headline",
        options: [
          { label: "顶部 1/3 天空留白（放主标题+价格）", value: "open clean sky negative space in the upper third for large poster headline" },
          { label: "底部渐变留白（放行程亮点）", value: "clean uncluttered lower third area suitable for itinerary text overlay" },
          { label: "左侧留白（适配横版 Banner）", value: "generous clean negative space on the left side for typography" },
        ],
      },
      {
        key: "extra",
        label: "补充说明",
        type: "text",
        placeholder: "例：严禁自动生成乱码文字，保持画面通透有向往感",
      },
    ],
    promptTemplate:
      "Commercial travel agency poster background depicting {{route}}, {{mood}}, {{textZone}}, inspiring wanderlust composition, crisp high-resolution travel photography, strictly no text, no logos, no letters. {{extra}}",
  },
  {
    id: "travel-food-culture",
    industry: "travel",
    name: "在地美食与人文体验",
    description: "旅途中的地道美食、市集烟火气、非遗手作与文化沉浸瞬间",
    defaultAspectRatio: "3:4",
    defaultStyleId: "commercial-photo",
    defaultQuality: "hd",
    fields: [
      {
        key: "experience",
        label: "美食或人文场景",
        type: "text",
        placeholder: "例：成都老茶馆竹椅盖碗茶与阳光光束、海边渔村现烤海鲜与冰镇柠檬水",
        required: true,
      },
      {
        key: "lighting",
        label: "氛围光线",
        type: "select",
        defaultValue: "warm natural window light with rich authentic local textures and shallow depth of field",
        options: [
          { label: "自然窗光 + 诱人质感特写", value: "warm natural window light with rich authentic local textures and shallow depth of field" },
          { label: "夜市温暖烟火气 + 散景灯火", value: "vibrant night market warm tungsten lights, rising steam and creamy bokeh" },
          { label: "户外野餐/露营阳光松弛感", value: "sun-dappled outdoor picnic light, breezy relaxed holiday lifestyle" },
        ],
      },
      {
        key: "extra",
        label: "构图与细节（可选）",
        type: "text",
        placeholder: "例：45度俯拍美食细节，背景微微虚化展现当地环境",
      },
    ],
    promptTemplate:
      "Authentic travel lifestyle and culinary photography of {{experience}}, {{lighting}}, rich storytelling atmosphere, appetizing true colors, editorial travel magazine style, no text or watermarks. {{extra}}",
  },

  // ==================== 自由创作 ====================
  {
    id: "freeform-custom",
    industry: "freeform",
    name: "自由提示词模式",
    description: "完全自定义画面描述，可配合右侧画幅、风格与 AI 润色功能使用",
    defaultAspectRatio: "1:1",
    defaultStyleId: "none",
    defaultQuality: "hd",
    fields: [
      {
        key: "prompt",
        label: "画面描述（支持中英文）",
        type: "textarea",
        placeholder: "描述你想要生成的画面主体、环境、光影、构图与细节...",
        required: true,
      },
    ],
    promptTemplate: "{{prompt}}",
  },
];

export function getPresetsByIndustry(
  industry: string,
  customPresets: IndustryPreset[] = []
): IndustryPreset[] {
  return [...BUILTIN_PRESETS, ...customPresets].filter((p) => p.industry === industry);
}
