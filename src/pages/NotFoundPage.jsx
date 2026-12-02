import { Link } from 'react-router-dom';
import SiteShell from '../components/SiteShell';
import { useSeo } from '../hooks/useSeo';
import { useI18n } from '../i18n';

export default function NotFoundPage() {
  const { t } = useI18n();
  useSeo({ title: t('Stran ne obstaja'), description: t('Ta naslov ne vodi nikamor.'), noindex: true });

  return (
    <SiteShell>
      <section className="rise margin-rule max-w-xl">
        <p className="mono text-small text-rp-muted">404</p>
        <h1 className="mt-2 text-page text-rp-text">{t('Stran ne obstaja')}</h1>
        <p className="mt-3 text-body text-rp-muted">{t('Naslov je napačen ali pa je bila stran premaknjena.')}</p>
        <Link to="/" className="btn btn-primary mt-6">{t('Nazaj domov')}</Link>
      </section>
    </SiteShell>
  );
}
