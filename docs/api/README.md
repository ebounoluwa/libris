# 🌐 Documentation API — par domaine

[← Index documentation](../README.md)

La documentation de l'API est organisée **par domaine** dans ce dossier :
chaque domaine possède son propre sous-dossier avec son index, son guide et
un fichier par section d'API.

## Domaines

| Domaine                        | Description                                       | Endpoints implémentés                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------ | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [auth](./auth/README.md)       | Inscription, vérification d'email et sessions JWT | 11 (`POST /api/v1/auth/register`, `POST /api/v1/auth/verify-email`, `POST /api/v1/auth/resend-otp`, `POST /api/v1/auth/login`, `GET /api/v1/auth/me`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, `POST /api/v1/auth/change-password`, `POST /api/v1/auth/forgot-password`, `POST /api/v1/auth/verify-reset-code`, `POST /api/v1/auth/reset-password`) |
| [books](./books/README.md)     | Catalogue des livres                              | 5 (`GET /api/v1/books`, `GET /api/v1/books/:id`, `POST /api/v1/books`, `PATCH /api/v1/books/:id`, `DELETE /api/v1/books/:id`)                                                                                                                                                                                                                                       |
| [members](./members/README.md) | Gestion des membres emprunteurs                   | 6 (`GET /api/v1/members`, `GET /api/v1/members/:id`, `POST /api/v1/members`, `PATCH /api/v1/members/:id`, `PATCH /api/v1/members/:id/status`, `DELETE /api/v1/members/:id`)                                                                                                                                                                                         |
| [loans](./loans/README.md)     | Prêts, retours, amendes et historique             | 5 (`POST /api/v1/loans`, `POST /api/v1/loans/:id/return`, `GET /api/v1/loans`, `GET /api/v1/loans/:id`, `GET /api/v1/members/:id/loans`)                                                                                                                                                                                                                            |

## 📊 Statistiques

- **Total endpoints :** 27
- **Domaines :** 4 (`auth`, `books`, `members`, `loans`)

## Organisation d'un domaine

```text
docs/api/<domaine>/
├── README.md              # Index du domaine (vue d'ensemble, statistiques)
├── GUIDE.md               # Démarrage, exemples curl, tests
├── NN-<section>.md        # Un fichier par section d'API (endpoints)
└── 99-annexes.md          # Erreurs propres au domaine
```

## Référence transverse

- [Conventions de l'API](./conventions.md) — base URL, headers, formats, codes HTTP
- [Erreurs partagées](../errors/reference-erreurs.md) — enveloppe et codes d'erreur communs

> Seuls les endpoints **implémentés** sont documentés, conformément au
> [protocole de mise à jour](../internal/ai-update-protocol.md).
> Le périmètre cible du MVP (fonctionnalités à venir) est décrit dans les
> [spécifications](../specifications/README.md).
