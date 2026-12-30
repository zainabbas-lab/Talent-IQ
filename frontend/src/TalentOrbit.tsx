import {Headset,Moon,Sun,ShieldCheck,Users,Zap} from "lucide-react";
import {useState} from "react";

export function Wordmark(){
  return <span className="pl-word">PureL<span>o</span><em>gi</em><span>cs</span></span>
}

export function OfficeIntro(){
  const [dark,setDark]=useState(false);
  return <>
    <header className="pl-head" data-night={dark}>
      <Wordmark/>
      <details><summary><Headset size={19}/> Need Help?</summary>
        <p>Use your account email to sign in. If you’ve forgotten your password, select Forgot password to request a reset link. The link expires after 15 minutes.</p>
      </details>
      <button type="button" aria-label="Dark mode" aria-pressed={dark} onClick={()=>setDark(!dark)}>{dark?<Sun/>:<Moon fill="currentColor"/>}</button>
    </header>
    <aside className="pl-intro">
      Welcome to<br/><Wordmark/>
      <h2>Build. Innovate. Grow Together.</h2>
      <p>Sign in to your account and<br/>continue your journey with us.</p>
      <div><Zap/><span>Super Fast<small>Review resumes in batches</small></span></div>
      <div><ShieldCheck/><span>Secure &amp; Reliable<small>Manage your active sessions</small></span></div>
      <div><Users/><span>Built for Teams<small>Track candidates from shortlist to hire</small></span></div>
      <footer>Let’s Build<br/>A Better Tomorrow</footer>
    </aside>
  </>
}
