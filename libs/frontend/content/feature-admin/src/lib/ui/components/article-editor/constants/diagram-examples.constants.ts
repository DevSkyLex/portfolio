import type { SiteLocale } from '@vfortin/content-web-data-access/admin';
import type { DiagramKindId } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-kind-id.type';

/**
 * Constant DIAGRAM_EXAMPLES
 *
 * @description
 * Source a new diagram starts from, in the language of its article: small, real and complete, so that its author changes
 * words rather than writes a syntax. Content and not interface: the language of the administration does not choose it.
 *
 * @type {Readonly<Record<DiagramKindId, Readonly<Record<SiteLocale, string>>>>}
 */
export const DIAGRAM_EXAMPLES: Readonly<
  Record<DiagramKindId, Readonly<Record<SiteLocale, string>>>
> = {
  architecture: {
    fr: `direction: right
description: Le navigateur charge le site et appelle l’API, qui lit et écrit dans la base de données.

visiteur: Visiteur {icon: browser; shape: person}

serveur: Serveur {
  icon: server
  site: Site {icon: angular; note: Angular}
  api: API {icon: nestjs; note: NestJS}
  base: Base de données {icon: postgresql; shape: store; note: PostgreSQL}
}

visiteur -> serveur.site: HTTPS
visiteur -> serveur.api: JSON
serveur.api -> serveur.base: SQL`,
    en: `direction: right
description: The browser loads the site and calls the API, which reads and writes in the database.

visitor: Visitor {icon: browser; shape: person}

server: Server {
  icon: server
  site: Site {icon: angular; note: Angular}
  api: API {icon: nestjs; note: NestJS}
  database: Database {icon: postgresql; shape: store; note: PostgreSQL}
}

visitor -> server.site: HTTPS
visitor -> server.api: JSON
server.api -> server.database: SQL`,
  },
  flowchart: {
    fr: `flowchart LR
  accDescr: Une demande complète est étudiée puis reçoit une réponse ; une demande incomplète revient à son auteur.

  demande([Demande reçue]) --> complete{Complète ?}
  complete -->|oui| etude[Étude]
  complete -->|non| retour[Retour à l’auteur]:::muted
  etude --> reponse([Réponse envoyée]):::success
  retour --> demande`,
    en: `flowchart LR
  accDescr: A complete request is reviewed, then answered; an incomplete one goes back to its author.

  request([Request received]) --> complete{Complete?}
  complete -->|yes| review[Review]
  complete -->|no| back[Back to the author]:::muted
  review --> answer([Answer sent]):::success
  back --> request`,
  },
  sequence: {
    fr: `sequenceDiagram
  accDescr: Le navigateur envoie les identifiants à l’API, qui cherche le compte et ouvre une session ou refuse.

  participant N as Navigateur
  participant A as API
  participant B as Base de données

  N->>A: Identifiants
  A->>B: Recherche du compte
  B-->>A: Compte
  alt Mot de passe correct
    A-->>N: Session ouverte
  else Mot de passe faux
    A-->>N: Erreur 401
  end`,
    en: `sequenceDiagram
  accDescr: The browser sends the credentials to the API, which looks for the account and opens a session or refuses.

  participant B as Browser
  participant A as API
  participant D as Database

  B->>A: Credentials
  A->>D: Account lookup
  D-->>A: Account
  alt Right password
    A-->>B: Session opened
  else Wrong password
    A-->>B: Error 401
  end`,
  },
  state: {
    fr: `stateDiagram-v2
  direction LR
  accDescr: Un article passe du brouillon à la relecture, puis revient au brouillon ou est publié.

  [*] --> Brouillon
  Brouillon --> Relecture : envoyer
  Relecture --> Brouillon : corriger
  Relecture --> Publié : valider
  Publié --> [*]`,
    en: `stateDiagram-v2
  direction LR
  accDescr: An article goes from draft to review, then back to draft or to publication.

  [*] --> Draft
  Draft --> Review : send
  Review --> Draft : correct
  Review --> Published : approve
  Published --> [*]`,
  },
  er: {
    fr: `erDiagram
  direction LR
  accDescr: Un client passe des commandes, et chaque commande contient au moins une ligne.

  CLIENT ||--o{ COMMANDE : passe
  COMMANDE ||--|{ LIGNE : contient

  CLIENT {
    uuid id PK
    text nom
    text email UK
  }
  COMMANDE {
    uuid id PK
    uuid client_id FK
    date creation
  }
  LIGNE {
    uuid commande_id FK
    text article
    int quantite
  }`,
    en: `erDiagram
  direction LR
  accDescr: A customer places orders, and each order contains at least one line.

  CUSTOMER ||--o{ ORDER : places
  ORDER ||--|{ LINE : contains

  CUSTOMER {
    uuid id PK
    text name
    text email UK
  }
  ORDER {
    uuid id PK
    uuid customer_id FK
    date created
  }
  LINE {
    uuid order_id FK
    text article
    int quantity
  }`,
  },
  class: {
    fr: `classDiagram
  direction LR
  accDescr: Un article et un projet sont deux publications ; un projet réunit plusieurs images.

  class Publication {
    +string titre
    +date parution
    +publier() void
  }
  class Projet {
    +string client
  }
  class Article {
    +int minutes
  }
  class Image {
    +string description
  }

  Publication <|-- Projet
  Publication <|-- Article
  Projet "1" --> "*" Image : contient`,
    en: `classDiagram
  direction LR
  accDescr: An article and a project are two publications; a project gathers several images.

  class Publication {
    +string title
    +date published
    +publish() void
  }
  class Project {
    +string client
  }
  class Article {
    +int minutes
  }
  class Image {
    +string description
  }

  Publication <|-- Project
  Publication <|-- Article
  Project "1" --> "*" Image : contains`,
  },
  mindmap: {
    fr: `mindmap
  root((Site))
    Contenu
      Projets
      Articles
    Technique
      Interface
      API
      Base de données
    Suivi
      Mesures
      Corrections`,
    en: `mindmap
  root((Site))
    Content
      Projects
      Articles
    Technology
      Interface
      API
      Database
    Follow-up
      Metrics
      Fixes`,
  },
  git: {
    fr: `gitGraph
  accDescr: Une branche part de main, reçoit deux commits, puis y revient avec la version 1.1.

  commit id: "Base"
  commit id: "Menu" tag: "v1.0"
  branch recherche
  commit id: "Index"
  commit id: "Page"
  checkout main
  commit id: "Correctif"
  merge recherche tag: "v1.1"
  commit id: "Textes"`,
    en: `gitGraph
  accDescr: A branch leaves main, receives two commits, then comes back to it with version 1.1.

  commit id: "Base"
  commit id: "Menu" tag: "v1.0"
  branch search
  commit id: "Index"
  commit id: "Page"
  checkout main
  commit id: "Fix"
  merge search tag: "v1.1"
  commit id: "Texts"`,
  },
  timeline: {
    fr: `timeline TD
  Janvier : Entretiens : Maquettes
  Mars : Premier prototype
  Mai : Version d’essai : Premiers retours
  Septembre : Mise en ligne`,
    en: `timeline TD
  January : Interviews : Mockups
  March : First prototype
  May : Trial version : First feedback
  September : Launch`,
  },
  gantt: {
    fr: `gantt
  accDescr: Conception en janvier, développement jusqu’à mi-février, puis recette et mise en ligne.
  title Planning du projet
  dateFormat YYYY-MM-DD

  section Conception
  Maquettes : done, maquettes, 2026-01-05, 12d
  Contenus : done, contenus, after maquettes, 8d

  section Développement
  Interface : active, interface, after maquettes, 20d
  API : api, 2026-01-19, 18d

  section Lancement
  Recette : crit, recette, after interface, 7d
  Mise en ligne : milestone, after recette, 0d`,
    en: `gantt
  accDescr: Design in January, development until mid-February, then acceptance and launch.
  title Project schedule
  dateFormat YYYY-MM-DD

  section Design
  Mockups : done, mockups, 2026-01-05, 12d
  Content : done, content, after mockups, 8d

  section Development
  Interface : active, interface, after mockups, 20d
  API : api, 2026-01-19, 18d

  section Launch
  Acceptance : crit, acceptance, after interface, 7d
  Launch : milestone, after acceptance, 0d`,
  },
  kanban: {
    fr: `kanban
  afaire[À faire]
    export[Export PDF]
    theme[Thème clair]
  encours[En cours]
    recherche[Recherche]
  fait[Fait]
    accueil[Page d’accueil]
    contact[Formulaire de contact]`,
    en: `kanban
  todo[To do]
    export[PDF export]
    theme[Light theme]
  doing[In progress]
    search[Search]
  done[Done]
    home[Home page]
    contact[Contact form]`,
  },
  xychart: {
    fr: `xychart
  accDescr: Les visites passent de 320 en janvier à 1 120 en juin.
  title "Visites par mois"
  x-axis ["janv.", "févr.", "mars", "avr.", "mai", "juin"]
  y-axis "Visites" 0 --> 1200
  bar [320, 410, 560, 780, 940, 1120]`,
    en: `xychart
  accDescr: Visits go from 320 in January to 1,120 in June.
  title "Visits per month"
  x-axis ["Jan", "Feb", "Mar", "Apr", "May", "Jun"]
  y-axis "Visits" 0 --> 1200
  bar [320, 410, 560, 780, 940, 1120]`,
  },
  pie: {
    fr: `pie showData
  accDescr: TypeScript forme 68 % du code, devant HTML, SQL et le reste.
  title Langages du projet
  "TypeScript" : 68
  "HTML" : 17
  "SQL" : 10
  "Autres" : 5`,
    en: `pie showData
  accDescr: TypeScript makes up 68% of the code, ahead of HTML, SQL and the rest.
  title Languages of the project
  "TypeScript" : 68
  "HTML" : 17
  "SQL" : 10
  "Others" : 5`,
  },
  quadrant: {
    fr: `quadrantChart
  accDescr: La recherche, utile et peu coûteuse, vient en premier ; l’application mobile attend.
  title Priorités de la prochaine version
  x-axis Peu d’effort --> Beaucoup d’effort
  y-axis Peu utile --> Très utile
  quadrant-1 À planifier
  quadrant-2 À faire d’abord
  quadrant-3 Plus tard
  quadrant-4 À éviter
  Recherche: [0.3, 0.8]
  Export PDF: [0.7, 0.65]
  Thème clair: [0.25, 0.3]
  Application mobile: [0.8, 0.3]`,
    en: `quadrantChart
  accDescr: Search, useful and cheap, comes first; the mobile application waits.
  title Priorities of the next version
  x-axis Little effort --> Much effort
  y-axis Less useful --> Very useful
  quadrant-1 To plan
  quadrant-2 To do first
  quadrant-3 Later
  quadrant-4 To avoid
  Search: [0.3, 0.8]
  PDF export: [0.7, 0.65]
  Light theme: [0.25, 0.3]
  Mobile app: [0.8, 0.3]`,
  },
  sankey: {
    fr: `sankey
Visiteurs,Accueil,600
Visiteurs,Articles,400
Accueil,Projets,450
Accueil,Sortie,150
Articles,Projets,250
Articles,Sortie,150
Projets,Contact,180
Projets,Sortie,520`,
    en: `sankey
Visitors,Home,600
Visitors,Articles,400
Home,Projects,450
Home,Exit,150
Articles,Projects,250
Articles,Exit,150
Projects,Contact,180
Projects,Exit,520`,
  },
};
