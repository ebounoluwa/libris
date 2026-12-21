// Table de correspondance des cinq caractères HTML sensibles.
const HTML_ESCAPES = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
};

/**
 * Neutralise les caractères HTML dangereux d'une valeur avant insertion.
 */
// Remplace chaque caractère sensible par son entité HTML équivalente.
exports.escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, (character) => HTML_ESCAPES[character]);
