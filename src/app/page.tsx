import React from "react";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import {
  ArrowRight,
  Check,
  Coins,
  Grid3X3,
  ImagePlus,
  Layers,
  LayoutTemplate,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Type,
  Wand2,
} from "lucide-react";
import { getCurrentUser } from "@/lib/server/auth";
import { getDb, getSystemSettings } from "@/lib/server/sqlite";
import { CATEGORY_COVERS, GALLERY_KEYS, SHOWCASE, type ShowcaseImage } from "@/lib/showcase";

// Categories, settings and login state are read per request (never baked in at build time)
export const instant = false;

function Shot({
  img,
  className = "",
  sizes,
  preload = false,
  showLabel = true,
}: {
  img: ShowcaseImage;
  className?: string;
  sizes: string;
  preload?: boolean;
  showLabel?: boolean;
}) {
  return (
    <figure className={`group relative overflow-hidden rounded-3xl bg-slate-100 ${className}`}>
      <Image
        src={img.src}
        alt={img.alt}
        width={img.width}
        height={img.height}
        sizes={sizes}
        preload={preload}
        className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.03]"
      />
      {showLabel && (
        <figcaption className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/55 via-black/10 to-transparent p-4 pt-12 opacity-0 transition duration-300 group-hover:opacity-100">
          <span className="text-sm font-medium text-white">{img.label}</span>
          <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] text-white backdrop-blur-sm">
            {img.tag}
          </span>
        </figcaption>
      )}
    </figure>
  );
}

