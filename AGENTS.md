

<!-- Source: .ruler/AGENTS.md -->

# AGENTS.md — oblyk-embedded

## Présentation

Application front « embarquable » d'**Oblyk** (oblyk.org) : elle affiche le topo d'une salle d'escalade (espaces, secteurs, voies/blocs, vidéos, plans 2D et scènes 3D) pour être intégrée :

- **en iframe** sur le site web d'une salle (`mode=iframe`, défaut) ;
- **en kiosque** sur une tablette dans la salle (`mode=kiosk`) : le logo Oblyk ouvre alors un QR code au lieu d'un lien.

Lecture seule : l'application consomme uniquement l'API publique `embedded` d'Oblyk (pas d'authentification, pas d'écriture).

## Stack

- Vue 3 (`<script setup>`, Composition API) + Vite 8
- Vuetify 4 (auto-import via `vite-plugin-vuetify`, thème `system`, icônes `@mdi/font`)
- Vue Router 5 (routes déclarées à la main), Vue I18n 11 (`legacy: false`), Pinia (installé, store vide)
- three.js (rendu 3D, `GLTFLoader`), `jsona` (désérialisation JSON:API), `qrcode.vue`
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
npm run mcp          # ruler apply : régénère AGENTS.md, CLAUDE.md… depuis .ruler/AGENTS.md
```

Il n'y a **pas de tests automatisés**. Pour valider une modification : `npm run lint` et `npm run build`, puis vérification manuelle dans le navigateur.

## Configuration

- `.env` (non versionné), modèle dans `.env.example` :
  - `VITE_OBLYK_API_BASE_URL` — URL de base de l'API Oblyk (ex. `http://localhost:3000` avec l'API Rails Oblyk en local).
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
    gym-integration-helper.vue  générateur d'URL/iframe : /gyms/:id/:name/integration-helper
  components/
    gyms/                 GymSpacesAndRoutes (panneau gauche), GymThreeD (salle en 3D)
    gymSpaces/            liste, plan 2D (Leaflet), 3D d'un espace, sélecteur
    gymRoutes/            liste, tri, fiche, photo, vidéos, cotation…
    gymSectors/, videos/, ui/ (logo, SvgIcon, bouton « Voir sur Oblyk »…)
  composables/
    useThreeJs.js         scène/caméra/renderer/OrbitControls, resize, nettoyage mémoire
    useImageVariant.js    URL des variantes d'images + images par défaut
    useClimbingStyleIcons.js
  services/oblykApi.js    wrapper fetch + Jsona (GET uniquement)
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

Images : utiliser `imageVariant(attachment, { fit, width, height, quality })` plutôt que de construire les URL à la main.

## Paramètres d'URL de la page salle

Lus dans `gym.vue` et produits par `gym-integration-helper.vue` (garder les deux synchronisés) :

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

## Conventions de code

- Suivre le style existant ; ESLint `eslint-config-vuetify` fait foi (pas de point-virgule, guillemets simples, indentation 2 espaces dans `<script setup>`, espace avant les parenthèses des déclarations de fonctions, imports triés).
- Langage : les composants (`<script setup>`), composables et services sont en **JavaScript** ; le bootstrap est en TS (`main.ts`, plugins, router, locales, stores). Rester cohérent avec le fichier modifié ; ne pas migrer du JS en TS sans raison (`allowJs: true`, `checkJs: false`).
- Composants nommés en PascalCase, rangés par domaine (`gymRoutes/`, `gymSpaces/`…), **importés explicitement** (pas d'auto-import des composants).
- Communication entre composants éloignés par `provide`/`inject` avec des clés namespacées : `'Gym:switchGymSpace'`, `'Gym:switchGymSector'`, `'Gym:toggleActiveSide'`, `'GymSpaceAndRoutes:getRoute'`, `'GymSpaceAndRoutes:sortSwitch'`, `'GymSpaceAndRoutes:switchTab'`. Réutiliser ce schéma plutôt que d'ajouter un store.
- Textes visibles : toujours via `$t(...)` / `useI18n`, en ajoutant la clé **dans `fr.ts` et `en.ts`**.
- Préférer les composants et classes utilitaires Vuetify ; styles spécifiques en `<style lang="scss">` dans le composant.
- Couleur de marque Oblyk : `#6200EA`.
- Messages de commit en français, courts, à l'impératif ou descriptifs (« Correction … », « Ajout … », « Amélioration … »).

## Points d'attention 

- `src/components/README.md` mentionne `unplugin-vue-components` : ce plugin **n'est pas installé**, les composants doivent être importés à la main.
- `src/pages/index.vue` contient du texte français en dur (non traduit).
- Instructions agents : la source est `.ruler/AGENTS.md` (dossier ignoré par git). `npm run mcp` (ruler, Node 22 requis) régénère `AGENTS.md` (racine, versionné), `CLAUDE.md` et `.trae/rules/project_rules.md`, et configure le serveur MCP Vuetify (`https://mcp.vuetifyjs.com/mcp`). Ne pas modifier `AGENTS.md` à la racine à la main : il est écrasé à chaque exécution.
- Ne pas committer `.env`, `dist/`, `graphify-out/`.
