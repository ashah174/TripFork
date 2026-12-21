import { createContext, useContext, useEffect, useState } from "react";
import {
  getAdditionalUserInfo,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import { auth, googleProvider } from "../firebase";
import { syncMyProfile } from "../services/api";
import { EVENTS, track } from "../utils/analytics";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // False until Firebase reports who's signed in, so pages don't briefly treat
  // a signed-in visitor as signed out.
  const [authReady, setAuthReady] = useState(false);

  // The account the backend says is an admin. This only decides which buttons
  // show; the backend checks every admin action itself.
  const [adminUid, setAdminUid] = useState(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);

      // Make sure the user has a profile so their name shows on their trips.
      if (currentUser) {
        syncMyProfile()
          .then((response) => {
            if (response.data.isAdmin) setAdminUid(currentUser.uid);
          })
          .catch((error) => console.error("Error syncing profile:", error));
      }
    });
    return unsubscribe;
  }, []);

  const signInWithGoogle = async () => {
    const result = await signInWithPopup(auth, googleProvider);
    if (getAdditionalUserInfo(result)?.isNewUser) track(EVENTS.SIGNUP);
    return result;
  };
  const logout = () => signOut(auth);

  const isAdmin = !!user && user.uid === adminUid;

  return (
    <AuthContext.Provider value={{ user, authReady, signInWithGoogle, logout, isAdmin }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components -- hook is intentionally co-located with its provider
export function useAuth() {
  return useContext(AuthContext);
}