export default async function HomePage() {
  await connection();
  const [user, settings] = await Promise.all([getCurrentUser(), Promise.resolve(getSystemSettings())]);

  const db = getDb();
  const categories = db
    .prepare(
      `SELECT c.id, c.name, c.description,
              (SELECT COUNT(*) FROM material_collections m WHERE m.industry = c.id AND m.enabled = 1) as scene_count
       FROM industry_categories c
       WHERE c.enabled = 1 AND c.deleted_at IS NULL AND c.id != 'freeform'
       ORDER BY c.sort_order ASC, c.created_at ASC
       LIMIT 8`
    )
    .all() as Array<{ id: string; name: string; description: string; scene_count: number }>;

  const siteName = settings.site_name || "PrismCraft Studio";
  const allowRegister = settings.allow_register === "true";
  const creditsPerYuan = Math.max(1, parseInt(settings.credits_per_yuan || "10", 10) || 10);
  const bonusCredits = Math.max(0, parseInt(settings.register_bonus_credits || "0", 10) || 0);

  const primaryHref = user ? "/studio" : allowRegister ? "/register" : "/login";
  const primaryLabel = user
    ? "进入工作台"
    : allowRegister
      ? bonusCredits > 0
        ? `免费注册，送 ${bonusCredits} 积分`
        : "免费注册，开始创作"
      : "登录开始创作";

  const gallery = GALLERY_KEYS.map((k) => SHOWCASE[k]).filter(Boolean);
  const coverFor = (id: string, idx: number) =>
    SHOWCASE[CATEGORY_COVERS[id]] || gallery[(idx + 3) % gallery.length];

  const steps = [
    {
      icon: LayoutTemplate,
      title: "选行业和场景",
      desc: "电商主图、种草封面、旅游海报……每个场景都配好了专业的构图、光影和留白规范。",
    },
    {
      icon: ImagePlus,
      title: "填几项参数，或上传商品图",
      desc: "下拉选择摆放场景、打光和视角，不用写提示词；上传商品照片，外观原样保留。",
    },
    {
      icon: Wand2,
      title: "一键出图，失败自动退款",
      desc: "后台排队生成，可以连续提交多个任务；生成失败的张数，积分自动退回。",
    },
  ];

  return (
    <div className="min-h-screen bg-white text-slate-800">
      {/* ============ Nav ============ */}
      <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-400 to-sky-500 shadow-md shadow-teal-500/20">
              <Layers className="h-5 w-5 text-white" />
            </div>
            <span className="text-[15px] font-bold tracking-tight whitespace-nowrap text-slate-900">{siteName}</span>
          </Link>

          <nav className="hidden items-center gap-9 text-sm text-slate-600 md:flex">
            <a href="#gallery" className="transition hover:text-slate-900">作品案例</a>
            <a href="#product-photo" className="transition hover:text-slate-900">商品图生成</a>
            <a href="#how" className="transition hover:text-slate-900">使用流程</a>
            <a href="#industries" className="transition hover:text-slate-900">行业场景</a>
            <a href="#pricing" className="transition hover:text-slate-900">计费说明</a>
          </nav>

          <div className="flex shrink-0 items-center gap-1 whitespace-nowrap sm:gap-2">
            {user ? (
              <>
                {user.role === "ADMIN" && (
                  <Link href="/admin" className="hidden rounded-full px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 sm:block">
                    管理后台
                  </Link>
                )}
                <Link
                  href="/studio"
                  className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700 sm:px-5"
                >
                  进入工作台
                  <ArrowRight className="hidden h-4 w-4 sm:block" />
                </Link>
              </>
            ) : (
              <>
                <Link href="/login" className="rounded-full px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 sm:px-4">
                  登录
                </Link>
                {allowRegister && (
                  <Link
                    href="/register"
                    className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700 sm:px-5"
                  >
                    免费注册
                    <ArrowRight className="hidden h-4 w-4 sm:block" />
                  </Link>
                )}
              </>
            )}
          </div>
        </div>
      </header>

      {/* ============ Hero ============ */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -top-40 right-[-10%] h-[620px] w-[620px] rounded-full bg-gradient-to-br from-teal-200/50 to-sky-200/40 blur-3xl" />
        <div className="pointer-events-none absolute top-60 left-[-12%] h-[420px] w-[420px] rounded-full bg-emerald-100/60 blur-3xl" />

        <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-14 px-6 pt-16 pb-20 lg:grid-cols-[1.05fr_1fr] lg:pt-24 lg:pb-28">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-200/80 bg-white/80 px-3.5 py-1.5 text-xs font-medium text-teal-700 shadow-sm">
              <Sparkles className="h-3.5 w-3.5" />
              面向电商、自媒体与品牌团队的 AI 商业图工作台
            </div>
            <h1 className="mt-7 text-[42px] leading-[1.15] font-extrabold tracking-tight text-slate-900 sm:text-[56px]">
              一句描述，
              <br />
              生成<span className="bg-gradient-to-r from-teal-500 to-sky-500 bg-clip-text text-transparent">商业级大片</span>
            </h1>
            <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-slate-600">
              选好行业场景，填几项参数，或者直接上传商品照片。布景、打光、构图交给 AI，几分钟拿到可以直接上架、投放的高清图。
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link
                href={primaryHref}
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-teal-500 to-sky-500 px-7 py-3.5 text-[15px] font-semibold text-white shadow-lg shadow-teal-500/25 transition hover:shadow-xl hover:shadow-teal-500/30"
              >
                <Wand2 className="h-4.5 w-4.5" />
                {primaryLabel}
              </Link>
              <a
                href="#gallery"
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-7 py-3.5 text-[15px] font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
              >
                看看作品
              </a>
            </div>

            <ul className="mt-10 flex flex-wrap gap-x-7 gap-y-2.5 text-sm text-slate-500">
              {["无需会写提示词", "商品外观原样保留", "按张计费，失败自动退款"].map((t) => (
                <li key={t} className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-teal-500" />
                  {t}
                </li>
              ))}
            </ul>
          </div>

          {/* Hero collage: fixed-height grid so both columns line up */}
          <div className="relative mx-auto w-full max-w-[560px]">
            <div className="grid h-[460px] grid-cols-[1.2fr_1fr] grid-rows-2 gap-4 sm:h-[560px]">
              <Shot
                img={SHOWCASE.serum}
                sizes="(max-width: 1024px) 55vw, 320px"
                preload
                className="row-span-2 shadow-2xl shadow-slate-900/15"
              />
              <Shot img={SHOWCASE.sneaker} sizes="(max-width: 1024px) 45vw, 260px" preload className="shadow-xl shadow-slate-900/10" />
              <Shot img={SHOWCASE.travel} sizes="(max-width: 1024px) 45vw, 260px" className="shadow-xl shadow-slate-900/10" />
            </div>

            {/* Floating "task" card */}
            <div className="absolute -bottom-7 left-4 rounded-2xl border border-white/70 bg-white/95 p-3 pr-4 shadow-2xl shadow-slate-900/15 backdrop-blur-md sm:-left-8">
              <div className="flex items-center gap-2.5">
                <Image src={SHOWCASE.mugPackshot.src} alt="" width={48} height={48} className="h-12 w-12 rounded-lg border border-slate-100 object-cover" />
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-300" />
                <Image src={SHOWCASE.mugScene.src} alt="" width={48} height={48} className="h-12 w-12 rounded-lg object-cover" />
                <div className="ml-1 whitespace-nowrap">
                  <div className="text-xs font-semibold text-slate-800">白底图 → 场景主图</div>
                  <div className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-emerald-600">
                    <Check className="h-3 w-3" />
                    生成完成
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============ Gallery ============ */}
      <section id="gallery" className="scroll-mt-16 bg-slate-50/70 py-24">
        <div className="mx-auto max-w-7xl px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold tracking-wide text-teal-600">作品案例</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">每一张，都由 {siteName} 生成</h2>
            <p className="mt-4 text-base text-slate-500">未经后期修图。从商品主图到旅游海报，同一个工作台完成。</p>
          </div>

          <div className="mt-14 columns-2 gap-3 sm:gap-5 lg:columns-3 xl:columns-4 [&>*]:mb-3 sm:[&>*]:mb-5">
            {gallery.map((img) => (
              <div key={img.key} className="break-inside-avoid">
                <Shot img={img} sizes="(max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 300px" className="rounded-2xl shadow-sm sm:rounded-3xl" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============ Product photo before/after ============ */}
      <section id="product-photo" className="scroll-mt-16 py-24">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-14 px-6 lg:grid-cols-2">
          <div className="order-2 lg:order-1">
            <div className="grid grid-cols-2 items-center gap-4">
              <div>
                <Shot img={SHOWCASE.mugPackshot} sizes="(max-width: 1024px) 50vw, 300px" showLabel={false} className="aspect-square border border-slate-200" />
                <p className="mt-3 text-center text-sm text-slate-500">上传：普通白底商品图</p>
              </div>
              <div className="relative">
                <div className="absolute top-1/2 -left-6 z-10 hidden -translate-y-1/2 rounded-full bg-white p-2 shadow-lg sm:block">
                  <ArrowRight className="h-4 w-4 text-teal-600" />
                </div>
                <Shot img={SHOWCASE.mugScene} sizes="(max-width: 1024px) 50vw, 300px" showLabel={false} className="aspect-square shadow-xl shadow-slate-900/10" />
                <p className="mt-3 text-center text-sm font-medium text-slate-700">生成：场景主图</p>
              </div>
            </div>
          </div>

          <div className="order-1 lg:order-2">
            <p className="text-sm font-semibold tracking-wide text-teal-600">商品图生成</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              你的商品不变，
              <br />
              场景随你换
            </h2>
            <p className="mt-5 text-base leading-relaxed text-slate-600">
              上传一张商品照片，选择想要的场景和光线。商品的形状、颜色、材质保持原样，AI 只负责重新布景、打光和构图，省掉一次棚拍。
            </p>
            <ul className="mt-7 space-y-4">
              {[
                { icon: ImagePlus, t: "上传一次，反复使用", d: "图片存进「我的素材」，换场景、换比例随时再生成。" },
                { icon: Type, t: "品牌文字直接印上去", d: "填写画面文字，可以印在包装上，也可以作为海报标题。" },
                { icon: RotateCcw, t: "一键复用参数", d: "满意的作品点「复用」，参数和商品图全部回填。" },
              ].map(({ icon: Icon, t, d }) => (
                <li key={t} className="flex gap-3.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <div className="text-[15px] font-semibold text-slate-800">{t}</div>
                    <div className="mt-0.5 text-sm text-slate-500">{d}</div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ============ How it works ============ */}
      <section id="how" className="scroll-mt-16 bg-slate-950 py-24 text-white">
        <div className="mx-auto max-w-7xl px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold tracking-wide text-teal-300">使用流程</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">三步，拿到一张能用的图</h2>
          </div>
          <div className="mt-14 grid grid-cols-1 gap-5 md:grid-cols-3">
            {steps.map(({ icon: Icon, title, desc }, i) => (
              <div key={title} className="relative rounded-3xl border border-white/10 bg-white/[0.04] p-8">
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-400 to-sky-500 text-white">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-mono text-4xl font-bold text-white/10">0{i + 1}</span>
                </div>
                <h3 className="mt-6 text-lg font-semibold">{title}</h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-400">{desc}</p>
              </div>
            ))}
          </div>

          <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-8">
              <div className="flex items-center gap-2.5 text-teal-300">
                <LayoutTemplate className="h-5 w-5" />
                <span className="text-sm font-semibold">普通模式</span>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-slate-400">
                按行业场景的表单填写，系统自动组织成专业提示词，并套用该场景的风格规范。适合日常批量出图。
              </p>
            </div>
            <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-8">
              <div className="flex items-center gap-2.5 text-sky-300">
                <Grid3X3 className="h-5 w-5" />
                <span className="text-sm font-semibold">专业模式</span>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-slate-400">
                在画板上拖拽前景、主体、背景和文案留白区，先定好版式再出图。适合海报、封面这类讲究构图的画面。
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ============ Industries ============ */}
      {categories.length > 0 && (
        <section id="industries" className="scroll-mt-16 py-24">
          <div className="mx-auto max-w-7xl px-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-sm font-semibold tracking-wide text-teal-600">行业场景</p>
                <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">按行业准备好的场景模板</h2>
              </div>
              <p className="max-w-md text-sm text-slate-500">
                每个场景都有固定的表单、光影与构图规范，新人也能稳定出图。
              </p>
            </div>

            <div
              className={`mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 ${
                categories.length >= 4 ? "lg:grid-cols-4" : categories.length === 3 ? "lg:grid-cols-3" : ""
              }`}
            >
              {categories.map((cat, idx) => {
                const cover = coverFor(cat.id, idx);
                return (
                  <Link
                    key={cat.id}
                    href={primaryHref}
                    className="group relative block aspect-[4/5] overflow-hidden rounded-3xl bg-slate-900"
                  >
                    <Image
                      src={cover.src}
                      alt={cover.alt}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      className="object-cover opacity-90 transition duration-700 group-hover:scale-105 group-hover:opacity-100"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-6 text-white">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xl font-bold">{cat.name}</h3>
                        {cat.scene_count > 0 && (
                          <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs backdrop-blur-sm">
                            {cat.scene_count} 个场景
                          </span>
                        )}
                      </div>
                      {cat.description && <p className="mt-2 text-sm leading-relaxed text-white/75">{cat.description}</p>}
                      <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-teal-200 opacity-0 transition group-hover:opacity-100">
                        开始创作 <ArrowRight className="h-4 w-4" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ============ Pricing / trust ============ */}
      <section id="pricing" className="scroll-mt-16 bg-slate-50/70 py-24">
        <div className="mx-auto max-w-7xl px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold tracking-wide text-teal-600">计费说明</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">用多少，付多少</h2>
          </div>
          <div className="mt-14 grid grid-cols-1 gap-5 md:grid-cols-3">
            {[
              {
                icon: Coins,
                title: `¥1 = ${creditsPerYuan} 积分`,
                desc: "按张计费，不同模型和清晰度价格不同，生成前就能看到本次要扣多少积分。",
              },
              {
                icon: ShieldCheck,
                title: "失败自动退款",
                desc: "生成失败或超时的张数，积分自动全额退回，每一笔收支都能在账单里查到。",
              },
              {
                icon: Sparkles,
                title: bonusCredits > 0 ? `注册即送 ${bonusCredits} 积分` : "注册即可体验",
                desc: "不需要绑卡，注册后直接在工作台试用，满意再充值。",
              },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="rounded-3xl border border-slate-200/80 bg-white p-8">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-50 text-teal-600">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-6 text-xl font-bold text-slate-900">{title}</h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-500">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============ Final CTA ============ */}
      <section className="px-6 py-24">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[2rem] bg-slate-900">
          <Image
            src={SHOWCASE.interior.src}
            alt=""
            fill
            sizes="(max-width: 1280px) 100vw, 1280px"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/85 via-slate-950/45 to-transparent" />
          <div className="relative px-8 py-20 sm:px-16">
            <h2 className="max-w-xl text-3xl leading-tight font-bold text-white sm:text-[40px]">
              下一张主图，
              <br />
              几分钟后就能用上
            </h2>
            <p className="mt-4 max-w-md text-base text-slate-300">
              {bonusCredits > 0 ? `现在注册送 ${bonusCredits} 积分，先免费试几张。` : "注册后即可在工作台开始创作。"}
            </p>
            <Link
              href={primaryHref}
              className="mt-9 inline-flex items-center gap-2 rounded-full bg-white px-7 py-3.5 text-[15px] font-semibold text-slate-900 transition hover:bg-teal-50"
            >
              {primaryLabel}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* ============ Footer ============ */}
      <footer className="border-t border-slate-100">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 py-10 text-sm text-slate-500 sm:flex-row">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-teal-400 to-sky-500">
              <Layers className="h-4 w-4 text-white" />
            </div>
            <span className="font-semibold text-slate-700">{siteName}</span>
          </div>
          <div className="flex gap-6">
            <a href="#gallery" className="hover:text-slate-800">作品案例</a>
            <a href="#how" className="hover:text-slate-800">使用流程</a>
            <a href="#pricing" className="hover:text-slate-800">计费说明</a>
            <Link href="/login" className="hover:text-slate-800">登录</Link>
          </div>
          <span>© {new Date().getFullYear()} {siteName}</span>
        </div>
      </footer>
    </div>
  );
}
