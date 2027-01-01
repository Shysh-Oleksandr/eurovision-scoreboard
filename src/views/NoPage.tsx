'use client';

import { useTranslations } from 'next-intl';

/**
 * An address without a page, drawn like the error page. A plain link, not
 * Next's: the app starts afresh on the way home.
 */
const NoPage = () => {
  const t = useTranslations('error.noPage');

  return (
    <main className="h-full overflow-y-auto bg-p-950 text-white safe-area-padding">
      <div className="dp-flat mx-auto flex min-h-full max-w-[560px] flex-col items-start justify-center px-5 py-10">
        <h1 className="text-[24px] font-extrabold leading-[1.25] tracking-[-0.022em] text-balance">
          {t('title')}
        </h1>
        <p className="mt-2 text-[15px] font-medium leading-[1.5] text-white/85 text-pretty">
          {t('text')}
        </p>
        <a
          href="/"
          className="dp-cta mt-6 inline-flex min-h-[46px] items-center rounded-xl px-6 text-[13.5px] font-extrabold leading-[1.2]"
        >
          {t('home')}
        </a>
      </div>
    </main>
  );
};

export default NoPage;
