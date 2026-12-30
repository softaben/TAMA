// Propriétés du script à remplir (Paramètres du projet > Propriétés du script) :
// API_KEY     : apiKey dans firebaseConfig (fichier index.html)
// FB_EMAIL    : email d'un compte admin de l'application
// FB_PASSWORD : mot de passe de ce compte
// Les destinataires se règlent dans Config.gs
const DB = 'https://tama-b4f63-default-rtdb.firebaseio.com';

function verifierDemandes() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  const store = PropertiesService.getScriptProperties();
  const p = store.getProperties();

  const auth = JSON.parse(UrlFetchApp.fetch(
    'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + p.API_KEY,
    { method: 'post', contentType: 'application/json',
      payload: JSON.stringify({ email: p.FB_EMAIL, password: p.FB_PASSWORD, returnSecureToken: true }) }
  ).getContentText());

  const data = JSON.parse(UrlFetchApp.fetch(DB + '/demandesGlobales.json?auth=' + auth.idToken).getContentText()) || {};
  const premier = !p.INIT; // premier passage : on mémorise sans envoyer

  Object.keys(data).forEach(function (id) {
    const d = data[id];
    const avant = p['D_' + id];
    if (avant === d.statut) return;

    if (!premier) {
      const type = d.type === 'carburant' ? 'carburant' : 'retrait';
      let sujet = '';
      if (!avant) sujet = 'Nouvelle demande de ' + type;
      else if (d.statut === 'valide') sujet = 'Demande de ' + type + ' acceptée';
      else if (d.statut === 'refuse') sujet = 'Demande de ' + type + ' refusée';

      if (sujet) {
        const dest = CONFIG.ADMIN_MAIL.split(',').map(function (x) { return x.trim(); });
        const m = d.fromEmail || '';
        if (CONFIG.AVERTIR_DEMANDEUR && avant && m && !m.endsWith('.local') && dest.indexOf(m) < 0) dest.push(m);
        const corps = sujet + '\nDe : ' + (d.fromNom || '') + (d.montant ? '\nMontant : ' + d.montant + ' DH' : '');
        MailApp.sendEmail(dest.join(','), 'TAMA - ' + sujet, corps);
      }
    }
    store.setProperty('D_' + id, String(d.statut));
  });

  store.setProperty('INIT', '1');
}
