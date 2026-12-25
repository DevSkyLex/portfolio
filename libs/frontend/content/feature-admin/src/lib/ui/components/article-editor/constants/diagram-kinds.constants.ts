import {
  lucideArrowRightLeft,
  lucideBlocks,
  lucideChartColumn,
  lucideChartGantt,
  lucideChartPie,
  lucideCircleDot,
  lucideClock,
  lucideDatabase,
  lucideGitBranch,
  lucideGrid2x2,
  lucideServer,
  lucideSquareKanban,
  lucideWaves,
  lucideWaypoints,
  lucideWorkflow,
} from '@ng-icons/lucide';
import { DIAGRAM_EXAMPLES } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/constants/diagram-examples.constants';
import type { DiagramKind } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-kind.interface';
import type { DiagramMemoLine } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-memo-line.interface';

/** Pages of the official documentation of Mermaid. */
const SYNTAX: string = 'https://mermaid.js.org/syntax/';

/** The sentence that a reader who does not see the drawing gets; the kinds without it ignore or draw the line. */
const DESCRIPTION: DiagramMemoLine = {
  code: 'accDescr: …',
  text: $localize`:@@admin.article.diagram.memo.description:La phrase lue à la place du dessin.`,
};

const TITLE: DiagramMemoLine = {
  code: 'title …',
  text: $localize`:@@admin.article.diagram.memo.title:Un titre au-dessus du dessin.`,
};

const DIRECTION: DiagramMemoLine = {
  code: 'direction LR',
  text: $localize`:@@admin.article.diagram.memo.direction:De gauche à droite\u00a0; sans cette ligne, de haut en bas.`,
};

/**
 * Constant ARCHITECTURE_KIND
 *
 * @description
 * Architecture of the site (D40), the kind that the content service lays out.
 *
 * @type {DiagramKind}
 */
export const ARCHITECTURE_KIND: DiagramKind = {
  id: 'architecture',
  language: 'architecture',
  label: $localize`:@@admin.article.diagram.kind.architecture:Architecture`,
  hint: $localize`:@@admin.article.diagram.kind.architecture.hint:Services, bases de données et liens, avec leurs logos.`,
  icon: lucideServer,
  headers: [],
  example: DIAGRAM_EXAMPLES.architecture,
  syntax: null,
  colours: false,
  memo: [
    {
      code: 'api: Mon API',
      text: $localize`:@@admin.article.diagram.memo.architecture.node:Un élément\u00a0: son nom, pour les liens, puis son texte.`,
    },
    {
      code: '{icon: nginx; note: TLS}',
      text: $localize`:@@admin.article.diagram.memo.architecture.attributes:Après le texte\u00a0: son logo et une précision.`,
    },
    {
      code: '{shape: store}',
      text: $localize`:@@admin.article.diagram.memo.architecture.shape:Sa forme\u00a0: card, store pour un stockage, person pour une personne.`,
    },
    {
      code: 'vps: Serveur {\n  icon: server\n  api: API\n}',
      text: $localize`:@@admin.article.diagram.memo.architecture.group:Un groupe\u00a0: son logo, s’il en a un, puis ses éléments. Trois niveaux au plus.`,
    },
    {
      code: 'site -> api: HTTPS',
      text: $localize`:@@admin.article.diagram.memo.architecture.link:Un lien et son texte\u00a0; <-> dans les deux sens, -- sans flèche.`,
    },
    {
      code: 'a -> b {style: dashed}',
      text: $localize`:@@admin.article.diagram.memo.architecture.dashed:Un lien en pointillés.`,
    },
    {
      code: 'vps.api',
      text: $localize`:@@admin.article.diagram.memo.architecture.path:Un élément d’un groupe, vu du dehors.`,
    },
    {
      code: 'direction: down',
      text: $localize`:@@admin.article.diagram.memo.architecture.direction:De haut en bas\u00a0; right, de gauche à droite.`,
    },
    {
      code: 'description: …',
      text: $localize`:@@admin.article.diagram.memo.architecture.description:La phrase affichée sous le schéma, demandée pour publier.`,
    },
    {
      code: '# note',
      text: $localize`:@@admin.article.diagram.memo.architecture.comment:Une note pour vous, jamais dessinée.`,
    },
  ],
};

/**
 * Constant MERMAID_KINDS
 *
 * @description
 * Kinds of Mermaid diagram that the site draws well in both themes, each one looked at in its real renderer: how something
 * works, then time and figures. Left out: `radar` cuts its labels, `journey`, `C4`, `architecture-beta`, `packet`, `block`
 * and `treemap` do not follow the theme.
 *
 * @type {readonly DiagramKind[]}
 */
