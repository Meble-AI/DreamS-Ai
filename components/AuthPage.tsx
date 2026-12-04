"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";

type AuthMode = "login" | "register" | "reset";

type Props = {
  mode: AuthMode;
  locationSearch?: string;
};

function safeRedirect(search = typeof window === "undefined" ? "" : window.location.search) {
  const value = new URLSearchParams(search).get("redirect");
  return value && /^\/(?!\/|\\)[^\\\r\n\t]*$/.test(value)
    ? value
    : "/dashboard";
}

function authLink(path: string, search: string, confirmed = false) {
  const params = new URLSearchParams();
  if (confirmed) params.set("confirmed", "1");
  const destination = safeRedirect(search);
  if (destination !== "/dashboard") params.set("redirect", destination);
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

async function openRecoveryLink(): Promise<{ userId: string | null; message?: string }> {
  const url = new URL(window.location.href);
  const hash = new URLSearchParams(url.hash.slice(1));
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const isRecoveryToken = tokenHash && url.searchParams.get("type") === "recovery";
  const hasError = url.searchParams.has("error") || hash.has("error") ||
    url.searchParams.has("error_code") || hash.has("error_code");

  if (!code && !tokenHash && !hasError && !hash.has("access_token")) return { userId: null };

  for (const key of ["code", "token_hash", "type", "error", "error_code", "error_description"]) {
    url.searchParams.delete(key);
  }
  url.hash = "";
  window.history.replaceState(window.history.state, "", url);

  try {
    if (!hasError && isRecoveryToken) {
      const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "recovery" });
      if (!error && data.session) return { userId: data.session.user.id };
    }

    if (!hasError && code) {
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error && data.session && "redirectType" in data && data.redirectType === "recovery") {
        return { userId: data.session.user.id };
      }
    }
  } catch {
    return { userId: null, message: "Nie udało się sprawdzić linku. Wyślij nowy link i spróbuj ponownie." };
  }

  return {
    userId: null,
    message: "Link wygasł, został już użyty lub otwarto go w innej przeglądarce. Wyślij nowy link i otwórz go w tej samej przeglądarce, w której go zamówisz.",
  };
}

