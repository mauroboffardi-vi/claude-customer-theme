// The /customer-theme help text, in the person's language where we have it.

const HELP: Record<string, string> = {
  en: `customer-theme: a light theme per working folder, taken from a customer's website, so you see at a glance which customer a session is about.

Commands
  /customer-theme <domain> [section name]   build the theme from the site (logo, brand colors, an illustrated backdrop) and save it for this folder; with a name, also file the folder's sessions under that sidebar section
  /customer-theme                           show which theme this folder uses
  /customer-theme level <0-5|auto>          preview a scene level; auto follows the context again (0-5 and auto also work alone)
  /customer-theme off                       remove the theme from this folder
  /customer-theme help                      this guide

Context levels
  The backdrop gets busier as the conversation's context fills: level 1 from 15%, 2 from 30%, 3 from 45%, 4 from 60%, 5 from 75%. Levels 4 and 5 show a "problem" (a storm, smog, a packed bar): time to compact or start a new session.

Good to know
  - New sessions in the same folder get the theme automatically. Themes stay on your computer.
  - Themes show in the desktop app (Code tab) and the mobile app, not in the terminal.
  - Logos that only exist as PNG/JPG are vectorized locally with vtracer; Claude asks before installing it.
  - The sidebar folder label itself cannot be renamed: use a section name instead.`,

  it: `customer-theme: un tema chiaro per ogni cartella di lavoro, preso dal sito del cliente, per riconoscere a colpo d'occhio a quale cliente si riferisce una sessione.

Comandi
  /customer-theme <dominio> [nome sezione]  crea il tema dal sito (logo, colori del brand, sfondo illustrato) e lo salva per questa cartella; con un nome, sposta anche le sessioni della cartella in quella sezione della barra laterale
  /customer-theme                           mostra quale tema usa questa cartella
  /customer-theme level <0-5|auto>          anteprima di un livello della scena; auto torna a seguire il contesto (0-5 e auto funzionano anche da soli)
  /customer-theme off                       toglie il tema da questa cartella
  /customer-theme help                      questa guida

Livelli di contesto
  Lo sfondo si anima man mano che il contesto della conversazione si riempie: livello 1 dal 15%, 2 dal 30%, 3 dal 45%, 4 dal 60%, 5 dal 75%. I livelli 4 e 5 mostrano un "problema" (tempesta, smog, bar strapieno): è il momento di compattare o aprire una nuova sessione.

Da sapere
  - Le nuove sessioni nella stessa cartella ricevono il tema da sole. I temi restano sul tuo computer.
  - I temi si vedono nell'app desktop (tab Code) e nell'app mobile, non nel terminale.
  - I loghi disponibili solo in PNG/JPG vengono vettorializzati in locale con vtracer; Claude chiede prima di installarlo.
  - Il nome della cartella nella barra laterale non si può rinominare: usa un nome di sezione.`,

  fi: `customer-theme: vaalea teema jokaiselle työkansiolle asiakkaan verkkosivujen pohjalta, jotta näet yhdellä silmäyksellä, mitä asiakasta istunto koskee.

Komennot
  /customer-theme <verkkotunnus> [osion nimi]  luo teeman sivustolta (logo, brändivärit, kuvitettu tausta) ja tallentaa sen tälle kansiolle; nimen kanssa siirtää myös kansion istunnot sivupalkin osioon
  /customer-theme                              näyttää, mitä teemaa tämä kansio käyttää
  /customer-theme level <0-5|auto>             esikatselee näkymän tasoa; auto seuraa taas kontekstia (0-5 ja auto toimivat myös yksinään)
  /customer-theme off                          poistaa teeman tästä kansiosta
  /customer-theme help                         tämä ohje

Kontekstitasot
  Tausta vilkastuu, kun keskustelun konteksti täyttyy: taso 1 alkaen 15 %, 2 alkaen 30 %, 3 alkaen 45 %, 4 alkaen 60 %, 5 alkaen 75 %. Tasot 4 ja 5 näyttävät "ongelman" (myrsky, savusumu, täysi baari): on aika tiivistää tai aloittaa uusi istunto.

Hyvä tietää
  - Saman kansion uudet istunnot saavat teeman automaattisesti. Teemat pysyvät omalla koneellasi.
  - Teemat näkyvät työpöytäsovelluksessa (Code-välilehti) ja mobiilisovelluksessa, eivät päätteessä.
  - Vain PNG/JPG-muodossa olevat logot vektoroidaan paikallisesti vtracerilla; Claude kysyy ennen asennusta.
  - Sivupalkin kansion nimeä ei voi muuttaa: käytä osion nimeä.`,
}

const NAMES: Record<string, string> = {
  italian: 'it',
  italiano: 'it',
  finnish: 'fi',
  suomi: 'fi',
  english: 'en',
}

/** Picks the help text from a language setting or a locale such as `it-IT`. */
export const helpFor = (...hints: (string | undefined)[]): string => {
  for (const hint of hints) {
    if (hint === undefined || hint.trim() === '') {
      continue
    }
    const word = hint.trim().toLowerCase()
    const code = NAMES[word] ?? word.slice(0, 2)
    const text = HELP[code]
    if (text !== undefined) {
      return text
    }
  }

  return HELP.en as string
}
