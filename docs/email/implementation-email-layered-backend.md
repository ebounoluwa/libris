# Implémentation de l'intégration email dans layered-backend-architecture

[← Guide générique](guide-integration-email.md) · [Index documentation](../README.md)

Cette note décrit l'implémentation **actuelle** de l'intégration email dans ce projet. Elle
complète le guide générique et couvre le branchement du code de vérification dans
l'inscription, son renvoi par `resend-otp` et le notifier associé.

## 1. Principes appliqués

- Les providers sont isolés derrière le contrat `sendMail({ from: { name, email }, to, subject, html })`.
- Le mailer normalise `from`, sélectionne le provider configuré et retourne `true`/`false`.
- Les templates sont des fonctions pures qui produisent du HTML échappé.
- Le notifier choisit le destinataire, le sujet et le template, sans accès base ni HTTP.
- Aucun controller ni service métier n'importe Nodemailer ou un SDK fournisseur.
- En test, un provider `fake` capture les emails sans contacter de serveur réel.

## 2. Arborescence implémentée

```text
src/
├── config/
│   ├── env.js                                  # Validation Joi des variables EMAIL_*
│   └── email.config.js                         # Configuration email validée
├── integrations/
│   ├── index.js                                # Barrel de la couche integrations
│   └── email/
│       ├── index.js                            # Barrel : sendEmail + templates
│       ├── mailer.js                           # createMailer(provider) + sendEmail()
│       ├── providers/
│       │   ├── index.js                        # Registre smtp / brevo (+ fake en test)
│       │   ├── smtp.provider.js                # Envoi SMTP via Nodemailer
│       │   └── brevo.provider.js               # Envoi via l'API HTTP Brevo
│       └── templates/
│           ├── index.js                        # Barrel des templates
│           ├── layout.js                       # Squelette HTML commun
│           ├── partials/
│           │   └── button.js                   # Bouton HTML réutilisable
│           └── auth/
│               ├── emailVerificationCode.template.js
│               └── passwordResetCode.template.js
├── services/
│   └── notifications/
│       ├── index.js                            # Barrel des notifiers
│       └── auth.notifier.js                    # Notifiers des codes de vérification et de réinitialisation
└── utils/
    ├── escapeHtml.util.js                      # Échappement HTML
    └── index.js                                # Barrel utils
```

## 3. Rôle des fichiers

| Fichier                                                                   | Responsabilité unique                                                                    |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `src/config/env.js`                                                       | Valider les variables `EMAIL_*` avec Joi et construire `config.email`                    |
| `src/config/email.config.js`                                              | Exposer la configuration email validée                                                   |
| `src/integrations/email/providers/smtp.provider.js`                       | Envoyer via SMTP avec un transport Nodemailer créé une seule fois                        |
| `src/integrations/email/providers/brevo.provider.js`                      | Envoyer via l'API HTTP Brevo (`fetch`)                                                   |
| `src/integrations/email/providers/index.js`                               | Enregistrer les providers disponibles (`fake` uniquement en test)                        |
| `src/integrations/email/mailer.js`                                        | Normaliser l'enveloppe, appeler le provider, journaliser l'échec                         |
| `src/integrations/email/templates/layout.js`                              | Fournir le squelette HTML commun                                                         |
| `src/integrations/email/templates/partials/button.js`                     | Fournir un bouton HTML réutilisable                                                      |
| `src/integrations/email/templates/auth/emailVerificationCode.template.js` | Produire le HTML du code de vérification                                                 |
| `src/integrations/email/templates/auth/passwordResetCode.template.js`     | Produire le HTML du code de réinitialisation du mot de passe                             |
| `src/services/notifications/auth.notifier.js`                             | Choisir destinataire, sujet et template des codes de vérification et de réinitialisation |
| `src/utils/escapeHtml.util.js`                                            | Neutraliser les caractères HTML dangereux                                                |

## 4. Configuration

Variables déclarées dans `.env.example` :

```dotenv
EMAIL_PROVIDER=smtp
EMAIL_FROM=contact@example.com
EMAIL_SENDER_NAME=API Bibliothèque

# SMTP
EMAIL_HOST=smtp.example.com
EMAIL_PORT=587
EMAIL_SECURE=false
EMAIL_USER=contact@example.com
EMAIL_PASS=mot_de_passe

# Brevo
# EMAIL_API_KEY=cle_api_brevo
```

Règles de validation au démarrage :

- `EMAIL_FROM` est requis et doit être un email valide.
- `EMAIL_SENDER_NAME` vaut `API Bibliothèque` par défaut.
- `EMAIL_PROVIDER` accepte `smtp` ou `brevo` (et `fake` uniquement en test, `NODE_ENV=test`).
- Avec `smtp`, `EMAIL_HOST`, `EMAIL_USER` et `EMAIL_PASS` sont requis ; `EMAIL_PORT`
  vaut `587` par défaut et `EMAIL_SECURE` vaut `false` par défaut.
