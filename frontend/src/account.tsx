import {AccessArt,PasswordField} from "./AccessArt";
import {ArrowRight, Mail, UserRound} from "lucide-react";
import "./access.css";
import { useState, useEffect, type ReactNode } from "react";
import { request } from "./api";
const titles = {
  login: "Sign in",
  signup: "Create account",
  forgot: "Send reset link",
  reset: "Set new password",
};
type Mode = keyof typeof titles;
export function Gate({ render }: { render: (email: string, name:string) => ReactNode }) {
  const [name,setName]=useState("");
  const [token] = useState(() =>
    location.hash.startsWith("#reset=") ? location.hash.slice(7) : "",
  );
  const [mode, set] = useState<Mode>(token ? "reset" : "login");
  const [email, user] = useState<string | null>(() =>
    localStorage.getItem("talentiq_email"),
  );
  const [busy, wait] = useState(false);
  const [message, note] = useState("");
  useEffect(() => {
    const expire = () => {
      localStorage.removeItem("talentiq_email");
      user("");
    };
    window.addEventListener("expired", expire);
    if (token) {
      history.replaceState(null, "", location.pathname);
      expire();
    } else
      request<{ email: string, full_name?:string }>("/auth/me")
        .then((r) => {
          localStorage.setItem("talentiq_email", r.email);
          user(r.email);
          setName(r.full_name || "");
        })
        .catch(expire);
    return () => window.removeEventListener("expired", expire);
  }, []);
  if (email === null)
    return (
      <div className="auth-loading">
        <div className="auth-loading-card">
          <span className="brand-mark">P</span>
          <strong>PureLogics</strong>
          <small>TalentIQ Recruitment Intelligence</small>
          <i />
        </div>
      </div>
    );
  if (email) return render(email,name);
  const switchMode=(next:Mode)=>{set(next);note("")};
  return (
    <main className="access">
      <AccessArt/>
      <section>
      <div className="signature"><svg width="38" height="38" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="12" fill="#185aff"/><path fill="white" d="M7 11h26l-4 6h-6v12l-6 4V17h-6z"/></svg>TalentIQ <span>by PureLogics</span></div>
      <form
        key={mode}
        onSubmit={async (e) => {
          e.preventDefault();
          const data = Object.fromEntries(new FormData(e.currentTarget));
          if(mode==="signup" && data.password!==data.confirm_password) return note("Passwords do not match.");
          wait(true);
          note("");
          try {
            const result = await request<{ email: string,full_name?:string }>("/auth/" + mode, {
              method: "POST",
              body: JSON.stringify({ ...data, token }),
            });
            if (mode === "forgot" || mode === "reset") {
              note(
                mode === "forgot"
                  ? "If registered, check your inbox for a link valid for 15 minutes."
                  : "Password updated. Sign in again.",
              );
              set("login");
            } else {
              localStorage.setItem("talentiq_email", result.email);
              user(result.email);
              setName(result.full_name || "");
            }
          } catch (err) {
            note(
              err instanceof Error && !err.message.includes("[object")
                ? err.message
                : "Check your email and password.",
            );
          } finally {
            wait(false);
          }
        }}
      >
        <h1>{{login:"Welcome back",signup:"Create your account",forgot:"Forgot password?",reset:"New password"}[mode]}</h1>
        <p>{{login:"Sign in to your recruiting workspace.",signup:"Set up your recruiter profile.",forgot:"Enter your work email to get a reset link.",reset:"Choose a new password for your account."}[mode]}</p>
        <fieldset className={mode} disabled={busy}>
        {mode==="signup" && <label>Full name<span className="entry"><UserRound/><input required name="full_name" autoComplete="name" maxLength={120} pattern=".*\S.*" placeholder="Your full name"/></span></label>}
        {mode!=="reset" && <label>Email address<span className="entry"><Mail/><input required type="email" autoComplete="username" name="email" placeholder="you@company.com"/></span></label>}
        {mode!=="forgot" && <PasswordField login={mode==="login"}/>}
        {mode==="signup" && <PasswordField confirm/>}
        {mode==="login" && <button className="recover" type="button" onClick={()=>switchMode("forgot")}>Forgot password?</button>}
        {message && <div role="status">{message}</div>}
        <button className="enter" aria-label={titles[mode]} aria-busy={busy}>
        {busy?<span className="action-spinner"/>:<>{titles[mode]}<ArrowRight/></>}
        </button>
        <div className="alternate">
        {mode==="login"?"New to TalentIQ? ":mode==="signup"?"Already registered? ":""}
        <button type="button" onClick={()=>switchMode(mode==="login"?"signup":"login")}>{mode==="login"?"Create account":mode==="signup"?"Sign in":"Back to sign in"}</button>
        </div>
        </fieldset>
      </form>
      </section>
    </main>
  );
}
type Row = {
  action: string;
  created: number;
  id: string;
  current: boolean;
  device: string;
  expires: number;
};
export function Account({
  history,
  email,
}: {
  history: boolean;
  email: string;
}) {
  const [rows, update] = useState<Row[]>();
  const [error, fail] = useState("");
  useEffect(() => {
    request<Row[]>(history ? "/auth/history" : "/auth/sessions")
      .then(update)
      .catch(() => fail("Unable to load account data."));
  }, []);
  return (
    <section className="panel account">
      <h3>{history ? "Recent activity" : "Active sessions"}</h3>
      <p>{email}</p>
      {error ||
        (!rows
          ? "Loading…"
          : rows.map((r, i) => (
              <article key={i}>
                <strong>
                  {history
                    ? r.action
                    : r.current
                      ? "This device"
                      : "Other session"}
                </strong>
                <small>{new Date(r.created * 1000).toLocaleString()}</small>
                {!history && (
                  <>
                    <p>{r.device}</p>
                    <button
                      className="danger"
                      onClick={async () => {
                        try {
                          await request("/auth/sessions/" + r.id, {
                            method: "DELETE",
                          });
                          if (r.current) location.reload();
                          else update(rows.filter((x) => x !== r));
                        } catch {
                          fail("Refresh to check your sessions.");
                        }
                      }}
                    >
                      {r.current ? "Sign out" : "Revoke session"}
                    </button>
                  </>
                )}
              </article>
            )))}
    </section>
  );
}
