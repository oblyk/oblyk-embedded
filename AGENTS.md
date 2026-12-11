

<!-- Source: .ruler/AGENTS.md -->

# AGENTS.md — oblyk-embedded

## Présentation

Application front « embarquable » d'**Oblyk** (oblyk.org) : elle affiche le topo d'une salle d'escalade (espaces, secteurs, voies/blocs, vidéos, plans 2D et scènes 3D) ou un **spray wall** de la salle (photo du mur, prises, blocs proposés) pour être intégrée :

- **en iframe** sur le site web d'une salle (`mode=iframe`, défaut) ;
- **en kiosque** sur une tablette dans la salle (`mode=kiosk`) : le logo Oblyk ouvre alors un QR code au lieu d'un lien.

Lecture seule : l'application consomme uniquement l'API publique `embedded` d'Oblyk (pas d'authentification, pas d'écriture).

## Stack

- Vue 3 (`<script setup>`, Composition API) + Vite 8
- Vuetify 4 (auto-import via `vite-plugin-vuetify`, thème `system`, icônes `@mdi/font`)
- Vue Router 5 (routes déclarées à la main), Vue I18n 11 (`legacy: false`), Pinia (installé, store vide)
- three.js (rendu 3D, `GLTFLoader`), `jsona` (désérialisation JSON:API), `qrcode.vue`, `panzoom` (zoom/déplacement du viewer de spray wall)
- Node 22 (`.nvmrc`), npm
- Déploiement : Cloudflare (`wrangler.toml`, assets statiques `./dist`, fallback SPA)

## Commandes

```bash
npm install
npm run dev          # serveur de dev sur http://localhost:4501
npm run build        # type-check (vue-tsc) + build Vite en parallèle → dist/
npm run type-check
npm run lint         # eslint (config eslint-config-vuetify, ts: true)
npm run lint:fix
npm run mcp          # ruler apply : régénère AGENTS.md… depuis .ruler/AGENTS.md
```

Il n'y a **pas de tests automatisés**. Pour valider une modification : `npm run lint` et `npm run build`, puis vérification manuelle dans le navigateur.

## Configuration

- `.env` (non versionné), modèle dans `.env.example` :
  - `VITE_OBLYK_API_BASE_URL` — URL de base de l'API Oblyk (ex. `http://localhost:3000` avec l'API Rails Oblyk en local).
  - `VITE_OBLYK_EMBEDDED_BASE_URL` — URL de base de cette application, utilisée par les pages d'intégration pour générer les URL d'iframe et de kiosque (ex. `http://localhost:4501` en local).
- Alias `@` → `src/`.

## Structure

```
src/
  main.ts                 point d'entrée (registerPlugins + styles)
  App.vue                 <v-app><v-main><router-view/>
  router/index.ts         routes manuelles (pages chargées en lazy)
  pages/
    index.vue             page d'accueil neutre (texte FR en dur)
    gym.vue               topo d'une salle : /gyms/:id/:name
    spray-wall.vue        spray wall et ses blocs : /gyms/:id/:name/spray-walls/:sprayWallId
    gym-integration-helper.vue  générateur d'URL/iframe : /gyms/:id/:name/integration-helper
  components/
    gyms/                 GymSpacesAndRoutes (panneau gauche), GymThreeD (salle en 3D)
    gymSpaces/            liste, plan 2D (Leaflet), 3D d'un espace, sélecteur
    gymRoutes/            liste, tri, fiche, photo, vidéos, cotation…
    gymSectors/, videos/ (OblykVideo), ui/ (logo, SvgIcon, OblykPoweredBy, OblykQrCodeDialog, bouton « Voir sur Oblyk »…)
    sprayWalls/           SprayWallRoutesPanel (panneau gauche : liste / fiche), SprayWallRouteViewer (photo + SVG + pan/zoom)
    sprayWallRoutes/      liste paginée, ligne, miniature SVG, tri, filtres (dialogue + chips), fiche d'un bloc
  composables/
    useThreeJs.js         scène/caméra/renderer/OrbitControls, resize, nettoyage mémoire
    useImageVariant.js    URL des variantes d'images + images par défaut
    useClimbingStyleIcons.js
    useSprayWallPanzoom.js     pan/zoom du viewer (panzoom), couleurs des prises, bas de la photo à l'écran
    useSprayWallHoldMarkers.js marqueurs départ / top des prises
    useEmbeddedStyle.js   paramètres theme / bg_color / bg_linear_deg
    useAutoReload.js      rechargement toutes les 15 min + compte à rebours
    useIdleReset.js       callback après N ms sans interaction (kiosque)
    useOblykUrl.js        oblykUrl(path) : URL absolue https://oblyk.org… (les app_path de l'API sont relatifs)
  services/oblykApi.js    wrapper fetch + Jsona (GET uniquement ; option { raw: true } pour du JSON non JSON:API)
  locales/fr.ts, en.ts    traductions (fr par défaut, fallback en)
  plugins/                vuetify, i18n, router, pinia
  styles/                 settings.scss (variables Vuetify), main.scss
  assets/oblyk-icons/     chemins SVG des icônes Oblyk
public/                   images et SVG par défaut (servis tels quels)
```

