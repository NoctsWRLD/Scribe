import LegalProse from '../components/LegalProse';
import OperatorDetails from '../components/OperatorDetails';
import SiteShell from '../components/SiteShell';
import { useSeo } from '../hooks/useSeo';

export default function ImprintPage() {
  useSeo({
    title: 'Impressum',
    description: 'Podatki o upravljavcu spletnega mesta Scribe in osebi, odgovorni za njegovo vsebino.',
    path: '/impressum',
  });

  return (
    <SiteShell>
      <LegalProse
        title="Impressum"
        intro="Podatki o upravljavcu spletnega mesta in osebi, odgovorni za njegovo vsebino."
        updated="2. december 2026"
      >
        <h2>Upravljavec in kontakt</h2>
        <OperatorDetails />

        <h2>Odgovornost za vsebino</h2>
        <p>
          Za vsebino spletnega mesta je odgovoren upravljavec. Za vsebino, ki jo v klepet,
          zapiske ali profil vpišejo uporabniki, so odgovorni uporabniki sami. Zapiske in
          odgovore AI ustvari jezikovni model na napravi uporabnika; lahko so nepopolni ali
          napačni.
        </p>

        <h2>Gostovanje</h2>
        <p>
          Spletno mesto gostujeta Vercel in GitHub Pages. Podatke računov hrani Google Firebase.
        </p>

        <h2>Pravo</h2>
        <p>
          Za uporabo spletnega mesta velja pravo Republike Slovenije.
        </p>
      </LegalProse>
    </SiteShell>
  );
}
