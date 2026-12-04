# Vérificateur IA — « Info ou intox ? Les maths et l'IA à l'épreuve »

Module de vérification des faits intégré à SurfClean Tunisia (page
`/verificateur`, entrée de menu « Vérificateur IA » / « المدقق الذكي »).

Un utilisateur colle une information. Le module :

1. repère les éléments vérifiables du texte **sans IA** ;
2. cherche des sources en direct, si la recherche web est activée ;
3. fait analyser l'affirmation par Claude, avec une réponse structurée ;
4. calcule **côté serveur** un score pondéré et un verdict explicables ;
5. affiche séparément les preuves sourcées, l'interprétation de l'IA, ce
   qui n'est pas vérifié, et les limites de l'analyse.

> Le score mesure la **qualité des preuves disponibles**. Ce n'est **pas**
> une probabilité calibrée que l'information soit vraie.

## Architecture

```text
Navigateur (React)            Serveur SurfClean (Express)                API Claude
/verificateur ──POST /api/v1/factcheck/analyze──▶ auth + Origin + limites
                                │ 1. repérage local (règles fixes)
                                │ 2. recherche web (si activée) ─────────▶ web_search
                                │    → sources S1…Sn = URL réellement renvoyées
                                │ 3. analyse JSON (schéma imposé) ───────▶ messages
                                │ 4. nettoyage : sources inconnues et URL retirées
                                │ 5. score + verdict (fonctions pures)
                                │ 6. enregistrement (table FactCheck)
                ◀── résultat ───┘
```

| Fichier | Rôle |
| --- | --- |
| `services/factcheck/localSignals.js` | Repérage local sans IA (FR/AR) : nombres, dates et périodes, lieux (villes et spots en base), formulations absolues |
| `services/factcheck/ai.js` | Appels à Claude : recherche web, puis analyse structurée. Conversion des erreurs du SDK |
| `services/factcheck/sanitize.js` | Nettoyage de la réponse du modèle |
| `services/factcheck/scoring.js` | Pondérations, score, seuils et verdicts (fonctions pures) |
| `controllers/factcheck.js`, `routes/factcheck.router.js` | API `/api/v1/factcheck` |
| `client/src/pages/FactCheck.tsx`, `client/src/components/factcheck/` | Interface |
| `scripts/factcheck-demo.mjs` | Démonstration avec l'API réelle |

### API

| Méthode | Chemin | Accès | Rôle |
| --- | --- | --- | --- |
| GET | `/api/v1/factcheck/status` | public | Disponibilité, recherche web, pondérations, seuils |
| POST | `/api/v1/factcheck/analyze` | connecté | `{claim: 10 à 2000 caractères, lang: "fr" ou "ar"}` → analyse (201) |
| GET | `/api/v1/factcheck/history?page=` | connecté | Ses analyses (10 par page) |
| GET | `/api/v1/factcheck/history/:id` | connecté | Une de ses analyses (404 pour celle d'un autre) |
| DELETE | `/api/v1/factcheck/history/:id` | connecté | Supprimer une de ses analyses |

Codes d'erreur de l'analyse :

| Code | Statut | Signification |
| --- | --- | --- |
| `AI_DISABLED` | 503 | Aucune clé configurée |
| `AI_MISCONFIGURED` | 503 | Clé refusée, modèle inconnu, recherche web non autorisée… (détail dans les journaux du serveur) |
| `AI_BUSY` | 503 | Limite de débit de l'API Claude |
| `AI_UNAVAILABLE` | 503 | API injoignable, délai dépassé, erreur serveur |
| `AI_REFUSED` | 422 | Le modèle a refusé d'analyser le texte |
| `AI_BAD_RESPONSE` | 502 | Réponse incomplète ou illisible |
| `TOO_MANY_REQUESTS` | 429 | Limite par utilisateur (10 analyses par 15 minutes par défaut) |
| `DAILY_LIMIT` | 429 | Plafond global quotidien (200 par défaut) |

En cas d'erreur, rien n'est affiché comme résultat ni enregistré.

## Score mathématique explicable

L'IA note chaque critère de 0 à 100 et justifie chaque note. **Le
serveur** calcule ensuite la moyenne pondérée. Un score éventuellement
fourni par le modèle est ignoré.

| Critère | Clé | Poids |
| --- | --- | --- |
| Crédibilité des sources | `sourceCredibility` | 30 % |
| Preuves à l'appui | `evidence` | 25 % |
| Cohérence logique | `logic` | 20 % |
| Cohérence des chiffres et des dates | `numeric` | 15 % |
| Vérifiabilité | `verifiability` | 10 % |

```text
score = 0,30·s_sources + 0,25·s_preuves + 0,20·s_logique + 0,15·s_chiffres + 0,10·s_vérifiabilité
```

Le score affiché est arrondi à l'entier. L'interface montre pour chaque
critère le poids, la note et la contribution, ainsi que la formule avec les
valeurs réelles, pour que chacun puisse refaire le calcul.

### Verdicts

Les règles s'appliquent dans cet ordre (`decideVerdict`, constantes
`THRESHOLDS`) :