export const MERMAID_KINDS: readonly DiagramKind[] = [
  {
    id: 'flowchart',
    language: 'mermaid',
    label: $localize`:@@admin.article.diagram.kind.flowchart:Organigramme`,
    hint: $localize`:@@admin.article.diagram.kind.flowchart.hint:Des étapes, des choix et le chemin entre eux.`,
    icon: lucideWorkflow,
    headers: ['flowchart', 'graph', 'flowchart-elk'],
    example: DIAGRAM_EXAMPLES.flowchart,
    syntax: `${SYNTAX}flowchart.html`,
    colours: true,
    memo: [
      {
        code: 'flowchart LR',
        text: $localize`:@@admin.article.diagram.memo.flowchart.direction:De gauche à droite\u00a0; TD, de haut en bas.`,
      },
      {
        code: 'a[Texte]',
        text: $localize`:@@admin.article.diagram.memo.flowchart.box:Une boîte\u00a0: son nom, pour les flèches, puis son texte.`,
      },
      {
        code: 'a([…])  a{…}  a[(…)]',
        text: $localize`:@@admin.article.diagram.memo.flowchart.shapes:Un début ou une fin, un choix, une base de données.`,
      },
      {
        code: 'a -->|oui| b',
        text: $localize`:@@admin.article.diagram.memo.flowchart.arrow:Une flèche et son texte\u00a0; -.-> en pointillés, --- sans pointe.`,
      },
      {
        code: 'a["Prix (HT)"]',
        text: $localize`:@@admin.article.diagram.memo.flowchart.quotes:Des guillemets dès que le texte contient des parenthèses.`,
      },
      {
        code: 'subgraph Titre\n  a --> b\nend',
        text: $localize`:@@admin.article.diagram.memo.flowchart.group:Un cadre autour de plusieurs boîtes.`,
      },
      DESCRIPTION,
    ],
  },
  {
    id: 'sequence',
    language: 'mermaid',
    label: $localize`:@@admin.article.diagram.kind.sequence:Séquence`,
    hint: $localize`:@@admin.article.diagram.kind.sequence.hint:Qui parle à qui, et dans quel ordre.`,
    icon: lucideArrowRightLeft,
    headers: ['sequenceDiagram'],
    example: DIAGRAM_EXAMPLES.sequence,
    syntax: `${SYNTAX}sequenceDiagram.html`,
    colours: false,
    memo: [
      {
        code: 'participant A as API',
        text: $localize`:@@admin.article.diagram.memo.sequence.participant:Un participant\u00a0: son nom court, puis son texte.`,
      },
      {
        code: 'A->>B: Question',
        text: $localize`:@@admin.article.diagram.memo.sequence.message:Un message\u00a0; -->> en pointillés, pour une réponse.`,
      },
      {
        code: 'alt Cas\n  …\nelse Autre cas\n  …\nend',
        text: $localize`:@@admin.article.diagram.memo.sequence.alternative:Deux suites possibles.`,
      },
      {
        code: 'loop Chaque minute\n  …\nend',
        text: $localize`:@@admin.article.diagram.memo.sequence.loop:Une suite qui se répète.`,
      },
      {
        code: 'Note over A,B: …',
        text: $localize`:@@admin.article.diagram.memo.sequence.note:Une note au-dessus de deux participants.`,
      },
      DESCRIPTION,
    ],
  },
  {
    id: 'state',
    language: 'mermaid',
    label: $localize`:@@admin.article.diagram.kind.state:États`,
    hint: $localize`:@@admin.article.diagram.kind.state.hint:Les états d’un élément et ce qui le fait changer.`,
    icon: lucideCircleDot,
    headers: ['stateDiagram-v2', 'stateDiagram'],
    example: DIAGRAM_EXAMPLES.state,
    syntax: `${SYNTAX}stateDiagram.html`,
    colours: true,
    memo: [
      DIRECTION,
      {
        code: '[*] --> A',
        text: $localize`:@@admin.article.diagram.memo.state.start:Le départ\u00a0; A --> [*], la fin.`,
      },
      {
        code: 'A --> B : action',
        text: $localize`:@@admin.article.diagram.memo.state.transition:Un passage et ce qui le provoque.`,
      },
      {
        code: 'state "En attente" as W',
        text: $localize`:@@admin.article.diagram.memo.state.name:Un état dont le texte a plusieurs mots.`,
      },
      {
        code: 'state A {\n  B --> C\n}',
        text: $localize`:@@admin.article.diagram.memo.state.nested:Des états à l’intérieur d’un état.`,
      },
      DESCRIPTION,
    ],
  },
  {
    id: 'er',
    language: 'mermaid',
    label: $localize`:@@admin.article.diagram.kind.er:Base de données`,
    hint: $localize`:@@admin.article.diagram.kind.er.hint:Des tables, leurs colonnes et leurs relations.`,
    icon: lucideDatabase,
    headers: ['erDiagram'],
    example: DIAGRAM_EXAMPLES.er,
    syntax: `${SYNTAX}entityRelationshipDiagram.html`,
    colours: false,
    memo: [
      DIRECTION,
      {
        code: 'A {\n  uuid id PK\n  text nom\n}',
        text: $localize`:@@admin.article.diagram.memo.er.table:Une table\u00a0: une colonne par ligne, son type puis son nom.`,
      },
      {
        code: 'PK  FK  UK',
        text: $localize`:@@admin.article.diagram.memo.er.keys:Après le nom\u00a0: clé primaire, clé étrangère, valeur unique.`,
      },
      {
        code: 'A ||--o{ B : verbe',
        text: $localize`:@@admin.article.diagram.memo.er.relation:Un A pour zéro, un ou plusieurs B.`,
      },
      {
        code: '||  o|  |{  o{',
        text: $localize`:@@admin.article.diagram.memo.er.counts:Un seul, zéro ou un, un ou plusieurs, zéro ou plusieurs.`,
      },
      DESCRIPTION,
    ],
  },
  {
    id: 'class',
    language: 'mermaid',
    label: $localize`:@@admin.article.diagram.kind.class:Classes`,
    hint: $localize`:@@admin.article.diagram.kind.class.hint:Des classes, leurs membres et leurs liens.`,
    icon: lucideBlocks,
    headers: ['classDiagram', 'classDiagram-v2'],
    example: DIAGRAM_EXAMPLES.class,
    syntax: `${SYNTAX}classDiagram.html`,
    colours: true,
    memo: [
      DIRECTION,
      {
        code: 'class A {\n  +string nom\n  +ouvrir() void\n}',
        text: $localize`:@@admin.article.diagram.memo.class.members:Une classe et ses membres, un par ligne.`,
      },
      {
        code: '+  -  #',
        text: $localize`:@@admin.article.diagram.memo.class.visibility:Devant un membre\u00a0: public, privé, protégé.`,
      },
      {
        code: 'A <|-- B',
        text: $localize`:@@admin.article.diagram.memo.class.inheritance:B hérite de A.`,
      },
      {
        code: 'A "1" --> "*" B : …',
        text: $localize`:@@admin.article.diagram.memo.class.link:Un lien, le nombre à chaque bout et son texte.`,
      },
      {
        code: 'A *-- B',
        text: $localize`:@@admin.article.diagram.memo.class.composition:B fait partie de A\u00a0; o-- s’il existe aussi sans lui.`,
      },
      DESCRIPTION,
    ],
  },
  {
    id: 'mindmap',
    language: 'mermaid',
    label: $localize`:@@admin.article.diagram.kind.mindmap:Carte mentale`,
    hint: $localize`:@@admin.article.diagram.kind.mindmap.hint:Une idée au centre et ses branches.`,
    icon: lucideWaypoints,
    headers: ['mindmap'],
    example: DIAGRAM_EXAMPLES.mindmap,
    syntax: `${SYNTAX}mindmap.html`,
    colours: false,
    memo: [
      {
        code: 'root((Centre))',
        text: $localize`:@@admin.article.diagram.memo.mindmap.root:L’idée du centre\u00a0; il n’y en a qu’une.`,
      },
      {
        code: '  Idée\n    Détail',
        text: $localize`:@@admin.article.diagram.memo.mindmap.branches:Deux espaces de plus placent une idée sous la précédente.`,
      },
      {
        code: 'a(…)  a((…))  a[…]',
        text: $localize`:@@admin.article.diagram.memo.mindmap.shapes:Un coin arrondi, un rond, un carré.`,
      },
    ],
  },
  {
    id: 'git',
    language: 'mermaid',
    label: $localize`:@@admin.article.diagram.kind.git:Branches Git`,
    hint: $localize`:@@admin.article.diagram.kind.git.hint:Des commits, des branches et leurs fusions.`,
    icon: lucideGitBranch,
    headers: ['gitGraph'],
    example: DIAGRAM_EXAMPLES.git,
    syntax: `${SYNTAX}gitgraph.html`,
    colours: false,
    memo: [
      {
        code: 'commit id: "Texte"',
        text: $localize`:@@admin.article.diagram.memo.git.commit:Un commit et son texte.`,
      },
      {
        code: 'commit tag: "v1.0"',
        text: $localize`:@@admin.article.diagram.memo.git.tag:Une étiquette, aussi sur une fusion.`,
      },
      {
        code: 'branch recherche',
        text: $localize`:@@admin.article.diagram.memo.git.branch:Crée une branche\u00a0: les commits suivants y vont.`,
      },
      {
        code: 'checkout main',
        text: $localize`:@@admin.article.diagram.memo.git.checkout:Revient sur une branche.`,
      },
      {
        code: 'merge recherche',
        text: $localize`:@@admin.article.diagram.memo.git.merge:Fusionne une branche dans la branche en cours.`,
      },
      DESCRIPTION,
    ],
  },
  {
    id: 'timeline',
    language: 'mermaid',
    label: $localize`:@@admin.article.diagram.kind.timeline:Frise chronologique`,
    hint: $localize`:@@admin.article.diagram.kind.timeline.hint:Des dates et ce qui s’y est passé.`,
    icon: lucideClock,
    headers: ['timeline'],
    example: DIAGRAM_EXAMPLES.timeline,
    syntax: `${SYNTAX}timeline.html`,
    colours: false,
    memo: [
      {
        code: 'timeline TD',
        text: $localize`:@@admin.article.diagram.memo.timeline.direction:De haut en bas\u00a0; timeline seul, de gauche à droite.`,
      },
      {
        code: '2026 : Refonte',
        text: $localize`:@@admin.article.diagram.memo.timeline.period:Une date et ce qui s’y est passé.`,
      },
      {
        code: '2026 : Refonte : Blog',
        text: $localize`:@@admin.article.diagram.memo.timeline.events:Plusieurs événements à la même date.`,
      },
      {
        code: 'section Avant',
        text: $localize`:@@admin.article.diagram.memo.timeline.section:Réunit les dates qui suivent.`,
      },
      TITLE,
    ],
  },
  {
    id: 'gantt',
    language: 'mermaid',
    label: $localize`:@@admin.article.diagram.kind.gantt:Planning (Gantt)`,
    hint: $localize`:@@admin.article.diagram.kind.gantt.hint:Des tâches et leur durée sur un calendrier.`,
    icon: lucideChartGantt,
    headers: ['gantt'],
    example: DIAGRAM_EXAMPLES.gantt,
    syntax: `${SYNTAX}gantt.html`,
    colours: false,
    memo: [
      {
        code: 'API : api, 2026-01-05, 12d',
        text: $localize`:@@admin.article.diagram.memo.gantt.task:Une tâche\u00a0: son nom court, son début, sa durée en jours.`,
      },
      {
        code: 'Tests : after api, 5d',
        text: $localize`:@@admin.article.diagram.memo.gantt.after:Une tâche qui commence après une autre.`,
      },
      {
        code: 'API : done, api, …',
        text: $localize`:@@admin.article.diagram.memo.gantt.states:En tête\u00a0: done, terminée\u00a0; active, en cours\u00a0; crit, importante.`,
      },
      {
        code: 'Fin : milestone, …, 0d',
        text: $localize`:@@admin.article.diagram.memo.gantt.milestone:Une étape, sans durée.`,
      },
      {
        code: 'section Conception',
        text: $localize`:@@admin.article.diagram.memo.gantt.section:Réunit les tâches qui suivent.`,
      },
      {
        code: 'dateFormat YYYY-MM-DD',
        text: $localize`:@@admin.article.diagram.memo.gantt.dates:La façon d’écrire les dates.`,
      },
      TITLE,
      DESCRIPTION,
    ],
  },
  {
    id: 'kanban',
    language: 'mermaid',
    label: $localize`:@@admin.article.diagram.kind.kanban:Tableau de tâches`,
    hint: $localize`:@@admin.article.diagram.kind.kanban.hint:Des cartes rangées par avancement.`,
    icon: lucideSquareKanban,
    headers: ['kanban'],
    example: DIAGRAM_EXAMPLES.kanban,
    syntax: `${SYNTAX}kanban.html`,
    colours: false,
    memo: [
      {
        code: '  fait[Fait]',
        text: $localize`:@@admin.article.diagram.memo.kanban.column:Une colonne\u00a0: son nom court, puis son titre.`,
      },
      {
        code: '    accueil[Page d’accueil]',
        text: $localize`:@@admin.article.diagram.memo.kanban.card:Une carte\u00a0: deux espaces de plus que sa colonne.`,
      },
    ],
  },
  {
    id: 'xychart',
    language: 'mermaid',
    label: $localize`:@@admin.article.diagram.kind.xychart:Graphique`,
    hint: $localize`:@@admin.article.diagram.kind.xychart.hint:Des barres ou une courbe.`,
    icon: lucideChartColumn,
    headers: ['xychart', 'xychart-beta'],
    example: DIAGRAM_EXAMPLES.xychart,
    syntax: `${SYNTAX}xyChart.html`,
    colours: false,
    memo: [
      {
        code: 'x-axis ["janv.", "févr."]',
        text: $localize`:@@admin.article.diagram.memo.xychart.x:Les noms sous les barres.`,
      },
      {
        code: 'y-axis "Visites" 0 --> 100',
        text: $localize`:@@admin.article.diagram.memo.xychart.y:Le titre de l’axe vertical, son début et sa fin.`,
      },
      {
        code: 'bar [30, 80]',
        text: $localize`:@@admin.article.diagram.memo.xychart.bar:Des barres\u00a0; line, une courbe.`,
      },
      {
        code: 'xychart horizontal',
        text: $localize`:@@admin.article.diagram.memo.xychart.horizontal:Couche les barres.`,
      },
      TITLE,
      DESCRIPTION,
    ],
  },
  {
    id: 'pie',
    language: 'mermaid',
    label: $localize`:@@admin.article.diagram.kind.pie:Répartition`,
    hint: $localize`:@@admin.article.diagram.kind.pie.hint:Les parts d’un tout, en camembert.`,
    icon: lucideChartPie,
    headers: ['pie'],
    example: DIAGRAM_EXAMPLES.pie,
    syntax: `${SYNTAX}pie.html`,
    colours: false,
    memo: [
      {
        code: '"SQL" : 10',
        text: $localize`:@@admin.article.diagram.memo.pie.part:Une part et sa valeur\u00a0; les pourcentages se calculent seuls.`,
      },
      {
        code: 'pie showData',
        text: $localize`:@@admin.article.diagram.memo.pie.showData:Écrit aussi les valeurs dans la légende.`,
      },
      TITLE,
      DESCRIPTION,
    ],
  },
  {
    id: 'quadrant',
    language: 'mermaid',
    label: $localize`:@@admin.article.diagram.kind.quadrant:Priorités`,
    hint: $localize`:@@admin.article.diagram.kind.quadrant.hint:Des idées placées sur deux axes, comme l’effort et l’utilité.`,
    icon: lucideGrid2x2,
    headers: ['quadrantChart'],
    example: DIAGRAM_EXAMPLES.quadrant,
    syntax: `${SYNTAX}quadrantChart.html`,
    colours: false,
    memo: [
      {
        code: 'Recherche: [0.3, 0.8]',
        text: $localize`:@@admin.article.diagram.memo.quadrant.point:Un point, de 0 à 1 vers la droite, puis vers le haut.`,
      },
      {
        code: 'x-axis Peu --> Beaucoup',
        text: $localize`:@@admin.article.diagram.memo.quadrant.axis:Les deux bouts de l’axe horizontal\u00a0; y-axis, du vertical.`,
      },
      {
        code: 'quadrant-1 À planifier',
        text: $localize`:@@admin.article.diagram.memo.quadrant.names:Le nom des cases\u00a0: 1 en haut à droite, puis 2, 3 et 4 en tournant vers la gauche.`,
      },
      TITLE,
      DESCRIPTION,
    ],
  },
  {
    id: 'sankey',
    language: 'mermaid',
    label: $localize`:@@admin.article.diagram.kind.sankey:Flux`,
    hint: $localize`:@@admin.article.diagram.kind.sankey.hint:Des quantités qui passent d’une étape à l’autre.`,
    icon: lucideWaves,
    headers: ['sankey', 'sankey-beta'],
    example: DIAGRAM_EXAMPLES.sankey,
    syntax: `${SYNTAX}sankey.html`,
    colours: false,
    memo: [
      {
        code: 'Accueil,Contact,150',
        text: $localize`:@@admin.article.diagram.memo.sankey.flow:D’où, vers où, et combien.`,
      },
      {
        code: '"Projets, blog",Contact,80',
        text: $localize`:@@admin.article.diagram.memo.sankey.quotes:Des guillemets quand un nom contient une virgule.`,
      },
    ],
  },
];
