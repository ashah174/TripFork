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

const ADMIN_EMAILS = [
  "akankshdivyananda@gmail.com",
  "ashah174@ucr.edu",
  "sraju007@ucr.edu",
  "saachi.raju@gmail.com",
  "saachiraju@gmail.com"
];

// Firebase UIDs for the same admins, used as a fallback for accounts whose
// Google sign-in doesn't produce an email claim.
const ADMIN_UIDS = [
  "mNZ6TLxsCVXJsZ7hAqhKavsPmxt1", // ashah174@ucr.edu
];

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // False until Firebase reports who's signed in, so pages don't briefly treat
  // a signed-in visitor as signed out.
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);

      // Make sure the user has a profile so their name shows on their trips.
      if (currentUser) {
        syncMyProfile().catch((error) =>
          console.error("Error syncing profile:", error)
        );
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

  const isAdmin = user
    ? ADMIN_EMAILS.includes(user.email) || ADMIN_UIDS.includes(user.uid)
    : false;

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
