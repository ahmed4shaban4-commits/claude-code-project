// Accounts and online saving (Firebase). Bundled into the APK; app.js talks only to window.MaryamCloud.
import {initializeApp} from 'firebase/app';
import {initializeAuth,indexedDBLocalPersistence,onAuthStateChanged,createUserWithEmailAndPassword,signInWithEmailAndPassword,sendPasswordResetEmail,signOut,connectAuthEmulator} from 'firebase/auth';
import {initializeFirestore,persistentLocalCache,persistentSingleTabManager,collection,doc,onSnapshot,setDoc,deleteField,disableNetwork} from 'firebase/firestore';

const cfg=window.MARYAM_FIREBASE;
if(cfg){
  const app=initializeApp(cfg);
  const auth=initializeAuth(app,{persistence:indexedDBLocalPersistence});
  // The cache keeps everything on the phone too, and holds edits made offline until they reach the server.
  const db=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentSingleTabManager({forceOwnership:true})})});
  if(cfg.test){connectAuthEmulator(auth,cfg.test,{disableWarnings:true});disableNetwork(db)}
  const at=(...p)=>['users',auth.currentUser.uid,...p];
  window.MaryamCloud={
    onUser:cb=>onAuthStateChanged(auth,u=>cb(u&&{id:u.uid,email:u.email})),
    signUp:(e,p)=>createUserWithEmailAndPassword(auth,e,p),
    signIn:(e,p)=>signInWithEmailAndPassword(auth,e,p),
    reset:e=>sendPasswordResetEmail(auth,e),
    signOut:()=>signOut(auth),
    // next(docs, waiting): docs is [[id,data]], waiting is true while an edit has not reached the server
    watch:(col,next,bad)=>onSnapshot(collection(db,...at(col)),{includeMetadataChanges:true},q=>next(q.docs.map(d=>[d.id,d.data()]),q.metadata.hasPendingWrites),bad),
    // resolves once the server has it, so never wait on it: offline it stays pending
    putItem:(col,day,id,val)=>setDoc(doc(db,...at(col,day)),{items:{[id]:val??deleteField()}},{merge:true}),
    putDay:(col,day,items)=>setDoc(doc(db,...at(col,day)),{items},{merge:true}),
    putSettings:v=>setDoc(doc(db,...at('settings','main')),v,{merge:true})
  };
}
