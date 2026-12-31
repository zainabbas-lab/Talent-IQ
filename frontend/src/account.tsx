import {useForm} from "react-hook-form";
import {Skeleton} from "./Skeleton";
import {zodResolver} from "@hookform/resolvers/zod";
import {accessSchema} from "./validation";
import {PasswordField} from "./AccessArt";
import {LogIn, Mail, UserRound, UserPlus, ShieldCheck} from "lucide-react";
import "./access.css";
import { ListingHeader } from "./ListingHeader";
import {OfficeIntro,Wordmark} from "./TalentOrbit";
import { useState, useEffect, type ReactNode } from "react";
import { request } from "./api";
const titles = {
  login: "Sign in",
  signup: "Create account",
  forgot: "Send reset link",
  reset: "Set new password",
};
type Mode = keyof typeof titles;
const terms = import.meta.env.VITE_TERMS_URL;
const privacy = import.meta.env.VITE_PRIVACY_URL;


export function Gate({ render }: { render: (email: string, name:string) => ReactNode }) {
  const [name,setName]=useState("");
  const [token] = useState(() =>
    location.hash.startsWith("#reset=") ? location.hash.slice(7) : "",
  );
  const [mode, set] = useState<Mode>(token ? "reset" : "login");
  const {register,handleSubmit,reset,setValue,getValues,setFocus,formState:{errors}}=useForm({
    resolver:zodResolver(accessSchema(mode)),mode:"onTouched",shouldUnregister:true
  });
  const [email, user] = useState("");
  const [session,setSession] = useState<"checking"|"ready"|"unavailable">(token?"ready":"checking");
  const [attempt,retry] = useState(0);
  const [busy, wait] = useState(false);
  const [message, note] = useState("");
  const [success, setSuccess] = useState(false);
  useEffect(() => {
    let active=true;
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),15000);
    const expire = () => {
      controller.abort();
      localStorage.removeItem("talentiq_email");
      user("");
      setSession("ready");
    };
    const storage=(event:StorageEvent)=>{
      if(event.key==="talentiq_email" || event.key===null) {
        active=false;
        controller.abort();
        setSession("checking");
        retry(n=>n+1);
      }
    };
    window.addEventListener("storage",storage);
    window.addEventListener("expired", expire);
    if (token) {
      history.replaceState(null, "", location.pathname);
      expire();
    } else
      request<{ email: string, full_name?:string }>("/auth/me", {
        signal: controller.signal,
      })
        .then((r) => {
          if(!active)return;
          localStorage.setItem("talentiq_email", r.email);
          user(r.email);
          setName(r.full_name || "");
          setSession("ready");
        })
        .catch(err=>{
          if(!active)return;
          if(err.status===401)expire();
          else setSession("unavailable");
        });
    return () => {
      active=false;clearTimeout(timer);controller.abort();
      window.removeEventListener("expired",expire);
      window.removeEventListener("storage",storage);
    };
  }, [attempt]);
  if(session==="checking" && localStorage.getItem("talentiq_email"))return render(
    localStorage.getItem("talentiq_email") || "", name,
  );
  if(session==="unavailable")return <main className="access"><section role="alert">
    <h1>Connection interrupted</h1><p>We couldn’t verify your session. Please retry.</p>
    <button className="enter" onClick={()=>{setSession("checking");retry(n=>n+1)}}>Retry</button>
  </section></main>;
  if (email) return render(email,name);
  const switchMode=(next:Mode)=>{
    const address=getValues("email");
    reset();set(next);note("");
    requestAnimationFrame(()=>{
      if(address && next==="forgot") setValue("email",address);
      setFocus(next==="signup"?"full_name":next==="reset"?"password":"email");
    });
  };
  return (
    <main className="access">
      <OfficeIntro/>
      <section>
      <div className="pl-card-brand"><Wordmark/><div>Your Ideas. Our Technology.</div></div>
      {(mode==="login"||mode==="signup")&&<div className="pl-switch">
        <button type="button" disabled={busy} aria-pressed={mode==="login"} onClick={()=>mode!=="login"&&switchMode("login")}><UserRound/>Login</button>
        <button type="button" disabled={busy} aria-pressed={mode==="signup"} onClick={()=>mode!=="signup"&&switchMode("signup")}><UserPlus/>Sign Up</button>
      </div>}
      <form
        key={mode}
        noValidate onSubmit={handleSubmit(async (data) => {
          if(busy || session==="checking")return;
          wait(true);
          setSuccess(false);
          note("");
          try {
            const result = await request<{ email: string,full_name?:string }>("/auth/" + mode, {
              method: "POST",
              body: JSON.stringify(mode==="reset"?{password:data.password,token}:data),
            });
            if (mode === "forgot" || mode === "reset") {
              setSuccess(true);
              note(
                mode === "forgot"
                  ? "If registered, check your inbox for a link valid for 15 minutes."
                  : "Password updated. Sign in again.",
              );
              reset();set("login");
            } else {
              localStorage.setItem("talentiq_email", result.email);
              user(result.email);
              setSession("ready");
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
        },()=>note(""))}
      >
        <h1>{{login:"Welcome Back 👋",signup:"Create an account",forgot:"Reset your password",reset:"New password"}[mode]}</h1>
        <p>{{login:"Sign in to your PureLogics account",signup:"Set up your TalentIQ recruiter profile.",forgot:"Enter your account email. The reset link lasts 15 minutes.",reset:"Choose a new password for your account."}[mode]}</p>
        <fieldset className={mode} disabled={busy}>
        {message && <div className={success?"notice":"notice problem"} role={success?"status":"alert"}>{message}
          {mode==="reset" && /expired|invalid.*link/i.test(message) && <button type="button" onClick={()=>switchMode("forgot")}>Request another link</button>}
        </div>}
        {mode==="signup" && <label>Full name<sup aria-hidden="true">*</sup><span className="entry"><UserRound/><input required {...register("full_name")} autoComplete="name" aria-invalid={!!errors.full_name} placeholder="Your full name"/></span>{errors.full_name&&<span className="field-error" role="alert">{errors.full_name.message}</span>}</label>}
        {mode!=="reset" && <label>Email address<sup aria-hidden="true">*</sup><span className="entry"><Mail/><input required {...register("email")} type="text" inputMode="email" autoCapitalize="none" spellCheck={false} autoComplete="username" aria-invalid={!!errors.email} placeholder="you@company.com"/></span>{errors.email&&<span className="field-error" role="alert">{errors.email.message}</span>}</label>}
        {mode!=="forgot" && <PasswordField field={register("password",{deps:["confirm_password"]})} error={errors.password?.message} login={mode==="login"} recover={()=>switchMode("forgot")}/>}
        {(mode==="signup"||mode==="reset") && <PasswordField field={register("confirm_password")} error={errors.confirm_password?.message} confirm/>}
        <button className="enter" disabled={busy || session==="checking"} aria-label={session==="checking"?"Checking session":titles[mode]} aria-busy={busy || session==="checking"}>
        {busy || session==="checking"?<span className="action-spinner"/>:<><LogIn/>{titles[mode]}</>}
        </button>
        {mode==="signup" && (terms||privacy) && <div className="policies">
          {terms&&<a href={terms} target="_blank" rel="noopener noreferrer">Terms of use</a>}
          {privacy&&<a href={privacy} target="_blank" rel="noopener noreferrer">Privacy policy</a>}
        </div>}
        {(mode==="forgot"||mode==="reset")&&<div className="alternate">
        <button type="button" onClick={()=>switchMode("login")}>Back to sign in</button>
        </div>}
        <div className="pl-trust"><ShieldCheck size={17}/>PureLogics · TalentIQ Recruitment Intelligence</div>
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

type AccountCacheKey = "history" | "sessions";
const ACCOUNT_CACHE_TTL = 30_000;
const accountCache: Partial<Record<AccountCacheKey, { rows: Row[]; fetchedAt: number }>> = {};

function setAccountCache(key: AccountCacheKey, rows: Row[]) {
  accountCache[key] = { rows, fetchedAt: Date.now() };
}

export function Account({
  history,
  email,
}: {
  history: boolean;
  email: string;
}) {
  const cacheKey: AccountCacheKey = history ? "history" : "sessions";
  const cached = accountCache[cacheKey];
  const [rows, update] = useState<Row[] | undefined>(cached?.rows);
  const [error, fail] = useState("");
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const fresh = await request<Row[]>(history ? "/auth/history" : "/auth/sessions");
        setAccountCache(cacheKey, fresh);
        if (active) {
          update(fresh);
          fail("");
        }
      } catch {
        // Keep cached data visible during a temporary refresh failure.
        if (active && !accountCache[cacheKey]?.rows) fail("Unable to load account data.");
      }
    };

    const isStale = !cached || Date.now() - cached.fetchedAt > ACCOUNT_CACHE_TTL;
    if (isStale) void refresh();
    return () => {
      active = false;
    };
  }, [cacheKey, history]);
  return (
    <section className="panel account listing-page">
      <ListingHeader title={history ? "History" : "Settings"}
        description={history ? "Review recent actions in your recruitment workspace." : "Manage devices signed in to your TalentIQ account."}
        section={history ? "Recent activity" : "Active sessions"} count={rows?.length}
        action={<span className="account-email-badge" title={email}>{email}</span>} />
      {!error && rows?.length === 0 && <div className="empty-state">{history ? "No activity yet." : "No active sessions."}</div>}
      {error ||
        (!rows
          ? <Skeleton page={history?"History":"Settings"}/>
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
                          else {
                            const next = (rows ?? []).filter((x) => x !== r);
                            update(next);
                            setAccountCache(cacheKey, next);
                          }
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