1. **Information trompeuse** : une source vérifiée contredit l'affirmation.
   Il faut le statut `contradicted`, une contradiction qui cite une source
   de la liste, et un score inférieur à 50.
2. **Information trompeuse** : exagération manifeste. Il faut au moins un
   élément suspect relevé, une note de logique ou de chiffres inférieure à
   40, et un score inférieur à 40.
3. **Information fiable** : il faut un score d'au moins 70, une note de
   preuves d'au moins 60, le statut `supported` **et au moins une source
   vérifiée en direct**.
4. **À vérifier** dans tous les autres cas.

Conséquences voulues :

- **L'absence de source ne rend jamais une information « trompeuse »** :
  sans contradiction ni exagération, le verdict reste « À vérifier ».
- **Sans recherche web, « fiable » est impossible** : aucune source n'a été
  vérifiée, quelle que soit l'opinion du modèle.

## Preuves, interprétation, non vérifié

| Type | Affiché comme | Condition |
| --- | --- | --- |
| `evidence` | « Preuves sourcées » | Cite au moins une source **de la liste du serveur**. Sinon, le serveur la classe « non vérifié » |
| `interpretation` | « Interprétation de l'IA » | Raisonnement ou connaissances générales du modèle |
| `unverified` | « Non vérifié » | Élément non vérifiable ici |

### Garanties contre les sources inventées

- **Origine des sources.** Les sources S1…Sn proviennent uniquement des
  blocs `web_search_tool_result` renvoyés par l'API : URL et titre réels,
  `http(s)` uniquement.
- **Origine des extraits.** Les extraits sont les `cited_text` des
  citations de l'API, rattachées à ces URL.
- **Citations filtrées.** Le modèle ne peut citer que des identifiants. Un
  identifiant inconnu est supprimé.
- **Pas d'URL dans le texte libre.** Toute URL écrite dans le texte libre
  est remplacée par « [lien retiré] ».
- **Absence de source signalée.** Sans recherche web, l'interface l'indique
  explicitement : « Aucune source vérifiée en direct ». Une limite
  `NO_WEB_SEARCH` est ajoutée par le serveur.

## Démonstration : trois exemples documentés

Les textes sont fixes : ce sont les boutons « Exemples de démonstration »
de la page, et le script `npm run factcheck:demo`. Aucune statistique n'y
figure. Les réponses d'un modèle de langage peuvent varier ; la
documentation fixe donc le **verdict attendu et ses raisons**, pas un score
exact.

### 1. Affirmation scientifiquement étayée

> Les déchets plastiques dans les océans se fragmentent en microplastiques,
> qui peuvent être ingérés par des organismes marins.

- Repérage local : rien. Pas de chiffre, de date, de lieu ni d'absolu.
- Analyse attendue : logique et vérifiabilité élevées ; chiffres neutres
  (aucun chiffre avancé) ; formulation prudente (« peuvent »).
- **Avec recherche web**, des sources scientifiques ou institutionnelles
  décrivent la fragmentation et l'ingestion. Verdict attendu :
  **Information fiable**.
- **Sans recherche web** : verdict attendu **À vérifier**, avec la limite
  « aucune source vérifiée ». La règle interdit « fiable » sans source.

### 2. Affirmation trompeuse ou exagérée

> Grâce à l'intelligence artificielle, tout le plastique des océans aura
> disparu d'ici deux ans.

- Repérage local : formulation absolue « tout », délai « d'ici deux ans ».
- Analyse attendue : éléments suspects (absolu, délai invraisemblable,
  causalité non démontrée : l'IA peut aider à repérer ou trier des
  déchets, elle ne les retire pas). Notes de logique et de chiffres
  faibles, score bas.
- Verdict attendu : **Information trompeuse**, par la règle « exagération »,
  avec ou sans recherche web.

### 3. Affirmation locale difficile à vérifier

> La plage de Boujaafar à Sousse est la plage la plus polluée de Tunisie
> cet été.

- Repérage local : lieux (Boujaafar, Sousse, Tunisie), superlatif « la
  plus », période « cet été ».
- Analyse attendue : contexte manquant (pollution mesurée comment ? quelle
  période exacte ? comparée à quelles plages ? selon quelle source ?), et
  probablement aucune donnée comparative publique.
