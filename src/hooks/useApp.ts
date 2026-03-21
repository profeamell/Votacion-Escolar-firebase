import { useState, useEffect } from 'react';
import { User, Config, Candidate, VoteResult, Vote } from '../types';
import { db } from '../firebase';
import { 
  collection, 
  onSnapshot, 
  query, 
  where, 
  getDocs, 
  addDoc, 
  serverTimestamp, 
  doc, 
  setDoc,
  deleteDoc,
  orderBy,
  limit,
  DocumentSnapshot,
  getDocFromServer
} from 'firebase/firestore';
import { signInAnonymously, signInWithPopup, GoogleAuthProvider, onAuthStateChanged } from 'firebase/auth';
import { auth } from '../firebase';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(error instanceof Error ? error.message : 'Error de permisos en la base de datos');
}

export function useApp() {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('user');
    return saved ? JSON.parse(saved) : null;
  });
  const [config, setConfig] = useState<Config | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [votes, setVotes] = useState<Vote[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAuthReady, setIsAuthReady] = useState(false);

  useEffect(() => {
    // Test connection
    const testConnection = async () => {
      try {
        await getDocFromServer(doc(db, 'config', 'global'));
      } catch (error) {
        if (error instanceof Error && error.message.includes('the client is offline')) {
          console.error("Please check your Firebase configuration.");
        }
      }
    };
    testConnection();

    // Ensure we have at least an anonymous session for security rules
    // We catch the error silently because anonymous auth might not be enabled in the console
    const unsubAuth = onAuthStateChanged(auth, (authUser) => {
      if (authUser) {
        setIsAuthReady(true);
      } else {
        setIsAuthReady(false);
        signInAnonymously(auth).catch(err => {
          if (err.code !== 'auth/admin-restricted-operation') {
            console.error("Auth error:", err);
          }
        });
      }
    });

    // Listen to config
    const unsubConfig = onSnapshot(doc(db, 'config', 'global'), (docSnap: DocumentSnapshot) => {
      if (docSnap.exists()) {
        setConfig(docSnap.data() as Config);
      } else {
        // Initialize config if it doesn't exist
        const initialConfig: Config = { title: 'Gobierno Escolar', is_enabled: true };
        // We don't write to DB here to avoid permission errors for non-admins.
        // Admins can update the config later from the dashboard.
        setConfig(initialConfig);
      }
    }, (error) => {
      console.error("Error listening to config:", error);
    });

    // Listen to candidates
    const unsubCandidates = onSnapshot(collection(db, 'candidates'), (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Candidate));
      setCandidates(data);
    }, (error) => {
      console.error("Error listening to candidates:", error);
    });

    setLoading(false);

    return () => {
      unsubConfig();
      unsubCandidates();
      unsubAuth();
    };
  }, []);

  useEffect(() => {
    if (user?.role === 'ADMIN' && isAuthReady) {
      const unsubVotes = onSnapshot(collection(db, 'votes'), (snapshot) => {
        const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Vote));
        setVotes(data);
      }, (error) => {
        console.error("Error listening to votes:", error);
      });
      return () => unsubVotes();
    } else {
      setVotes([]);
    }
  }, [user?.role, isAuthReady]);

  // Derived results from votes and candidates
  const results: VoteResult[] = [];
  const stations = Array.from(new Set(votes.map(v => v.station_id)));

  stations.forEach(stationId => {
    const stationName = votes.find(v => v.station_id === stationId)?.station_name || 'Mesa';
    
    // For each role
    ['PERSONERO', 'CONTRALOR'].forEach(role => {
      // For each candidate
      candidates.filter(c => c.role === role).forEach(cand => {
        const count = votes.filter(v => v.station_id === stationId && v.candidate_id === cand.id && v.role === role).length;
        if (count >= 0) {
          results.push({
            candidate_id: cand.id,
            name: cand.name,
            number: cand.number,
            role: role as any,
            station_id: stationId,
            station_name: stationName,
            count
          });
        }
      });

      // Blank votes
      const blankCount = votes.filter(v => v.station_id === stationId && v.candidate_id === null && v.role === role).length;
      results.push({
        candidate_id: null,
        name: 'VOTO EN BLANCO',
        number: 0,
        role: role as any,
        station_id: stationId,
        station_name: stationName,
        count: blankCount
      });
    });
  });

  const login = async (username: string, password: string) => {
    try {
      const q = query(collection(db, 'users'), where('username', '==', username), limit(1));
      const snapshot = await getDocs(q);
      
      if (snapshot.empty) {
        throw new Error('Usuario no encontrado');
      }

      const userData = { id: snapshot.docs[0].id, ...snapshot.docs[0].data() } as any;
      
      if (userData.password !== password) {
        throw new Error('Contraseña incorrecta');
      }

      const { password: _, ...userWithoutPassword } = userData;
      
      // Create session to link anonymous auth with user role
      if (auth.currentUser) {
        await setDoc(doc(db, 'sessions', auth.currentUser.uid), {
          userId: userData.id,
          password: password,
          role: userData.role
        });
      }

      setUser(userWithoutPassword);
      localStorage.setItem('user', JSON.stringify(userWithoutPassword));
    } catch (error) {
      if (error instanceof Error && error.message.includes('permission')) {
        handleFirestoreError(error, OperationType.GET, 'users');
      }
      throw error;
    }
  };

  const loginWithGoogle = async () => {
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      if (result.user.email === 'famell@inselpa.edu.co' || result.user.email === 'javieramell@gmail.com') {
        const adminUser: User = {
          id: result.user.uid,
          username: 'admin_google',
          name: result.user.displayName || 'Admin Google',
          role: 'ADMIN'
        };
        setUser(adminUser);
        localStorage.setItem('user', JSON.stringify(adminUser));
      } else {
        await auth.signOut();
        throw new Error('Este correo no tiene permisos de administrador');
      }
    } catch (error) {
      console.error("Google login error:", error);
      throw error;
    }
  };

  const castVote = async (candidateId: string | null, role: string, stationId: string, stationName: string) => {
    try {
      await addDoc(collection(db, 'votes'), {
        candidate_id: candidateId,
        role,
        station_id: stationId,
        station_name: stationName,
        timestamp: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'votes');
    }
  };

  const logout = async () => {
    if (auth.currentUser) {
      try {
        await deleteDoc(doc(db, 'sessions', auth.currentUser.uid));
      } catch (e) {
        console.error("Error deleting session:", e);
      }
    }
    setUser(null);
    localStorage.removeItem('user');
  };

  return {
    user,
    config,
    candidates,
    results,
    loading,
    login,
    loginWithGoogle,
    logout,
    castVote,
    refreshResults: () => {}, // No-op as it's real-time
    refreshCandidates: () => {},
    refreshConfig: () => {}
  };
}
