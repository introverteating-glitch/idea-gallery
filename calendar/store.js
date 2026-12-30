// Where the calendar is kept: Google account + Firestore, or this browser only (demo).
(function () {
  'use strict';
  const clone = x => JSON.parse(JSON.stringify(x));
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  function Local(sample) {
    const KEY = 'our-calendar-demo-1';
    let data, cb = () => {};
    try { data = JSON.parse(localStorage.getItem(KEY)); } catch {}
    if (!data || !data.space) data = sample();
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {} cb(clone(data)); };
    return {
      demo: true, newId,
      start(f) { cb = d => f({ state: 'ready', data: d, me: data.me || 'a' }); cb(clone(data)); },
      async saveSpace(patch) { Object.assign(data.space, clone(patch)); save(); },
      async saveEvents(list) { for (const [id, e] of list) if (e) data.events[id] = clone(e); else delete data.events[id]; save(); },
      async saveDays(who, days) { for (const [date, v] of Object.entries(days)) {
        const m = data.months[who + '_' + date.slice(0, 7)] ||= { days: {} };
        if (v) m.days[date.slice(8)] = clone(v); else delete m.days[date.slice(8)]; } save(); },
      switchMe() { data.me = data.me === 'b' ? 'a' : 'b'; save(); },
      reset(empty) { data = sample(empty); save(); }
    };
  }

  function Cloud(FB, config, emulator) {
    const app = FB.initializeApp(config), auth = FB.getAuth(app);
    const db = FB.initializeFirestore(app, emulator ? {} : { localCache: FB.persistentLocalCache({ tabManager: FB.persistentMultipleTabManager() }) });
    if (emulator) { FB.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); FB.connectFirestoreEmulator(db, '127.0.0.1', 8080); }
    let f, sid, email, stops = [], subStops = [], data;
    const fail = e => f({ state: 'error', error: e.code === 'permission-denied' ? 'This Google account can’t open that calendar.' : 'Could not reach the calendar. ' + (e.code || e.message) });
    const drop = l => { l.forEach(s => s()); l.length = 0; };
    const mine = s => ['a', 'b'].find(k => s.people[k].email === email) || 'a';
    function open(id, space) {
      if (sid !== id) {
        drop(subStops); sid = id; data = { space, events: null, months: null };
        const emit = () => { if (data.events && data.months) f({ state: 'ready', data: { ...data }, me: mine(data.space), email }); };
        for (const c of ['events', 'months']) subStops.push(FB.onSnapshot(FB.collection(db, 'spaces', id, c), q => {
          const o = {}; q.forEach(d => { o[d.id] = d.data(); }); data[c] = o; emit(); }, fail));
      } else { data.space = space; if (data.events && data.months) f({ state: 'ready', data: { ...data }, me: mine(space), email }); }
    }
    return {
      newId,
      start(cb) {
        f = cb;
        FB.onAuthStateChanged(auth, u => {
          drop(stops); drop(subStops); sid = null;
          if (!u) return f({ state: 'out' });
          email = u.email.toLowerCase(); f({ state: 'loading' });
          stops.push(FB.onSnapshot(FB.query(FB.collection(db, 'spaces'), FB.where('emails', 'array-contains', email)), { includeMetadataChanges: true }, q => {
            // A calendar made a moment ago can only be opened once the server has it.
            if (!sid && q.metadata.hasPendingWrites) return;
            const l = q.docs.map(d => [d.id, d.data()]);
            if (!l.length) { if (!q.metadata.fromCache) { drop(subStops); sid = null; f({ state: 'none', email, name: u.displayName || '' }); } return; }
            const joined = l.filter(([, s]) => s.joined && s.joined[mine(s)]).sort((x, y) => x[1].created - y[1].created);
            if (joined.length) open(...joined[0]);
            else if (!q.metadata.fromCache) f({ state: 'invited', email, invites: l });
          }, fail));
        });
      },
      async signIn() { const p = new FB.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); await FB.signInWithPopup(auth, p); },
      signOut: () => FB.signOut(auth),
      testSignIn: mail => FB.signInWithCredential(auth, FB.GoogleAuthProvider.credential(JSON.stringify({ sub: mail, email: mail, email_verified: true, name: mail.split('@')[0] }))),
      join: (id, s) => FB.updateDoc(FB.doc(db, 'spaces', id), { ['joined.' + mine(s)]: true }),
      create: space => FB.addDoc(FB.collection(db, 'spaces'), space),
      saveSpace: patch => FB.updateDoc(FB.doc(db, 'spaces', sid), patch),
      async saveEvents(list) {
        for (let i = 0; i < list.length; i += 400) {
          const b = FB.writeBatch(db);
          for (const [id, e] of list.slice(i, i + 400)) { const r = FB.doc(db, 'spaces', sid, 'events', id); if (e) b.set(r, e); else b.delete(r); }
          await b.commit();
        }
      },
      async saveDays(who, days) {
        const by = {};
        for (const [date, v] of Object.entries(days)) (by[who + '_' + date.slice(0, 7)] ||= {})[date.slice(8)] = v || FB.deleteField();
        const b = FB.writeBatch(db);
        for (const [id, d] of Object.entries(by)) b.set(FB.doc(db, 'spaces', sid, 'months', id), { days: d }, { merge: true });
        await b.commit();
      }
    };
  }
  window.Stores = { Local, Cloud };
})();
