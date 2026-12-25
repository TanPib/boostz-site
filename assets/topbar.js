// L'état du compte dans la barre du haut, sur Partenaires, Sources et Bêta :
// une personne connectée y lit « Mon compte » au lieu de « Se connecter ».
// L'accueil a le sien, plus complet, dans vitrine.js. Sans JavaScript, le lien
// « Se connecter » de la page reste, et il mène au même endroit.
import { session } from './api.js';

const s = session();
const lien = document.querySelector('.tb-cx');
if (lien && s && s.user) {
  const nom = document.createElement('span');
  nom.textContent = 'Mon compte';
  const rond = document.createElement('i');
  rond.setAttribute('aria-hidden', 'true');
  rond.textContent = String(s.user.pseudo || s.user.email || '?').charAt(0).toUpperCase();
  lien.className = 'tb-moi';
  lien.href = '/compte.html';
  lien.replaceChildren(nom, rond);
}
