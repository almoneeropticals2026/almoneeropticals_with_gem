import { useState } from 'react';
import { supabase } from '../supabaseClient';
import { Loader2, Eye, EyeOff, AlertTriangle, CheckCircle2 } from 'lucide-react';

export default function Auth() {
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) {
      setError('Supabase is not configured. Please add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your environment variables.');
      return;
    }
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const trimmedEmail = email.trim();
      const timeoutMs = 15000;
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error(`Request timed out after ${timeoutMs / 1000} seconds.`)), timeoutMs);
      });

      if (isSignUp) {
        if (password !== confirmPassword) {
          setError('كلمتا المرور غير متطابقتين (Passwords do not match)');
          setLoading(false);
          return;
        }

        const authPromise = supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: {
              full_name: fullName,
            },
          },
        });
        
        const { data, error } = await Promise.race([authPromise, timeoutPromise]) as any;
        
        if (error) throw error;

        if (data?.user) {
          const { error: profileError } = await supabase
            .from('profiles')
            .upsert({
              id: data.user.id,
              full_name: fullName,
              whatsapp_number: whatsappNumber || null,
            });
            
          if (profileError) {
            console.error('Error saving profile:', profileError);
          }
        }
        
        setMessage('تم إنشاء الحساب بنجاح! يرجى التأكد من حفظ بريدك الإلكتروني وكلمة المرور في مكان آمن.\n\nSuccess! Please store your email and password in a safe place.');
      } else {
        const authPromise = supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        
        const { error } = await Promise.race([authPromise, timeoutPromise]) as any;
        
        if (error) throw error;
      }
    } catch (err: any) {
      console.error('Auth error:', err);
      let errorMessage = err.message || 'An error occurred during authentication.';
      
      if (errorMessage.includes('Invalid login credentials')) {
        errorMessage = 'البريد الإلكتروني أو كلمة المرور غير صحيحة.\n\nInvalid email or password.';
      } else if (errorMessage.toLowerCase().includes('rate limit')) {
        errorMessage = 'Too many requests! Please wait about 60 seconds before trying again.';
      }
      
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-tech-bg flex font-sans dot-grid" dir="rtl">
      {/* Form Section */}
      <div className="flex-1 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-20 xl:px-24 relative z-10">
        <div className="mx-auto w-full max-w-sm lg:max-w-md">
          <div className="text-center lg:text-right">
            <img 
              src="https://i.imgur.com/zpJPuWC.png" 
              alt="Al Moneer Opticals" 
              className="h-[120px] w-auto object-contain mb-8 drop-shadow-[0_0_15px_rgba(0,242,255,0.3)] mx-auto lg:mx-0" 
              referrerPolicy="no-referrer" 
            />
            <h2 className="mt-2 text-5xl font-bold text-white leading-tight font-display glow-text">
              مرحباً بك في المنير
            </h2>
            <p className="mt-4 text-slate-400 text-xl font-sans">استشارات النظارات المدعومة بالذكاء الاصطناعي</p>
          </div>

          <div className="mt-10">
            <div className="tech-panel py-8 px-6 sm:px-10">
              
              {message ? (
                <div className="space-y-6 animate-in fade-in duration-500">
                  <div className="text-base text-emerald-400 bg-emerald-950/30 p-6 rounded-2xl border border-emerald-500/30 flex flex-col items-center text-center gap-4 whitespace-pre-wrap shadow-sm">
                    <CheckCircle2 className="w-16 h-16 text-emerald-500" />
                    <span className="font-bold text-lg leading-relaxed">{message}</span>
                  </div>
                  <button
                    onClick={() => {
                      setIsSignUp(false);
                      setMessage(null);
                      setPassword('');
                    }}
                    className="w-full tech-button-primary py-4 px-4 text-xl"
                  >
                    العودة لتسجيل الدخول
                  </button>
                </div>
              ) : (
                <form className="space-y-6" onSubmit={handleAuth}>
                  {isSignUp && (
                    <>
                      <div>
                        <label className="block text-lg font-bold text-slate-300 mb-2 mr-1">الاسم الكامل (Full Name)</label>
                        <input
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          className="tech-input w-full"
                          dir="ltr"
                        />
                      </div>
                      <div>
                        <label className="block text-lg font-bold text-slate-300 mb-2 mr-1">رقم الواتساب (WhatsApp) - اختياري</label>
                        <input
                          type="tel"
                          value={whatsappNumber}
                          onChange={(e) => setWhatsappNumber(e.target.value)}
                          className="tech-input w-full"
                          dir="ltr"
                        />
                      </div>
                    </>
                  )}

                  <div>
                    <label className="block text-lg font-bold text-slate-300 mb-2 mr-1">البريد الإلكتروني</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="tech-input w-full"
                      dir="ltr"
                    />
                  </div>

                  <div>
                    <label className="block text-lg font-bold text-slate-300 mb-2 mr-1">كلمة المرور</label>
                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="tech-input w-full pr-12"
                        dir="ltr"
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

                  {isSignUp && (
                    <div>
                      <label className="block text-lg font-bold text-slate-300 mb-2 mr-1">تأكيد كلمة المرور</label>
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="tech-input w-full"
                        dir="ltr"
                      />
                    </div>
                  )}

                  {error && (
                    <div className="text-base text-red-400 bg-red-950/30 p-4 rounded-2xl border border-red-500/30 flex items-center gap-2">
                      {error}
                    </div>
                  )}
                  
                  {isSignUp && (
                    <div className="text-sm text-amber-400 bg-amber-950/30 p-4 rounded-2xl border border-amber-500/30 flex items-start gap-3">
                      <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                      <div className="flex flex-col gap-1">
                        <span className="font-bold">تنبيه أمني:</span>
                        <span>يرجى حفظ كلمة المرور في مكان آمن.</span>
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full tech-button-primary py-4 px-4 text-xl"
                  >
                    {loading ? <Loader2 className="w-6 h-6 animate-spin" /> : (isSignUp ? 'إنشاء حساب' : 'تسجيل الدخول')}
                  </button>
                </form>
              )}

              {!message && (
                <div className="mt-8 text-center border-t border-white/10 pt-6">
                  <button
                    onClick={() => {
                      setIsSignUp(!isSignUp);
                      setError(null);
                      setMessage(null);
                      setPassword('');
                      setConfirmPassword('');
                    }}
                    className="text-lg font-bold text-slate-400 hover:text-tech-cyan transition-colors"
                  >
                    {isSignUp ? 'لديك حساب بالفعل؟ تسجيل الدخول' : "ليس لديك حساب؟ إنشاء حساب جديد"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Image Section */}
      <div className="hidden lg:block relative w-0 flex-1 bg-slate-900">
        <img
          className="absolute inset-0 h-full w-full object-cover"
          src="https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&q=80&w=1000"
          alt="Stylish person wearing glasses"
          referrerPolicy="no-referrer"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-tech-bg via-tech-bg/20 to-transparent" />
        <div className="absolute bottom-0 inset-x-0 p-12 text-white">
          <h3 className="text-4xl font-bold mb-4 font-display glow-text">رؤية واضحة، أناقة لا مثيل لها</h3>
          <p className="text-xl text-slate-300 opacity-90">اكتشف الإطار الذي يعبر عن شخصيتك باستخدام تقنية الذكاء الاصطناعي المتقدمة.</p>
        </div>
      </div>
    </div>
  );
}
