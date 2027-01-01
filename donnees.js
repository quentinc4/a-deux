// Connexion et sauvegarde (Firebase). L'appli n'utilise que window.brancher(db) et window.etat(texte).
import { config } from './config.js';
const $ = i => document.getElementById(i), V = '12.17.1', U = 'https://www.gstatic.com/firebasejs/' + V + '/';
const ERR = {
  'auth/invalid-credential': 'Adresse mail ou mot de passe incorrect.', 'auth/invalid-email': "Cette adresse mail n'est pas valide.",
  'auth/too-many-requests': 'Trop d’essais. Réessaie dans quelques minutes.', 'auth/network-request-failed': 'Pas de connexion internet.'
};

async function lancer() {
  if (!config) { window.etat("La sauvegarde n'est pas encore configurée. Tu peux déjà parcourir les recettes."); return; }
  const [A, H, F] = await Promise.all(['app', 'auth', 'firestore'].map(m => import(U + 'firebase-' + m + '.js')));
  const app = A.initializeApp(config), auth = H.getAuth(app);
  const fs = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });

  // Une écriture est gardée sur le téléphone puis envoyée : sans réseau, on n'attend pas le serveur.
  const ecrire = p => Promise.race([p, new Promise(r => setTimeout(r, 2500))]);
  const requete = (nom, c = []) => ({
    where: (a, o, v) => requete(nom, [...c, F.where(a, o, v)]),
    orderBy: (a, s) => requete(nom, [...c, F.orderBy(a, s)]),
    limit: n => requete(nom, [...c, F.limit(n)]),
    onSnapshot: (ok, ko) => F.onSnapshot(F.query(F.collection(fs, nom), ...c), ok, ko)
  });
  const db = {
    collection: n => requete(n),
    doc: p => ({ set: v => ecrire(F.setDoc(F.doc(fs, p), v)), delete: () => ecrire(F.deleteDoc(F.doc(fs, p))) })
  };

  let branche = false;
  H.onAuthStateChanged(auth, u => {
    $('login').hidden = !!u; $('compte').hidden = !u;
    if (u) { $('qui').textContent = u.email; if (!branche) { branche = true; window.brancher(db); } }
    else if (branche) location.reload();
    else window.etat('');
  });
  const dire = e => { console.error(e); $('lE').textContent = ERR[e.code] || 'Ça n’a pas marché. Réessaie.'; };
  $('lF').addEventListener('submit', async e => {
    e.preventDefault(); $('lE').textContent = ''; $('lB').disabled = true;
    try { await H.signInWithEmailAndPassword(auth, $('lM').value.trim(), $('lP').value); $('lP').value = ''; } catch (x) { dire(x); } finally { $('lB').disabled = false; }
  });
  $('lO').onclick = async () => {
    const m = $('lM').value.trim();
    if (!m) { $('lE').textContent = "Écris d'abord ton adresse mail."; return; }
    try { await H.sendPasswordResetEmail(auth, m); $('lE').textContent = 'Si ce compte existe, un mail vient de partir.'; } catch (x) { dire(x); }
  };
  $('sortir').onclick = () => H.signOut(auth);

  // Reprise des données de la première version : fichier { "collection/id": {…} }
  $('reprise').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const d = Object.entries(JSON.parse(await f.text())).filter(([p, v]) => /^(profils|repas|plan|courses|seances|running|recettes|programmes)\/[\w-]+$/.test(p) && v && typeof v === 'object');
      for (const [p, v] of d) await F.setDoc(F.doc(fs, p), v);
      $('repriseT').textContent = d.length + ' éléments repris.';
    } catch (x) { console.error(x); $('repriseT').textContent = "Ce fichier n'a pas pu être repris."; }
    e.target.value = '';
  };
}
lancer().catch(e => { console.error(e); window.etat('Connexion impossible. Vérifie internet, puis rouvre l’appli.'); });
