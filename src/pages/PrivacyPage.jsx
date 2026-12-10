import LegalProse from '../components/LegalProse';
import OperatorDetails from '../components/OperatorDetails';
import SiteShell from '../components/SiteShell';
import { useSeo } from '../hooks/useSeo';

const link = 'text-rp-accent hover:underline';

export default function PrivacyPage() {
  useSeo({
    title: 'Pravilnik o zasebnosti',
    description: 'Katere podatke Scribe zbira, zakaj jih zbira, kdo jih obdeluje in kakšne pravice imaš do njih.',
    path: '/pravilnik-o-zasebnosti',
  });

  return (
    <SiteShell>
      <LegalProse
        title="Pravilnik o zasebnosti"
        intro="Ta pravilnik pojasnjuje, katere podatke Scribe zbira, zakaj jih zbira in kakšne pravice imaš do njih."
        updated="19. marec 2026"
      >
        <h2>Upravljavec</h2>
        <OperatorDetails />

        <h2>Katere podatke zbiramo</h2>
        <p>
          Ob registraciji Scribe od tebe prebere e-poštni naslov, geslo in ime, ki jih
          vpišeš, ter tvoj odgovor, ali si star 15 let ali več. Če se prijaviš z Googlom,
          od Googla dobimo ime in e-poštni naslov. V profil lahko dodaš šolo in sliko.
          Ko začneš uporabljati aplikacijo, shranjuješ predmete, naloge, preverjanja, ocene,
          kartice, urnik, zapiske, rezultate preizkusov z napakami, zapise fokus sej in nastavitve videza.
        </p>
        <p>
          Vsak račun dobi tudi svojo <strong>prijateljsko kodo</strong> — šest znakov, s
          katerimi te sošolci najdejo. Kode drugih uporabnikov Scribe ne izpiše; vidiš
          le svojo. Tvoje ime in slika sta vidna drugim prijavljenim uporabnikom, ko te
          iščejo ali ko pišeš v klepetu.
        </p>
        <p>
          Gesla se nikoli ne shranjujejo v čitljivi obliki — zanje skrbi ponudnik prijave.
        </p>

        <h2>Datoteke in AI</h2>
        <p>
          Ko naložiš PDF ali Wordovo datoteko, jo Scribe prebere v tvojem brskalniku; sama
          datoteka se nikamor ne pošlje. Fotografijo (table, učbenika ali naloge) pa mora AI
          videti, zato se pomanjšana pošlje Geminiju ali ponudniku tvojega API ključa; ne shrani se.
          Za zapiske in asistenta izbereš, kje teče AI:
        </p>
        <ul>
          <li>
            <strong>Gemini (privzeto):</strong> besedilo datoteke ali vprašanje se prek storitve
            Firebase AI Logic pošlje Googlu (Gemini API). Na brezplačni ravni lahko Google
            besedilo uporabi za izboljšavo svojih storitev, zato vanj ne vpisuj osebnih podatkov.
          </li>
          <li>
            <strong>Tvoj API ključ:</strong> besedilo se pošlje ponudniku, čigar ključ vpišeš
            (npr. OpenAI ali OpenRouter), po njegovih pogojih. Ključ je shranjen samo v tvojem
            brskalniku in se izbriše ob odjavi; Scribe ga ne shrani v oblak.
          </li>
          <li>
            <strong>Model na napravi:</strong> besedilo ne zapusti brskalnika. Model se ob prvi
            uporabi prenese s strani Hugging Face (huggingface.co), ki pri tem vidi tvoj IP-naslov.
          </li>
        </ul>
        <p>
          Shranijo se le zapiski, ki jih sam shraniš. Pogovor z asistentom se ne shranjuje in
          izgine, ko zapreš zavihek. AI se lahko zmoti: zapiske preveri z učbenikom ali učiteljem.
        </p>
        <p>
          Za učni načrt AI dobi povzetek: imena predmetov, naslove in datume preverjanj in nalog,
          koliko kartic znaš, povprečje ocen ter zadnje rezultate preizkusov in vprašanja, pri katerih
          si se zmotil. Besedila zapiskov ne dobi.
        </p>

        <h2>Razred in dvoboj</h2>
        <p>
          V razredu člani vidijo ime razreda, imena drugih članov, objavljene teste in naloge ter
          kartice v učnih kompletih, ki jih kdo izrecno deli, z imenom avtorja. Besedilo zapiskov in
          navedki kartic se v komplet ne vključijo. V dvoboju igralci vidijo tvoje ime in točke.
          Kdor ima kodo, lahko vidi ime razreda oziroma dvoboja, zato kodo deli le s sošolci.
        </p>
        <p>
          Če koga omeniš v kanalu (@ime), sporočilo vidi tudi on v svojih obvestilih. V zasebnih
          pogovorih omemb ni. Scribe si zapomni, kdaj je bil posamezen pogovor in seznam obvestil
          nazadnje odprt, da ve, kaj je novo; to vidiš samo ti.
        </p>

        <h2>Zakaj jih zbiramo in na kateri podlagi</h2>
        <p>
          E-poštni naslov in geslo sta potrebna za prijavo. Ime, šola, predmeti, naloge in
          zapiski so tvoji učni podatki — brez njih aplikacija ne bi znala prikazati tvojega
          pregleda. Podatke obdelujemo, ker so potrebni za storitev, ki jo uporabljaš
          (6. člen GDPR, točka b), oziroma na podlagi tvoje privolitve (točka a).
        </p>

        <h2>Otroci, mlajši od 15 let</h2>
        <p>
          Po slovenskem Zakonu o varstvu osebnih podatkov (ZVOP-2) lahko otrok sam privoli v
          uporabo spletne storitve, ko dopolni 15 let. Če si mlajši, mora z registracijo
          soglašati tvoj starš ali skrbnik. Ob registraciji to potrdiš; starš ali skrbnik lahko
          kadar koli zahteva izbris računa na naslovu upravljavca.
        </p>

        <h2>Kdo obdeluje tvoje podatke</h2>
        <p>
          Podatke hrani Google Firebase (Firebase Authentication, Cloud Firestore, Cloud Functions
          in Cloud Messaging), ponudnik storitve v oblaku, ki ga uporablja ta aplikacija. Če izbereš
          Gemini, besedilo za AI obdela Google (Firebase AI Logic). Več o ponudniku:{' '}
          <a href="https://firebase.google.com/support/privacy" target="_blank" rel="noreferrer" className={link}>
            firebase.google.com/support/privacy
          </a>.
        </p>

        <h2>Komu podatkov ne posredujemo</h2>
        <ul>
          <li>Scribe tvojih podatkov ne prodaja in jih ne deli z oglaševalci.</li>
          <li>Podatkov ne pošiljamo tretjim osebam za namen trženja ali profiliranja.</li>
          <li>Sporočila v klepetu vidijo le udeleženci istega kanala ali pogovora.</li>
        </ul>

        <h2>Piškotki, sledenje in obvestila</h2>
        <p>
          Scribe ne uporablja analitičnih orodij tretjih oseb in ne postavlja tržnih piškotkov,
          zato posebnega soglasja za piškotke ne zahtevamo. Prijava uporablja shrambo
          brskalnika, ki jo postavi Firebase Authentication — brez nje se prijava ne more
          ohraniti. Če dovoliš obvestila in je storitev push nastavljena, Firebase Cloud Messaging
          pošlje naslov naloge ali preverjanja v brskalnik tudi, ko je Scribe zaprt; sicer se opomniki
          pokažejo le med uporabo aplikacije.
        </p>

        <h2>Hramba in brisanje</h2>
        <p>
          Podatki ostanejo v tvojem računu, dokler jih ne izbrišeš. Predmete, naloge,
          preverjanja, ocene, kartice in zapiske izbrišeš v aplikaciji. Svoj račun izbrišeš v
          Nastavitvah pod »Izbriši račun«:           Scribe tedaj izbriše tvoje predmete, naloge,
          preverjanja, ocene, kartice, urnik, zapiske, napake pri preizkusih, registrirane naprave za opomnike,
          učni načrt, zapise fokusa, zahteve za
          prijateljstvo, tvoja sporočila v klepetu, tvoje objave v razredih, razrede, ki si jih
          ustvaril, in tvoje dvoboje, iz drugih razredov te odstrani, nato odstrani tvoj račun.
          Tega ni mogoče razveljaviti. Dvoboj izbriše gostitelj, ko ga konča.
        </p>

        <h2>Tvoje pravice</h2>
        <p>
          Imaš pravico do dostopa do svojih podatkov, do popravka in izbrisa, do
          omejitve obdelave in do prenosljivosti. Podatke lahko izvoziš v obliki JSON z gumbom
          »Izvozi podatke« v Nastavitvah. Če meniš, da tvoje podatke obdelujemo nezakonito, se
          lahko pritožiš pri Informacijskem pooblaščencu (
          <a href="https://www.ip-rs.si" target="_blank" rel="noreferrer" className={link}>ip-rs.si</a>).
        </p>

        <h2>Spremembe</h2>
        <p>
          O spremembi tega pravilnika te obvestimo na tej strani in ob naslednji prijavi, ko
          spremembo potrdiš.
        </p>
      </LegalProse>
    </SiteShell>
  );
}
