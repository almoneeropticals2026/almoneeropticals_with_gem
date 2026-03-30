import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { Loader2, Eye, EyeOff, Mail, AlertCircle, CheckCircle2 } from 'lucide-react';

export default function ShopOwnerAuth() {
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  
  const [session, setSession] = useState<any>(null);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) {
      setError('Supabase is not configured.');
      return;
    }
    setLoading(true);
    setError(null);
    setMessage(null);
    setNeedsConfirmation(false);

    try {
      const trimmedEmail = email.trim();
      if (isSignUp) {
        const { error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            emailRedirectTo: window.location.origin,
          },
        });
        if (error) throw error;
        
        setMessage('Success! Check your email for the confirmation link.');
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (error) throw error;
      }
    } catch (err: any) {
      let errorMessage = err.message || 'An error occurred during authentication.';
      setError(errorMessage);
      if (err.status === 403 || errorMessage.toLowerCase().includes('email not confirmed')) {
        setNeedsConfirmation(true);
      }
    } finally {
      setLoading(false);
    }
  };

  const resendConfirmation = async () => {
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email,
        options: {
          emailRedirectTo: window.location.origin,
        },
      });
      if (error) throw error;
      setMessage('Confirmation email resent! Please check your inbox.');
      setNeedsConfirmation(false);
    } catch (err: any) {
      setError(err.message || 'Failed to resend confirmation email.');
    } finally {
      setLoading(false);
    }
  };

  if (session) {
    return (
      <div className="tech-panel min-h-[400px] flex items-center justify-center p-8">
        <div className="text-center space-y-4">
          <div className="w-16 h-16 bg-emerald-950/30 text-emerald-500 rounded-full flex items-center justify-center mx-auto mb-4 border border-emerald-500/30">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold text-white font-display">
            Welcome, {session.user.email}!
          </h2>
          <p className="text-slate-400 text-lg">
            You can now manage your inventory.
          </p>
          <button
            onClick={() => supabase && supabase.auth.signOut()}
            className="mt-6 tech-button-secondary px-8 py-2"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="tech-panel w-full max-w-md mx-auto p-8">
      <div className="text-center mb-8">
        <img 
          src="https://i.imgur.com/zpJPuWC.png" 
          alt="Al Moneer Opticals" 
          className="h-[100px] w-auto object-contain mb-6 drop-shadow-[0_0_15px_rgba(0,242,255,0.3)] mx-auto" 
          referrerPolicy="no-referrer" 
        />
        <h2 className="text-3xl font-bold text-white font-display glow-text">Shop Owner Portal</h2>
        <p className="text-slate-400 mt-2">Manage your Al Moneer inventory</p>
      </div>

      <form className="space-y-5" onSubmit={handleAuth}>
        <div>
          <label className="block text-sm font-semibold text-slate-300 mb-1.5">Email Address</label>
          <div className="relative">
            <input
              type="email"
              placeholder="owner@almoneer.com"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="tech-input w-full pl-11"
            />
            <Mail className="absolute left-4 top-3.5 h-5 w-5 text-slate-500" />
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-300 mb-1.5">Password</label>
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              placeholder="••••••••"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="tech-input w-full pr-11"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute inset-y-0 right-0 pr-4 flex items-center text-slate-500 hover:text-tech-cyan transition-colors"
            >
              {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {error && (
          <div className="text-sm text-red-400 bg-red-950/30 p-3.5 rounded-xl border border-red-500/30 flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <p>{error}</p>
              {needsConfirmation && (
                <button
                  type="button"
                  onClick={resendConfirmation}
                  className="mt-2 text-sm font-bold text-red-400 hover:text-red-300 underline underline-offset-2"
                >
                  Resend Confirmation Email
                </button>
              )}
            </div>
          </div>
        )}
        
        {message && (
          <div className="text-sm text-emerald-400 bg-emerald-950/30 p-3.5 rounded-xl border border-emerald-500/30 flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
            <p>{message}</p>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full tech-button-primary py-3.5"
        >
          {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : (isSignUp ? 'Create Account' : 'Sign In')}
        </button>
      </form>

      <div className="mt-6 text-center">
        <button
          type="button"
          onClick={() => {
            setIsSignUp(!isSignUp);
            setError(null);
            setMessage(null);
            setNeedsConfirmation(false);
          }}
          className="text-sm font-semibold text-slate-500 hover:text-tech-cyan transition-colors"
        >
          {isSignUp ? 'Already have an account? Sign in' : "Need an account? Sign up"}
        </button>
      </div>
    </div>
  );
}
