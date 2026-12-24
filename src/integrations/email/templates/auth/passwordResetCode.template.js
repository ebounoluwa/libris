const { escapeHtml } = require("../../../../utils");
const { layout } = require("../layout");

/**
 * Produit le HTML de l'email contenant le code de réinitialisation du mot de passe.
 */
exports.passwordResetCode = function passwordResetCode({
  name,
  code,
  expiresInMinutes,
}) {
  // Toutes les valeurs dynamiques sont échappées avant insertion dans le HTML.
  return layout({
    title: "Réinitialisation de votre mot de passe",
    children: `
            <p>Bonjour <strong>${escapeHtml(name)}</strong>,</p>
            <p>Vous avez demandé la réinitialisation de votre mot de passe.</p>
            <p>Voici votre code de réinitialisation :</p>
            <p style="margin: 24px 0; font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #111827;">${escapeHtml(code)}</p>
            <p>Ce code est valable ${escapeHtml(expiresInMinutes)} minutes.</p>
            <p>Si vous n'êtes pas à l'origine de cette demande, ignorez cet email.</p>
        `,
  });
};
