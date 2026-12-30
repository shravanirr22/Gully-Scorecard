(function () {
  const SDK_VERSION = '11.10.0';
  let servicesPromise;
  let authPromise;
  let firestorePromise;
  let storagePromise;

  async function getServices() {
    const config = window.GULLY_FIREBASE_CONFIG;
    if (!config || !config.apiKey || !config.authDomain || !config.databaseURL || !config.projectId || !config.appId) {
      throw new Error('Firebase is not configured. Follow FIREBASE_SETUP.md, then reload.');
    }

    if (!servicesPromise) {
      const base = `https://www.gstatic.com/firebasejs/${SDK_VERSION}`;
      servicesPromise = Promise.all([
        import(`${base}/firebase-app.js`),
        import(`${base}/firebase-auth.js`),
        import(`${base}/firebase-database.js`)
      ]).then(([appSdk, authSdk, databaseSdk]) => {
        const appName = 'gully-scoreboard';
        const app = appSdk.getApps().find(item => item.name === appName) || appSdk.initializeApp(config, appName);
        const auth = authSdk.getAuth(app);
        return {
          app,
          auth,
          authSdk,
          database: databaseSdk.getDatabase(app),
          databaseSdk
        };
      }).catch(error => {
        servicesPromise = null;
        throw error;
      });
    }

    const services = await servicesPromise;
    if (!services.auth.currentUser) {
      if (!authPromise) {
        authPromise = services.authSdk.signInAnonymously(services.auth).catch(error => {
          authPromise = null;
          throw error;
        });
      }
      await authPromise;
    }
    return services;
  }

  async function getFirestoreServices() {
    const services = await getServices();
    if (!firestorePromise) {
      const base = `https://www.gstatic.com/firebasejs/${SDK_VERSION}`;
      firestorePromise = import(`${base}/firebase-firestore.js`).then(firestoreSdk => {
        services.firestoreSdk = firestoreSdk;
        services.firestore = firestoreSdk.getFirestore(services.app);
      }).catch(error => {
        firestorePromise = null;
        throw error;
      });
    }
    await firestorePromise;
    return services;
  }

  async function getStorageServices() {
    const services = await getServices();
    const config = window.GULLY_FIREBASE_CONFIG;
    if (!config.storageBucket) throw new Error('Firebase Storage is missing from env/firebase-config.js.');
    if (!storagePromise) {
      const base = `https://www.gstatic.com/firebasejs/${SDK_VERSION}`;
      storagePromise = import(`${base}/firebase-storage.js`).then(storageSdk => {
        services.storageSdk = storageSdk;
        services.storage = storageSdk.getStorage(services.app);
      }).catch(error => {
        storagePromise = null;
        throw error;
      });
    }
    await storagePromise;
    return services;
  }

  async function createLiveMatch(initialState) {
    const services = await getFirestoreServices();
    const { ref, push, set } = services.databaseSdk;
    const matchId = push(ref(services.database, 'sharedMatches')).key;
    const ownerUid = services.auth.currentUser.uid;
    const matchDoc = services.firestoreSdk.doc(services.firestore, 'liveMatches', matchId);
    await services.firestoreSdk.setDoc(matchDoc, { ownerUid, shareEnabled: true, createdAt: Date.now() });
    const ownerRef = ref(services.database, `sharedMatches/${matchId}/ownerUid`);
    const stateRef = ref(services.database, `sharedMatches/${matchId}/state`);
    try {
      await set(ownerRef, ownerUid);
      await set(stateRef, initialState);
      return matchId;
    } catch (error) {
      await services.databaseSdk.remove(stateRef).catch(cleanupError => console.error('Could not remove incomplete live state:', cleanupError));
      await services.databaseSdk.remove(ownerRef).catch(cleanupError => console.error('Could not remove incomplete live owner:', cleanupError));
      await services.firestoreSdk.deleteDoc(matchDoc).catch(cleanupError => console.error('Could not remove incomplete match record:', cleanupError));
      throw error;
    }
  }

  async function updateLiveMatch(matchId, nextState) {
    const services = await getServices();
    await services.databaseSdk.set(
      services.databaseSdk.ref(services.database, `sharedMatches/${matchId}/state`),
      nextState
    );
  }

  async function listenLiveMatch(matchId, onValue, onError) {
    const services = await getServices();
    return services.databaseSdk.onValue(
      services.databaseSdk.ref(services.database, `sharedMatches/${matchId}`),
      snapshot => onValue(snapshot.val(), services.auth.currentUser.uid),
      onError
    );
  }

  async function createSharedSchedule(eventData) {
    const services = await getServices();
    const { ref, push, set } = services.databaseSdk;
    const scheduleId = push(ref(services.database, 'sharedSchedules')).key;
    const path = `sharedSchedules/${scheduleId}`;
    const ownerRef = ref(services.database, `${path}/ownerUid`);
    const eventRef = ref(services.database, `${path}/event`);
    try {
      await set(ownerRef, services.auth.currentUser.uid);
      await set(eventRef, eventData);
      return scheduleId;
    } catch (error) {
      await services.databaseSdk.remove(eventRef).catch(cleanupError => console.error('Could not remove incomplete RSVP event:', cleanupError));
      await services.databaseSdk.remove(ownerRef).catch(cleanupError => console.error('Could not remove incomplete RSVP owner:', cleanupError));
      throw error;
    }
  }

  async function listenSharedSchedule(scheduleId, onValue, onError) {
    const services = await getServices();
    return services.databaseSdk.onValue(
      services.databaseSdk.ref(services.database, `sharedSchedules/${scheduleId}`),
      snapshot => onValue(snapshot.val(), services.auth.currentUser.uid),
      onError
    );
  }

  async function respondToSchedule(scheduleId, response) {
    const services = await getServices();
    const uid = services.auth.currentUser.uid;
    await services.databaseSdk.set(
      services.databaseSdk.ref(services.database, `sharedSchedules/${scheduleId}/rsvps/${uid}`),
      { ...response, updatedAt: Date.now() }
    );
  }

  async function castSharedVote(matchId, vote) {
    const services = await getServices();
    const uid = services.auth.currentUser.uid;
    await services.databaseSdk.set(
      services.databaseSdk.ref(services.database, `sharedMatches/${matchId}/votes/${uid}`),
      { ...vote, createdAt: Date.now() }
    );
  }

  async function listenSharedVotes(matchId, onValue, onError) {
    const services = await getServices();
    return services.databaseSdk.onValue(
      services.databaseSdk.ref(services.database, `sharedMatches/${matchId}/votes`),
      snapshot => onValue(snapshot.val() || {}, services.auth.currentUser.uid),
      onError
    );
  }

  async function listenSharedClips(matchId, onValue, onError) {
    const services = await getServices();
    return services.databaseSdk.onValue(
      services.databaseSdk.ref(services.database, `sharedMatches/${matchId}/clips`),
      snapshot => onValue(snapshot.val() || {}),
      onError
    );
  }

  async function uploadMatchClip(matchId, file, clipData) {
    const services = await getStorageServices();
    const { ref, uploadBytes, getDownloadURL, deleteObject } = services.storageSdk;
    const clipId = services.databaseSdk.push(
      services.databaseSdk.ref(services.database, `sharedMatches/${matchId}/clips`)
    ).key;
    const path = `match-clips/${matchId}/${clipId}`;
    const fileRef = ref(services.storage, path);
    await uploadBytes(fileRef, file, { contentType: file.type });
    try {
      const url = await getDownloadURL(fileRef);
      await services.databaseSdk.set(
        services.databaseSdk.ref(services.database, `sharedMatches/${matchId}/clips/${clipId}`),
        { ...clipData, url, path, createdAt: Date.now() }
      );
      return clipId;
    } catch (error) {
      await deleteObject(fileRef).catch(cleanupError => console.error('Could not remove incomplete clip upload:', cleanupError));
      throw error;
    }
  }

  window.GullyCloud = Object.freeze({
    createLiveMatch,
    updateLiveMatch,
    listenLiveMatch,
    createSharedSchedule,
    listenSharedSchedule,
    respondToSchedule,
    castSharedVote,
    listenSharedVotes,
    listenSharedClips,
    uploadMatchClip
  });
})();