- Avec `brevo`, `EMAIL_API_KEY` est requis.
- Les secrets ne sont jamais journalisés.

## 5. Flux d'envoi

```text
Notifier (auth.notifier.js)
    ↓ choisit destinataire, sujet et template
Template (emailVerificationCode.template.js)
    ↓ rend le HTML avec échappement
Mailer (sendEmail)
    ↓ construit from { name, email } et appelle le provider
Provider (smtp | brevo)
    ↓ envoie réellement le message
```

En cas d'échec du provider, le mailer journalise l'erreur et retourne `false`. Une erreur
d'envoi ne doit pas annuler une écriture déjà persistée (voir guide, anti-patterns).

## 6. Ajouter un email

1. Créer le template dans `src/integrations/email/templates/<domaine>/<evenement>.template.js`.
2. L'exporter dans `src/integrations/email/templates/index.js`.
3. Ajouter la fonction `notify...` dans `src/services/notifications/<domaine>.notifier.js`.
4. Déclencher le notifier depuis le service métier, jamais depuis le controller.
5. Ajouter les tests unitaires associés avec le fake provider.

## 7. Tests

- `tests/fakes/fake.provider.js` mémorise les messages dans `sent` et expose `reset()`.
- Les tests unitaires des providers, du mailer, des templates et du notifier se trouvent
  sous `tests/unit/integrations/` et `tests/unit/services/notifications/`.
- `.env.test.example` configure `EMAIL_PROVIDER=fake` pour éviter tout envoi réel.

## 8. Branchement à l'inscription

Lors de `POST /api/v1/auth/register`, le service d'authentification enchaîne :

1. `helpers.prepareRegistration(data)` — vérifie l'email, hache le mot de passe et assemble
   le payload utilisateur.
2. `repositories.createUser(...)` — crée l'utilisateur et renvoie sa projection publique.
3. `helpers.createEmailVerificationCode({ user })` — génère un code via
   `utils.generateOtpCode`, le hache avec argon2 (`utils.hashOtpCode`), calcule `expiresAt`
   avec `utils.addMinutes(new Date(), OTP_TTL_MINUTES)` et persiste un `OtpCode` (`purpose: EMAIL_VERIFICATION`,
   `attempts: 0`). Le code en clair n'est jamais stocké.
4. `notifications.notifyEmailVerificationCode({ user, code, expiresInMinutes })` — rend le
   template et appelle `sendEmail` via le provider configuré.

En cas d'échec d'envoi, le mailer journalise et retourne `false` : la réponse `201` et le
compte créé restent inchangés. Le contrat HTTP de `register` n'expose aucun champ
supplémentaire.

## 9. Renvoi du code de vérification

`POST /api/v1/auth/resend-otp` réutilise les mêmes primitives pour un compte non vérifié :
le helper invalide les anciens codes non consommés, génère et persiste un nouveau code,
puis `notifications.notifyEmailVerificationCode({ user, code, expiresInMinutes })` envoie
l'email. Pour un email inconnu ou un compte déjà vérifié, le helper renvoie `null` et le
notifier ne fait rien (réponse générique `200`). L'échec d'envoi reste journalisé sans
changer la réponse.

## 10. Réinitialisation du mot de passe

Le flux mot de passe oublié réutilise les mêmes primitives email :

1. `POST /api/v1/auth/forgot-password` appelle
   `helpers.preparePasswordResetRequest({ email })` : pour un email inconnu, le helper
   renvoie `null` et le notifier n'envoie rien (réponse générique `200 data: null`).
2. Pour un compte existant, le helper invalide les anciens OTP `PASSWORD_RESET` et reset
   tokens, puis `helpers.createPasswordResetCode({ user })` génère un code via
   `utils.generateOtpCode`, le hache avec `utils.hashOtpCode`, calcule `expiresAt`
   (`OTP_TTL_MINUTES`) et persiste un `OtpCode` (`purpose: PASSWORD_RESET`).
3. `notifications.notifyPasswordResetCode({ user, code, expiresInMinutes })` rend le
   template `passwordResetCode` et appelle `sendEmail` avec le sujet
   `Réinitialisation de votre mot de passe`.
4. En cas d'échec d'envoi, le mailer journalise et retourne `false` : la réponse `200` et la
   génération du code restent inchangées.

Après vérification du code par `verify-reset-code`, aucun autre email n'est envoyé : le
reset token opaque est renvoyé directement au client pour appeler `reset-password`.