- Verdict attendu : **À vérifier**, et **pas** « trompeuse », puisque
  l'absence de données ne prouve pas que l'affirmation est fausse.

### Lancer la démonstration

```bash
npm run factcheck:demo            # recherche web selon FACTCHECK_WEB_SEARCH
npm run factcheck:demo -- --web   # avec recherche web
npm run factcheck:demo -- --no-web
```

Le script appelle l'API réelle, ce qui a un coût, sans base de données. Il
**ajoute** les résultats obtenus à `docs/factcheck-demo-results.json`.

## Sécurité

- **Clé API côté serveur uniquement.** Le SDK lit `ANTHROPIC_API_KEY` ou le
  profil `ant auth login`. La clé n'apparaît ni dans le client, ni dans les
  réponses, ni dans les journaux. `/status` n'expose que des booléens et la
  formule.
- **Contrôle d'accès.**
  - L'analyse et l'historique exigent la session SurfClean (`sc_session`).
  - Les requêtes POST et DELETE vérifient l'en-tête `Origin` (protection
    CSRF existante).
  - L'historique est toujours filtré par `us_email` : une analyse d'un
    autre compte renvoie 404.
- **Coûts et abus.**
  - Limite par compte de 10 analyses par 15 minutes.
  - Plafond quotidien global de 200 analyses, compté en mémoire : il repart
    de zéro au redémarrage.
  - Au plus 5 recherches par analyse.
  - `max_tokens` et délai bornés : 90 s par appel, 1 nouvel essai.
  - Le texte fait au plus 2 000 caractères.
- **Injection de consignes.**
  - Le texte est délimité (`<affirmation>`) et déclaré comme donnée.
  - La réponse est contrainte par un schéma JSON, puis validée et filtrée
    par le serveur.
- **Affichage.** React échappe tout le texte. Les seuls liens sont les URL
  `http(s)` de la recherche, avec `rel="noopener noreferrer nofollow"`.
- **CSP inchangée.** Le navigateur n'appelle que `/api`.
- **Refus du modèle.** Le paramètre `fallbacks: "default"` (beta
  `server-side-fallback-2026-07-01`) relance la requête sur un autre modèle
  si le modèle principal décline. Si toute la chaîne refuse, l'API renvoie
  422 `AI_REFUSED`.
- **Données personnelles.**
  - La page et la politique de confidentialité indiquent que le texte est
    envoyé à Anthropic.
  - Les analyses sont conservées dans la table `FactCheck` avec
    `ON DELETE CASCADE` : elles sont supprimées avec le compte et peuvent
    être supprimées une à une.

## Configuration et déploiement

| Variable | Défaut | Rôle |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | vide | Clé de l'API Claude. Vide : module désactivé (503 `AI_DISABLED`) |
| `FACTCHECK_ENABLED` | vide | `true` : active le module avec un profil `ant auth login`. `false` : le désactive |
| `FACTCHECK_MODEL` | `claude-opus-5-5` | Modèle utilisé |
| `FACTCHECK_WEB_SEARCH` | `false` | `true` : recherche de sources en direct |
| `FACTCHECK_USER_LIMIT` | 10 | Analyses par compte et par 15 minutes |
| `FACTCHECK_DAILY_LIMIT` | 200 | Plafond global quotidien |

- **Base de données.** `npm run migrate` crée la table `FactCheck`
  (migration additive).
- **Recherche web.** Elle doit être autorisée pour l'organisation dans la
  Console Anthropic. Sinon, l'API refuse la requête et l'analyse renvoie
  503 `AI_MISCONFIGURED`.
- **Coût indicatif par analyse.**
  - Un appel au modèle sans recherche web, deux avec.
  - Tarif de Claude Opus 5.5 : 4 $ par million de jetons en entrée, 20 $
    en sortie.
  - Recherche web : 10 $ pour 1 000 recherches.
- **Nginx.** `deploy/nginx/surfclean-locations.conf` porte
  `proxy_read_timeout` à 120 s pour `/api/v1/factcheck/`, car une analyse
  peut durer jusqu'à une minute.

## Limites connues

- **Score non calibré.** Le score dépend des notes attribuées par un modèle
  de langage. Il n'est pas calibré statistiquement et peut varier d'une
  exécution à l'autre.
- **Couverture de la recherche.** Une affirmation très locale, comme celle
  de l'exemple 3, a rarement des sources en ligne : le résultat attendu est
  « À vérifier ».
- **Plafond quotidien local.** Le plafond global est compté en mémoire, sur
  un seul processus.
- **Extraits limités.** Les extraits de sources se limitent aux passages
  cités par l'API. Le contenu complet des pages n'est pas conservé.
