const businessInfo = [
  { label: "营业时间", value: "周一至周日 10:00–20:00" },
  { label: "地址", value: "XX 市 XX 区 XX 路 123 号" },
  { label: "电话", value: "138-0000-0000" },
  { label: "休息日", value: "每月第一个周一" },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-stone-50 text-stone-900">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <a href="#" className="text-xl font-bold tracking-wide">
          AX <span className="text-orange-600">理发</span>
        </a>
        <span className="hidden text-sm text-stone-500 sm:block">
          用心打理每一种风格
        </span>
      </header>

      <section className="mx-auto max-w-6xl px-6 pb-20 pt-16 sm:pb-28 sm:pt-24">
        <p className="mb-5 text-sm font-semibold tracking-[0.2em] text-orange-600">
          YOUR NEIGHBORHOOD BARBER
        </p>
        <h1 className="max-w-3xl text-5xl font-bold leading-tight tracking-tight sm:text-7xl">
          AX 理发
          <span className="mt-3 block text-2xl font-medium leading-relaxed tracking-normal text-stone-600 sm:text-3xl">
            剪一款适合你的发型，享受一段自在时光。
          </span>
        </h1>
        <button
          type="button"
          className="mt-9 rounded-lg bg-orange-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-orange-700"
        >
          立即预约
        </button>
      </section>

      <section
        aria-labelledby="about-heading"
        className="border-y border-stone-200 bg-white"
      >
        <div className="mx-auto grid max-w-6xl gap-8 px-6 py-16 sm:py-20 md:grid-cols-[0.8fr_1.2fr] md:gap-16">
          <div>
            <p className="mb-3 text-sm font-semibold tracking-[0.16em] text-orange-600">
              ABOUT US
            </p>
            <h2 id="about-heading" className="text-3xl font-bold tracking-tight">
              店铺介绍
            </h2>
          </div>
          <div className="space-y-5 text-base leading-8 text-stone-600">
            <p>
              AX 理发是一家专注日常理容的社区理发店。我们相信，好的发型不必复杂，适合你的生活方式和个人气质，就是最好的选择。
            </p>
            <p>
              从清爽利落的短发到自然有型的修剪，理发师会先倾听你的想法，再结合发质与脸型给出建议。每一次服务，都认真对待细节。
            </p>
            <p>
              店内空间简洁放松，欢迎你随时来坐坐。无论是熟悉的造型维护，还是想尝试一点新变化，我们都期待为你打理。
            </p>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="hours-heading"
        className="mx-auto max-w-6xl px-6 py-16 sm:py-20"
      >
        <div className="mb-8">
          <p className="mb-3 text-sm font-semibold tracking-[0.16em] text-orange-600">
            VISIT US
          </p>
          <h2 id="hours-heading" className="text-3xl font-bold tracking-tight">
            营业信息
          </h2>
        </div>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {businessInfo.map(({ label, value }) => (
            <div
              key={label}
              className="rounded-lg border border-stone-200 bg-white p-6 shadow-sm"
            >
              <dt className="mb-3 text-sm font-medium text-stone-500">
                {label}
              </dt>
              <dd className="text-base font-semibold leading-7 text-stone-900">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <footer className="border-t border-stone-200 px-6 py-6 text-center text-sm text-stone-500">
        © AX 理发
      </footer>
    </main>
  );
}
