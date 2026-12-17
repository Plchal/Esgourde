# 🎵 Esgourde
Application mobile collaborative où l'on vote, contrôle et édite ensemble la musique qui passe, en temps réel.

## Démarrer

Seul Docker est nécessaire pour lancer le projet :

```bash
make
```

`make` crée `.env` avec des secrets aléatoires, construit les images et attend que tous les services soient prêts :

| Service | Adresse |
|---|---|
| API | http://localhost:3000 |
| Swagger | http://localhost:3000/docs |
| Console RustFS (stockage audio) | http://localhost:9001 |
| Mailpit | http://localhost:8025 |

`make help` liste toutes les commandes.


## NestJs
Dans NestJs, la norme veux que chaque fonctionnalité vit dans son propre dossier sous `src/` et chaque fichier a son rôle:

Exemple pour l'authentification :

src/auth/
├── auth.module.ts        ← déclare la fonctionnalité
├── auth.controller.ts    ← reçoit les requêtes HTTP
├── auth.service.ts       ← contient la logique
├── auth.service.spec.ts  ← teste le service
└── dto/
    └── register.dto.ts   ← décrit les données d'une requête

La CLI de NestJS peut créer ces fichiers et les relier toute seule. Depuis backend/ :

npx nest generate module <nom>
npx nest generate service <nom>
npx nest generate controller <nom>


## Développer

Le shell Nix fournit Node.js et les outils (gitleaks, k6, ffmpeg, psql, redis-cli) :

```bash
nix develop .#dev
```

```bash
make install   # dépendances et hooks git
make dev       # services dans Docker, backend sur la machine en mode watch
make check     # format, lint, types, tests, couverture, e2e, gitleaks : comme la CI
make load      # test de charge k6 sur la stack lancée
```

Base de données (le schéma est dans [backend/prisma/schema.prisma](backend/prisma/schema.prisma)) :

```bash
make migration n=add_x   # crée et applique une migration à partir du schéma
make migrate             # applique les migrations en attente
make studio              # parcourt la base avec Prisma Studio
```

Avec `make`, les migrations sont appliquées automatiquement au démarrage, avant le backend.

Les commits suivent [Conventional Commits](https://conventionalcommits.org) (`npm run commit` pour être guidé). Avant chaque commit, un hook vérifie qu'aucun secret n'est indexé et lance les contrôles du projet modifié.

## CI/CD

- **CI** ([ci.yml](.github/workflows/ci.yml)), à chaque pull request vers `main` ou `dev` : gitleaks, messages de commit, format, lint, types, tests et couverture du backend, puis démarrage complet avec `make` et test de charge rapide.
- **CD** ([cd.yml](.github/workflows/cd.yml)), sur `main` et les tags `v*.*.*` : publie l'image du backend sur `ghcr.io`.



### With Nix

[Nix](https://nixos.org/) is a package manager that provides a reproducible, declarative development environment.

You can use Nix if you don't want to install Python directly. Please note that you won't be able to run the data visualization tools with Nix (Python is required in this case). 

Shell with the runtime tools (Python, uv):
```bash
nix develop
```

Shell with the development tools as well (linter, formatter, Node for the commit hooks):
```bash
nix develop .#dev
```

### Commit

This repository uses [Conventional Commits](https://conventionalcommits.org),
enforced by [Husky](https://typicode.github.io/husky/), [Commitizen](https://commitizen-tools.github.io/commitizen/) and [Commitlint](https://commitlint.js.org/).

```bash
npm ci
```

```bash
npm run commit
```

When Python files are staged, the `pre-commit` hook runs the type checker, the unit tests, the formatter and the linter, and rejects the commit
if one of them fails. The `commit-msg` hook rejects the commit when the message does not follow the convention.