## API Oblyk

Toujours passer par `oblykApi.get(endpoint, params)` (`src/services/oblykApi.js`) : la réponse JSON:API est désérialisée par Jsona en objets à plat avec relations imbriquées. Les attributs restent en **snake_case** (`gym_spaces`, `representation_type`, `climbing_type`, `app_path`, `three_d_gltf_url`…).

Endpoints utilisés :

- `GET /api/embedded/gyms/:id.json`
- `GET /api/embedded/gyms/:gym_id/gym_routes.json`
- `GET /api/embedded/gyms/:gym_id/gym_routes/:id.json`
- `GET /api/embedded/gyms/:gym_id/spray_walls/:id.json` (inclut la salle avec son logo, le secteur, les prises, la photo ; seuls les spray walls publiés sont renvoyés, archivés compris)
- `GET /api/embedded/gyms/:gym_id/spray_walls/:spray_wall_id/spray_wall_routes.json` : 25 blocs par page, sans `meta` (fin de liste quand une page a moins de 25 blocs). Paramètres `page`, `order_by` (`opened_at` | `difficulty` | `ascents_count` | `likes_count` | `comments_count`, toujours l'envoyer), `direction` (`asc` | `desc`), `filters[]` (une chaîne JSON `{"type", "value"}` par filtre : `style`, `user`, `spray_wall_route_variants`, `hide_spray_wall_route_variants` avec `value: true` booléen, `spray_wall_hold`)
- `GET /api/embedded/gyms/:gym_id/spray_walls/:spray_wall_id/spray_wall_routes/:id.json` (inclut prises, vidéos et auteur avec avatar)
- `GET /api/embedded/gyms/:gym_id/spray_walls/:spray_wall_id/spray_wall_routes/available_filters.json` : JSON brut (pas JSON:API), à charger avec `{ raw: true }`

Les paramètres tableau (`filters`) sont envoyés en `filters[]=…`.

Images : utiliser `imageVariant(attachment, { fit, width, height, quality })` plutôt que de construire les URL à la main.

## Paramètres d'URL de la page salle et de la page spray wall

Lus dans `gym.vue` et `spray-wall.vue` (via `useEmbeddedStyle` pour le spray wall), produits par `gym-integration-helper.vue` pour la salle seulement (garder la salle et l'integration helper synchronisés ; le spray wall n'est pas encore dans l'integration helper) :

| Paramètre       | Valeurs                          | Effet                                  |
|-----------------|----------------------------------|----------------------------------------|
| `mode`          | `iframe` (défaut) \| `kiosk`     | lien Oblyk vs dialogue QR code         |
| `theme`         | `light` (défaut) \| `dark`       | thème Vuetify                          |
| `bg_color`      | couleurs séparées par `\|`       | fond uni (1 couleur) ou dégradé        |
| `bg_linear_deg` | angle, défaut `90`               | orientation du dégradé                 |

## Comportements à préserver

- **Rechargement automatique** de `gym.vue` toutes les 15 min (compte à rebours affiché 6 s avant), pour les kiosques allumés en continu.
- **3D** : `gym.representation_type === '3d'` → `GymThreeD`, sinon `GymSpaceList` ; idem par espace (`GymSpaceThreeD` / `GymSpacePlan`). Les vues sont dans `<keep-alive>`.
- three.js en usage long (kiosque) : réutiliser les matériaux, disposer géométries/matériaux (`removeObject`, `cleanupThreeJS`), retirer les listeners et `ResizeObserver` au démontage. Pixel ratio fixé à 2 (net sur écrans haute résolution). Libellés en `div` superposées au canvas (pas de texte 3D). Auto-rotation relancée après inactivité.
- **Responsive** : en dessous de 800 px, panneaux gauche/droite basculés via les classes `active-side--left|right`.
- Si la salle n'a qu'un seul espace, il est sélectionné d'office.

### Page spray wall (`spray-wall.vue`)

- Même rechargement automatique toutes les 15 min (`useAutoReload`).
- **Kiosque** : après 60 s sans interaction (`useIdleReset`), retour à l'état initial : fiche fermée, dialogues fermés, prise désélectionnée, viewer recentré, filtres et tri par défaut, liste en haut. En kiosque, le tri n'est pas mémorisé dans le `localStorage`.
- Tri par défaut : `opened_at` décroissant. Filtres et tri sont tenus par la page (le viewer et le panneau sont frères).
- **Desktop** : liste à gauche, viewer à droite (photo avec marge de 8 px et coins arrondis) ; le panneau de gauche est une carte de la hauteur de la page dont le contenu défile à l'intérieur (marges et coins arrondis toujours visibles). Survol d'un bloc → aperçu dans le viewer (seulement si l'écran gère le survol).
- **Mobile (≤ 800 px)** : viewer plein écran en fond, photo calée en haut ; la liste défile par-dessus (conteneur de défilement fixe, à 60 px du haut : `MOBILE_TOP_GAP` / `$mobile-top-gap`, à garder synchronisés). Elle démarre à mi-écran et ne descend jamais plus bas que le bas de la photo (au plus 90 % de l'écran) ; cette limite suit le zoom du viewer (événement `picture-bottom`).
- Viewer : clic sur une prise → filtre `spray_wall_hold` ; nouveau clic sur la même prise ou clic dans le vide → filtre retiré. `panzoom` et `ResizeObserver` sont libérés au démontage.
- Logo Oblyk (`OblykPoweredBy`) : lien en iframe, dialogue QR en kiosque, avec message et chips propres au spray wall. Sur mobile, icône seule en haut à gauche, et logo + nom en fin de liste (même dialogue).
- Bouton « Proposer un bloc » au-dessus de la liste, en kiosque uniquement (masqué en iframe et si archivé) : dialogue QR code vers la page de création d'un bloc sur Oblyk (`{app_path}/spray-wall-routes/new`). Les dialogues QR passent par `OblykQrCodeDialog` (`components/ui/`, aussi utilisé par `OblykPoweredBy`).
- Alerte quand le spray wall est archivé ; pas de gestion du brouillon (l'API ne renvoie pas les brouillons).

### Vidéos (`OblykVideo`, partagé avec la page salle)

- Fond : miniature très floutée, sur un gris semi-transparent tant qu'elle charge (loader dans le slot `placeholder` de `v-img`).
- Proportions des métadonnées si fournies, sinon de la miniature puis de la vidéo (les vidéos de spray wall n'ont ni dimensions ni durée dans `video_metadata`) ; hauteur limitée.
- Contrôles natifs uniquement pendant le plein écran ; barre de progression `#D1C4E9` semi-transparente, durée lue sur la vidéo si absente des métadonnées.

## Conventions de code

- Suivre le style existant ; ESLint `eslint-config-vuetify` fait foi (pas de point-virgule, guillemets simples, indentation 2 espaces dans `<script setup>`, espace avant les parenthèses des déclarations de fonctions, imports triés).
- Langage : les composants (`<script setup>`), composables et services sont en **JavaScript** ; le bootstrap est en TS (`main.ts`, plugins, router, locales, stores). Rester cohérent avec le fichier modifié ; ne pas migrer du JS en TS sans raison (`allowJs: true`, `checkJs: false`).
- Composants nommés en PascalCase, rangés par domaine (`gymRoutes/`, `gymSpaces/`…), **importés explicitement** (pas d'auto-import des composants).
- Communication entre composants éloignés par `provide`/`inject` avec des clés namespacées : `'Gym:switchGymSpace'`, `'Gym:switchGymSector'`, `'Gym:toggleActiveSide'`, `'GymSpaceAndRoutes:getRoute'`, `'GymSpaceAndRoutes:sortSwitch'`, `'GymSpaceAndRoutes:switchTab'` ; pour le spray wall : `'SprayWall:hoverRoute'`, `'SprayWall:selectHold'`, `'SprayWall:pushFilter'`, `'SprayWall:removeFilter'`, `'SprayWall:openOblykDialog'`, `'SprayWallRoutes:getRoute'`, `'SprayWallRoutes:switchTab'`. Réutiliser ce schéma plutôt que d'ajouter un store.
- Textes visibles : toujours via `$t(...)` / `useI18n`, en ajoutant la clé **dans `fr.ts` et `en.ts`**.
- Préférer les composants et classes utilitaires Vuetify ; styles spécifiques en `<style lang="scss">` dans le composant.
- Couleur de marque Oblyk : `#6200EA`.
- Messages de commit en français, courts, à l'impératif ou descriptifs (« Correction … », « Ajout … », « Amélioration … »).

## Points d'attention 

- `src/components/README.md` mentionne `unplugin-vue-components` : ce plugin **n'est pas installé**, les composants doivent être importés à la main.
- `src/pages/index.vue` contient du texte français en dur (non traduit).
- `gym.vue` n'utilise pas encore les composables extraits pour le spray wall (`useEmbeddedStyle`, `useAutoReload`, `OblykPoweredBy`) et son QR code kiosque encode un `app_path` relatif : à reprendre dans un projet dédié.
- `useImageVariant.js` renvoie `/svg/user-default-avatar.svg` pour un utilisateur sans avatar, mais ce fichier n'existe pas dans `public/svg/`.
- Instructions agents : la source est `.ruler/AGENTS.md` (dossier ignoré par git). `npm run mcp` (ruler, Node 22 requis) régénère `AGENTS.md` (racine, versionné) et `.trae/rules/project_rules.md`, et configure le serveur MCP Vuetify (`https://mcp.vuetifyjs.com/mcp`). Pas de `CLAUDE.md` : Claude Code lit `AGENTS.md` directement (agent `claude` de ruler redirigé vers `AGENTS.md` dans `.ruler/ruler.toml`, conservé pour `.mcp.json`). Ne pas créer de `CLAUDE.md` ni de `CLAUDE.local.md`, sinon `AGENTS.md` n'est plus lu. Ne pas modifier `AGENTS.md` à la racine à la main : il est écrasé à chaque exécution.
- Ne pas committer `.env`, `dist/`, `graphify-out/`.
