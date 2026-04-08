import { useState } from 'react';
import { signInWithPopup, GoogleAuthProvider } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { Button } from './ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Scale, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

export function Auth() {
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error: any) {
      if (error.code === 'auth/popup-closed-by-user') {
        toast.error("Login cancelled. Please keep the popup open to sign in.");
      } else {
        console.error("Login failed:", error);
        toast.error("Login failed. Please try again.");
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-neutral-100">
      <Card className="w-full max-w-md border-neutral-300 shadow-xl">
        <CardHeader className="text-center space-y-4">
          <div className="mx-auto bg-neutral-900 text-white p-3 rounded-xl w-fit">
            <Scale size={32} />
          </div>
          <CardTitle className="text-3xl font-bold tracking-tight">Lexis AI</CardTitle>
          <CardDescription className="text-neutral-500">
            Professional Legal Research & Writing Agent
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Button 
            onClick={handleLogin} 
            disabled={isLoggingIn}
            className="w-full bg-neutral-900 hover:bg-neutral-800 text-white py-6 text-lg font-medium"
          >
            {isLoggingIn ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                Signing in...
              </>
            ) : (
              "Sign in with Google"
            )}
          </Button>
          <p className="text-xs text-center text-neutral-400">
            Secure access for legal professionals.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
