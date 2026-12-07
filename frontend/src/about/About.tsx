import type { Meta, Stats } from '../api'
import { fmt, formatDate, timeZoneLabel, type TimeZoneMode } from '../format'
import { href } from '../route'

interface Props {
  meta: Meta
  stats: Stats
  tz: TimeZoneMode
}

const DATA_URL = 'https://placedata.reddit.com/data'
const POST_URL = 'https://www.reddit.com/r/place/comments/txvk2d/rplace_datasets_april_fools_2022/'

// Moments checked in the dataset (UTC).
const LAST_COLORED_PIXEL = Date.UTC(2022, 3, 4, 22, 47, 40)
const MOD_RECTANGLE = { epoch: Date.UTC(2022, 3, 3, 23, 3, 29, 930), x: 316, y: 1786 }
const PALETTE_STEPS = [16, 24, 32]

function ExternalLink({ url, children }: { url: string; children: React.ReactNode }) {
  return (
    <a href={url} target="_blank" rel="noreferrer">
      {children}
    </a>
  )
}

export function About({ meta, stats, tz }: Props) {
  const date = (epoch: number) => formatDate(epoch, tz, 'full')
  const t = (epoch: number) => epoch - meta.t0EpochMs
  const end = meta.t0EpochMs + meta.endT
  const [, firstExpansion, secondExpansion] = meta.expansions
  const s = stats.summary

  return (
    <article className="about">
      <header className="card">
        <h2>À propos</h2>
        <p>
          Pendant le poisson d'avril 2022, Reddit a ouvert <strong>r/place</strong> : une toile commune sur laquelle
          chaque utilisateur pouvait poser un pixel de couleur, puis devait attendre avant d'en poser un autre. En un
          peu plus de 83 heures, {fmt.int(s.users)} comptes y ont posé {fmt.int(s.placements)} pixels. Seul, personne
          ne pouvait rien y dessiner de reconnaissable : chaque drapeau, logo ou personnage visible sur la toile finale
          est le travail de centaines ou de milliers de personnes coordonnées.
        </p>
        <p className="muted small">
          Les dates de cette page sont affichées en {timeZoneLabel(tz)} (réglable en haut à droite). Les valeurs
          marquées « données » ont été vérifiées dans le jeu de données lui-même.
        </p>
      </header>

      <section className="card" aria-labelledby="rules-title">
        <h2 id="rules-title">Les règles</h2>
        <ul className="facts-list">
          <li>
            <strong>Une toile, un pixel à la fois.</strong> Tout le monde dessine sur la même toile. Poser un pixel
            remplace la couleur précédente de cette case, quel que soit l'auteur.
          </li>
          <li>
            <strong>Un pixel toutes les 5 minutes.</strong> Après chaque pixel, il faut attendre avant d'en poser un
            autre. <span className="source">Données</span> 99,9 % des écarts entre deux pixels d'un même utilisateur
            durent au moins 300 secondes. On en trouve pourtant {fmt.int(10432)} plus courts, sur plus de 150 millions :
            le jeu de données ne dit pas pourquoi.
          </li>
          <li>
            <strong>Une toile qui s'agrandit.</strong> 1000 × 1000 pixels au départ, puis 2000 × 1000 le{' '}
            {date(meta.t0EpochMs + firstExpansion.t)}, puis 2000 × 2000 le {date(meta.t0EpochMs + secondExpansion.t)}.{' '}
            <span className="source">Données</span>
          </li>
          <li>
            <strong>Une palette qui s'élargit.</strong> {PALETTE_STEPS.join(', puis ')} couleurs : 8 nouvelles teintes
            arrivent avec chaque agrandissement. <span className="source">Données</span>
          </li>
          <li>
            <strong>Une modération.</strong> Les modérateurs pouvaient recouvrir un contenu inapproprié avec un
            rectangle de couleur unie. Ils l'ont fait {s.modRectangles} fois, par exemple le{' '}
            {date(MOD_RECTANGLE.epoch)} (
            <a href={href('timelapse', { t: t(MOD_RECTANGLE.epoch) + 60_000, x: MOD_RECTANGLE.x, y: MOD_RECTANGLE.y })}>
              voir
            </a>
            ). <span className="source">Données</span>
          </li>
          <li>
            <strong>Une fin en blanc.</strong> Dans les dernières heures, seule la couleur blanche est restée
            disponible : la toile s'est effacée progressivement. Le dernier pixel coloré a été posé le{' '}
            {date(LAST_COLORED_PIXEL)} (<a href={href('timelapse', { t: t(LAST_COLORED_PIXEL) + 1000 })}>voir la toile
            à cet instant</a>), le dernier pixel tout court le {date(end)}. <span className="source">Données</span>
          </li>
        </ul>
      </section>

      <section className="card" aria-labelledby="teams-title">
        <h2 id="teams-title">Dessiner à plusieurs milliers</h2>
        <p>
          Avec un pixel toutes les 5 minutes, un dessin de 100 × 100 pixels demanderait à une personne seule{' '}
          <strong>près de 35 jours</strong> sans dormir. Avec 10 000 personnes qui posent chacune le bon pixel au
          bon endroit, il apparaît en <strong>5 minutes</strong>. Tout l'enjeu de r/place est donc l'organisation :
          savoir quoi dessiner, où, et qui pose quel pixel.
        </p>

        <ol className="steps">
          <li>
            <h3>Se rassembler</h3>
            <p>
              Les communautés se forment autour d'un intérêt commun : un pays, un jeu vidéo, une équipe, un
              streamer, un subreddit. Elles se coordonnent hors de la toile, sur leur subreddit, sur des serveurs
              Discord et pendant des streams Twitch où des dizaines de milliers de spectateurs suivent les
              consignes en direct.
            </p>
          </li>
          <li>
            <h3>Choisir un emplacement et un modèle</h3>
            <p>
              Le groupe vise une zone libre ou peu défendue, puis dessine son œuvre pixel par pixel dans un
              <strong> modèle</strong> (template) : une image à l'échelle exacte, chaque pixel avec une couleur de la
              palette. Le modèle donne aussi les coordonnées où l'œuvre doit commencer.
            </p>
          </li>
          <li>
            <h3>Superposer le modèle à la toile</h3>
            <p>
              Des scripts de navigateur, appelés <strong>overlays</strong>, affichent le modèle en transparence
              par-dessus la toile. Chaque participant voit immédiatement les cases dont la couleur est fausse et y
              pose son pixel. Sans rien coordonner de plus, des milliers de personnes travaillent ainsi au même dessin
              sans se marcher dessus.
            </p>
          </li>
          <li>
            <h3>Défendre et réparer</h3>
            <p>
              Une œuvre n'est jamais finie : n'importe qui peut la dégrader, pixel par pixel. Les communautés
              maintiennent donc une présence permanente pour réparer les dégâts, jour et nuit, en se relayant entre
              fuseaux horaires. Le pixel le plus disputé de la toile a changé de couleur{' '}
              {fmt.int(stats.hotPixels[0].changes)} fois (
              <a href={href('timelapse', { x: stats.hotPixels[0].x, y: stats.hotPixels[0].y })}>voir</a>).
            </p>
          </li>
          <li>
            <h3>Négocier ses frontières</h3>
            <p>
              L'espace manque vite. Les voisins concluent des alliances, se partagent des bordures, intègrent
              parfois le dessin de l'autre dans le leur, ou s'entraident contre un ennemi commun. D'autres groupes
              attaquent : raids lancés par des streamers, conflits entre pays voisins, ou communautés comme « The
              Void » dont le but est de tout recouvrir de noir.
            </p>
          </li>
          <li>
            <h3>Automatiser, parfois</h3>
            <p>
              Certaines communautés ont distribué les tâches avec des outils qui indiquent à chaque participant le
              pixel à poser, voire le posent à sa place. L'automatisation complète par des bots relevait de la
              triche et a été très critiquée.
            </p>
          </li>
        </ol>

        <p className="muted small">
          Cette section s'appuie sur ce que les communautés ont raconté de l'événement, pas sur le jeu de données :
          celui-ci ne contient que des pixels, sans les échanges qui les ont précédés. Les traces de coordination
          s'y lisent pourtant : dans la vue Statistiques, le nombre de placements par tranche de 5 minutes suit
          presque exactement le nombre d'utilisateurs actifs, chacun posant au plus un pixel par tranche.
        </p>
      </section>

      <section className="card" aria-labelledby="data-title">
        <h2 id="data-title">Les données publiées par Reddit</h2>
        <p>
          Après l'événement, Reddit a publié l'intégralité de ses données dans{' '}
          <ExternalLink url={POST_URL}>un post sur r/place</ExternalLink>, en souhaitant que la communauté en tire
          des créations utiles et belles. Ce qui suit en reprend le contenu, traduit et résumé.
        </p>

        <h3>Images et vidéo</h3>
        <ul>
          <li>
            La toile au dernier moment avant le passage au blanc :{' '}
            <ExternalLink url={`${DATA_URL}/final_place.png`}>final_place.png</ExternalLink>, aussi en résolution
            ×2, ×3, ×4 et ×8 (
            {[2, 3, 4, 8].map((k, i) => (
              <span key={k}>
                {i > 0 && ', '}
                <ExternalLink url={`${DATA_URL}/final_place_${k}x.png`}>{k}x</ExternalLink>
              </span>
            ))}
            ).
          </li>
          <li>
            Le timelapse officiel de tout l'événement, en pleine résolution :{' '}
            <ExternalLink url={`${DATA_URL}/place_2022_official_timelapse.mp4`}>
              place_2022_official_timelapse.mp4
            </ExternalLink>
            .
          </li>
        </ul>

        <h3>Les placements de pixels</h3>
        <p>
          Chaque pixel posé pendant toute la durée de r/place figure dans un fichier CSV compressé, une ligne par
          pixel, avec quatre colonnes :
        </p>
        <div className="table-wrapper" tabIndex={0} role="region" aria-label="Colonnes du jeu de données">
          <table>
            <thead>
              <tr>
                <th scope="col">Colonne</th>
                <th scope="col">Contenu</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row" className="mono">timestamp</th>
                <td>date et heure UTC du placement</td>
              </tr>
              <tr>
                <th scope="row" className="mono">user_id</th>
                <td className="wrap">
                  identifiant haché de l'auteur. Ce n'est pas son identifiant Reddit : il permet seulement de relier
                  entre eux les pixels d'un même utilisateur.
                </td>
              </tr>
              <tr>
                <th scope="row" className="mono">pixel_color</th>
                <td>code hexadécimal de la couleur posée</td>
              </tr>
              <tr>
                <th scope="row" className="mono">coordinate</th>
                <td className="wrap">
                  position « x,y ». (0, 0) est le coin supérieur gauche, (1999, 0) le coin supérieur droit, (0, 1999)
                  et (1999, 1999) les coins inférieurs de la toile une fois entièrement agrandie.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>Exemple de ligne donné par Reddit :</p>
        <pre className="code">
          2022-04-03 17:38:22.252 UTC,yTrYCd4LUpBn4rIyNXkkW2+Fac5cQHK2lsDpNghkq0oPu9o//8oPZPlLM4CXQeEIId7l011MbHcAaLyqfhSRoA==,#FF3881,"0,0"
        </pre>
        <p className="muted small">
          Le post présente cette ligne comme le premier placement en (0, 0). Dans les données, le premier pixel posé
          sur cette case date en réalité du 1ᵉʳ avril à 12:46:59 UTC (en orange, #FFA800).
        </p>
        <p>
          Quand les modérateurs ont utilisé leur outil de rectangle, la coordonnée contient quatre valeurs au lieu
          de deux : « x1,y1,x2,y2 », coins supérieur gauche et inférieur droit. La couleur s'applique à toutes les
          cases entre ces deux points, bornes comprises.
        </p>

        <h3>Téléchargement</h3>
        <ul>
          <li>
            79 fichiers, de{' '}
            <ExternalLink url={`${DATA_URL}/canvas-history/2022_place_canvas_history-000000000000.csv.gzip`}>
              …000000000000.csv.gzip
            </ExternalLink>{' '}
            à{' '}
            <ExternalLink url={`${DATA_URL}/canvas-history/2022_place_canvas_history-000000000078.csv.gzip`}>
              …000000000078.csv.gzip
            </ExternalLink>
            , listés sur <ExternalLink url={`${DATA_URL}/canvas-history/index.html`}>une page d'index</ExternalLink>.
            C'est ce que télécharge cette application.
          </li>
          <li>
            Ou un seul gros fichier :{' '}
            <ExternalLink url={`${DATA_URL}/canvas-history/2022_place_canvas_history.csv.gzip`}>
              2022_place_canvas_history.csv.gzip
            </ExternalLink>
            .
          </li>
          <li>
            Les données de la précédente édition, en 2017, restent disponibles dans{' '}
            <ExternalLink url="https://www.reddit.com/r/redditdata/comments/6640ru/place_datasets_april_fools_2017/">
              un autre post
            </ExternalLink>
            .
          </li>
        </ul>
        <p className="muted small">
          Mise à jour du post : Reddit a corrigé après coup des coordonnées erronées dans les lignes des rectangles de
          modération, et ajouté les versions en haute résolution de l'image finale.
        </p>
      </section>
    </article>
  )
}