export default function AuthPage({ mode, locationSearch = "" }: Props) {
  const [notice, setNotice] = useState("");
  const [formError, setFormError] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [recovery, setRecovery] = useState<{ userId: string | null; message?: string } | null>(null);
  const recoveryRequest = useRef<ReturnType<typeof openRecoveryLink> | null>(null);

  useEffect(() => {
    if (mode !== "login" || new URLSearchParams(locationSearch).get("redirect") !== "/dashboard") return;

    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (active && data.session) window.location.replace("/dashboard");
    });
    return () => { active = false; };
  }, [locationSearch, mode]);

  useEffect(() => {
    if (mode !== "reset") return;

    let active = true;
    recoveryRequest.current ??= openRecoveryLink();
    void recoveryRequest.current.then((result) => {
      if (active) setRecovery(result);
    });
    return () => { active = false; };
  }, [mode]);

  async function login() {
    if (loading) return;
    setFormError("");
    setNotice("");
    if (!email.trim() || !password) return setFormError("Wpisz adres e-mail i hasło.");

    try {
      setLoading(true);
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) return setFormError("Nie udało się zalogować. Sprawdź dane i upewnij się, że adres e-mail został potwierdzony.");
      if (!data.session) return setFormError("Nie udało się utworzyć sesji.");

      window.location.href = safeRedirect();
    } catch (error) {
      console.error("LOGIN ERROR:", error);
      setFormError("Błąd logowania.");
    } finally {
      setLoading(false);
    }
  }

  async function signInWithGoogle() {
    if (loading) return;
    setFormError("");
    setNotice("");
    if (mode === "register" && !acceptedTerms) {
      return setFormError("Aby założyć konto przez Google, zaakceptuj Regulamin i Politykę prywatności.");
    }

    try {
      setLoading(true);

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}${safeRedirect()}`,
          queryParams: {
            prompt: "select_account",
          },
        },
      });

      if (error) {
        console.error("GOOGLE LOGIN ERROR:", error);
        setFormError("Nie udało się rozpocząć logowania przez Google.");
        setLoading(false);
      }
    } catch (error) {
      console.error("GOOGLE LOGIN ERROR:", error);
      setFormError("Błąd logowania przez Google.");
      setLoading(false);
    }
  }

  async function register() {
    if (loading) return;
    setFormError("");
    setNotice("");
    if (!email.trim() || !password) return setFormError("Wpisz adres e-mail i hasło.");
    if (password.length < 6) return setFormError("Hasło musi mieć co najmniej 6 znaków.");
    if (!acceptedTerms) return setFormError("Aby założyć konto, zaakceptuj Regulamin i Politykę prywatności.");

    try {
      setLoading(true);

      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: window.location.origin + authLink("/login", window.location.search, true),
          data: {
            termsAccepted: true,
            termsAcceptedAt: new Date().toISOString(),
          },
        },
      });

      if (error) return setFormError(error.message);

      if (data.session) {
        window.location.href = safeRedirect();
        return;
      }

      setNotice("Sprawdź pocztę i kliknij link potwierdzający. Jeśli wiadomości nie ma w skrzynce odbiorczej, zajrzyj do spamu.");
    } catch (error) {
      console.error("REGISTER ERROR:", error);
      setFormError("Błąd rejestracji.");
    } finally {
      setLoading(false);
    }
  }

  async function sendResetEmail() {
    if (loading) return;
    setFormError("");
    setNotice("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setFormError("Wpisz poprawny adres e-mail.");

    try {
      setLoading(true);

      const isLocalhost =
        window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1";

      const recoveryUrl = isLocalhost
        ? `${window.location.origin}/reset-password`
        : "https://dreamsai.pl/reset-password";

      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: recoveryUrl,
      });

      if (error) {
        return setFormError(error.status === 429
          ? "Odczekaj chwilę przed wysłaniem kolejnego linku."
          : "Nie udało się wysłać linku. Spróbuj ponownie za chwilę.");
      }
      setNotice("Jeśli konto istnieje, otrzymasz wiadomość. Otwórz najnowszy link w tej samej przeglądarce. Sprawdź też folder spam.");
    } catch (error) {
      console.error("RESET EMAIL ERROR:", error);
      setFormError("Błąd wysyłania linku.");
    } finally {
      setLoading(false);
    }
  }

  async function updatePassword() {
    if (loading) return;
    setFormError("");
    setNotice("");
    if (!recovery?.userId) return;
    if (!newPassword) return setFormError("Wpisz nowe hasło.");
    if (newPassword.length < 6) return setFormError("Hasło musi mieć co najmniej 6 znaków.");

    try {
      setLoading(true);
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user.id !== recovery.userId) {
        setRecovery({ userId: null, message: "Sesja resetowania wygasła. Wyślij nowy link." });
        return;
      }

      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) return setFormError(error.message);

      await supabase.auth.signOut();
      window.location.href = "/login?passwordChanged=1";
    } catch (error) {
      console.error("UPDATE PASSWORD ERROR:", error);
      setFormError("Błąd zmiany hasła.");
    } finally {
      setLoading(false);
    }
  }

  const params = new URLSearchParams(locationSearch);
  const loginNotice = mode === "login" && (
    params.get("passwordChanged") === "1"
      ? "Hasło zostało zmienione. Zaloguj się nowym hasłem."
      : params.get("confirmed") === "1"
        ? "Zaloguj się, aby kontynuować rejestrację."
        : ""
  );
  const statusMessage = notice || (!formError && loginNotice);

  const title =
    mode === "register"
      ? "Załóż konto"
      : mode === "reset"
        ? recovery?.userId ? "Ustaw nowe hasło" : "Zresetuj hasło"
        : "Zaloguj się";

  const description =
    mode === "register"
      ? "Utwórz konto DreamS AI i rozpocznij projekt swojej kuchni."
      : mode === "reset"
        ? recovery?.userId ? "Wprowadź nowe hasło do swojego konta." : "Wyślemy link do ustawienia nowego hasła."
        : "Zaloguj się, aby przejść do swoich projektów kuchni.";

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#07090d] text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_20%,rgba(216,170,76,0.16),transparent_32%),radial-gradient(circle_at_85%_80%,rgba(59,130,246,0.10),transparent_28%)]" />

      <div className="relative z-10 mx-auto grid min-h-screen max-w-7xl lg:grid-cols-2">
        <section className="hidden border-r border-white/10 px-10 py-14 lg:flex lg:flex-col lg:justify-between">
          <div>
            <Image src="/logo.png" alt="DreamS AI" width={240} height={80} priority className="h-auto w-[220px]" />

            <div className="mt-16 max-w-xl">
              <div className="inline-flex rounded-full border border-[#d8aa4c]/25 bg-[#d8aa4c]/10 px-5 py-3 text-sm font-semibold text-[#f0c56e]">
                Projekt kuchni z pomocą AI
              </div>

              <h1 className="mt-8 text-5xl font-black leading-tight tracking-tight">
                Zobacz swoją kuchnię
                <span className="block bg-gradient-to-r from-white via-[#f5ddb0] to-[#d8aa4c] bg-clip-text text-transparent">
                  zanim ją zamówisz
                </span>
              </h1>

              <p className="mt-7 text-lg leading-8 text-gray-400">
                Jedno konto daje dostęp do projektów, historii wersji, poprawek i płatności.
              </p>
            </div>
          </div>

          <p className="text-sm text-gray-600">© {new Date().getFullYear()} DreamS AI</p>
        </section>

        <section className="flex items-center justify-center px-4 py-10 sm:px-6 lg:px-10">
          <div className="w-full max-w-xl">
            <div className="mb-8 flex justify-center lg:hidden">
              <Image src="/logo.png" alt="DreamS AI" width={220} height={80} priority className="h-auto w-[200px]" />
            </div>

            <div className="rounded-[32px] border border-white/10 bg-[#0c1016]/95 p-6 shadow-2xl sm:p-9">
              <div className="text-sm font-semibold uppercase tracking-[0.22em] text-[#d8aa4c]">DreamS AI</div>
              <h2 className="mt-4 text-3xl font-black sm:text-4xl">{title}</h2>
              <p className="mt-3 leading-7 text-gray-400">{description}</p>

              {formError && <p role="alert" className="mt-4 rounded-xl border border-red-400/30 bg-red-400/10 p-4 text-red-200">{formError}</p>}
              {statusMessage && <p role="status" className="mt-4 rounded-xl border border-[#d8aa4c]/25 bg-[#d8aa4c]/10 p-4 text-[#f5ddb0]">{statusMessage}</p>}

              {mode === "reset" && !recovery ? (
                <p role="status" className="mt-8 text-gray-300">Sprawdzamy link do resetowania hasła…</p>
              ) : mode === "reset" && !recovery?.userId ? (
                <form className="mt-8" onSubmit={(event) => { event.preventDefault(); void sendResetEmail(); }}>
                  {recovery?.message && <p role="alert" className="mb-5 text-amber-200">{recovery.message}</p>}
                  <label htmlFor="recovery-email" className="mb-2 block text-sm font-medium text-gray-300">Adres e-mail</label>
                  <input id="recovery-email" type="email" autoComplete="email" required
                    value={email} onChange={(event) => setEmail(event.target.value)}
                    className="w-full rounded-2xl border border-white/10 bg-[#161b22] px-5 py-4 outline-none focus:border-[#d8aa4c]/70" />
                  <button type="submit" disabled={loading}
                    className="mt-5 w-full rounded-2xl bg-[#f0c56e] px-6 py-4 font-bold text-black disabled:opacity-50">
                    {loading ? "Wysyłanie…" : "Wyślij link do resetu hasła"}
                  </button>
                  <Link href="/login" className="mt-5 block text-center text-sm font-semibold text-[#f0c56e]">Wróć do logowania</Link>
                </form>              ) : (
                <div className="mt-8">
                  {mode === "reset" ? (
                    <div>
                      <label htmlFor="auth-new-password" className="mb-2 block text-sm font-medium text-gray-300">Nowe hasło</label>
                      <input
                        id="auth-new-password"
                        autoComplete="new-password"
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Minimum 6 znaków"
                        className="w-full rounded-2xl border border-white/10 bg-[#161b22] px-5 py-4 outline-none focus:border-[#d8aa4c]/70"
                      />
                    </div>
                  ) : (
                    <div className="space-y-5">
                      <div>
                        <label htmlFor="auth-email" className="mb-2 block text-sm font-medium text-gray-300">Adres e-mail</label>
                        <input
                          id="auth-email"
                          autoComplete="email"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="np. kontakt@firma.pl"
                          className="w-full rounded-2xl border border-white/10 bg-[#161b22] px-5 py-4 outline-none focus:border-[#d8aa4c]/70"
                        />
                      </div>

                      <div>
                        <label htmlFor="auth-password" className="mb-2 block text-sm font-medium text-gray-300">Hasło</label>
                        <input
                          id="auth-password"
                          autoComplete={mode === "register" ? "new-password" : "current-password"}
                          type="password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              if (mode === "register") register();
                              else login();
                            }
                          }}
                          placeholder="Minimum 6 znaków"
                          className="w-full rounded-2xl border border-white/10 bg-[#161b22] px-5 py-4 outline-none focus:border-[#d8aa4c]/70"
                        />
                      </div>

                      {mode === "register" && (
                        <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-sm leading-6 text-gray-400">
                          <input
                            type="checkbox"
                            checked={acceptedTerms}
                            onChange={(e) => setAcceptedTerms(e.target.checked)}
                            className="mt-1 h-4 w-4 accent-[#d8aa4c]"
                          />
                          <span>
                            Akceptuję{" "}
                            <Link href="/terms" target="_blank" className="font-semibold text-[#f0c56e] hover:underline">
                              Regulamin
                            </Link>{" "}
                            oraz{" "}
                            <Link href="/privacy-policy" target="_blank" className="font-semibold text-[#f0c56e] hover:underline">
                              Politykę prywatności
                            </Link>.
                          </span>
                        </label>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={loading}
                    onClick={mode === "register" ? register : mode === "reset" ? updatePassword : login}
                    className="mt-7 w-full rounded-2xl bg-gradient-to-r from-[#d8aa4c] to-[#f4ca73] px-6 py-4 text-lg font-bold text-black disabled:opacity-50"
                  >
                    {loading
                      ? "Ładowanie..."
                      : mode === "register"
                        ? "Zarejestruj się"
                        : mode === "reset"
                          ? "Zmień hasło"
                          : "Zaloguj się"}
                  </button>

                  {mode !== "reset" && (
                    <>
                      <div className="my-6 flex items-center gap-4">
                        <div className="h-px flex-1 bg-white/10" />
                        <span className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500">lub</span>
                        <div className="h-px flex-1 bg-white/10" />
                      </div>

                      <button
                        type="button"
                        disabled={loading}
                        onClick={signInWithGoogle}
                        className="flex w-full items-center justify-center gap-3 rounded-2xl border border-white/10 bg-white px-6 py-4 font-bold text-black transition hover:bg-gray-100 disabled:opacity-50"
                      >
                        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                          <path fill="#4285F4" d="M21.6 12.227c0-.709-.064-1.391-.182-2.045H12v3.868h5.382a4.6 4.6 0 0 1-1.996 3.018v2.509h3.232c1.891-1.741 2.982-4.305 2.982-7.35Z" />
                          <path fill="#34A853" d="M12 22c2.7 0 4.964-.895 6.618-2.423l-3.232-2.509c-.895.6-2.041.955-3.386.955-2.605 0-4.809-1.759-5.595-4.123H3.064v2.591A9.997 9.997 0 0 0 12 22Z" />
                          <path fill="#FBBC05" d="M6.405 13.9A6.014 6.014 0 0 1 6.091 12c0-.659.114-1.3.314-1.9V7.509H3.064A9.997 9.997 0 0 0 2 12c0 1.614.386 3.141 1.064 4.491L6.405 13.9Z" />
                          <path fill="#EA4335" d="M12 5.977c1.468 0 2.786.505 3.823 1.495l2.864-2.863C16.959 2.995 14.695 2 12 2a9.997 9.997 0 0 0-8.936 5.509L6.405 10.1C7.191 7.736 9.395 5.977 12 5.977Z" />
                        </svg>
                        {mode === "register" ? "Zarejestruj się przez Google" : "Kontynuuj z Google"}
                      </button>
                    </>
                  )}

                  {mode === "login" && (
                    <a href="/reset-password" className="mt-4 block rounded-2xl border border-white/10 px-6 py-4 text-center font-semibold text-gray-300 hover:bg-white/5">
                      Nie pamiętasz hasła?
                    </a>
                  )}

                  {mode !== "reset" && (
                    <div className="mt-6 text-center text-sm">
                      <a
                        href={authLink(mode === "register" ? "/login" : "/register", locationSearch)}
                        className="font-semibold text-[#f0c56e] hover:text-white"
                      >
                        {mode === "register" ? "Masz konto? Zaloguj się" : "Nie masz konta? Załóż je"}
                      </a>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
