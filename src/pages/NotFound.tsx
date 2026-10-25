import { LinkButton } from "@/components/ui";
import { useT } from "@/lib/i18n";

export default function NotFound() {
  const { t } = useT();
  return (
    <div className="flex min-h-[55svh] flex-col items-center justify-center text-center">
      <div lang="ja" className="bleed font-mincho text-[8rem] font-bold leading-none text-ink/80">
        迷子
      </div>
      <p className="mt-4 font-kyokasho text-lg text-ink-soft">まいご</p>
      <p className="mt-2 text-sm text-ink-faint">{t.notFound}</p>
      <LinkButton to="/" className="mt-8">
        {t.review.home}
      </LinkButton>
    </div>
  );
}
