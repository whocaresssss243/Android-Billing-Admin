import { GoogleAuthProvider, signInWithPopup, signInWithEmailAndPassword } from "firebase/auth";
import { clientAuth } from "./client";

export async function signInWithGoogle(): Promise<string | null> {
  const provider = new GoogleAuthProvider();
  const result = await signInWithPopup(clientAuth, provider);
  const idToken = await result.user.getIdToken();
  return idToken;
}

export async function signInWithEmail(email: string, password: string): Promise<string | null> {
  const result = await signInWithEmailAndPassword(clientAuth, email, password);
  const idToken = await result.user.getIdToken();
  return idToken;
}
