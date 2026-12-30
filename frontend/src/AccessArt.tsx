import {useState} from "react";
import {Eye,EyeOff,LockKeyhole} from "lucide-react";
import type {UseFormRegisterReturn} from "react-hook-form";

export function PasswordField({field,error,recover,confirm=false,login=false}:{recover?:()=>void;field:UseFormRegisterReturn;error?:string;confirm?:boolean;login?:boolean}) {
  const [visible, toggle] = useState(false);
  const [length,setLength] = useState(0);
  const id = confirm ? "confirm_password" : "password";
  const Icon = visible ? EyeOff : Eye;
  return (
    <div className="password-row">
      <label htmlFor={id}>
        {confirm ? "Confirm password" : "Password"}<sup aria-hidden="true">*</sup>
        {!confirm && !login && <small aria-live="polite">{length>=12?"✓ Minimum length met":"12 characters minimum"}</small>}
      </label>
      {login && <button type="button" className="recover" onClick={recover}>Forgot password?</button>}
      <div className="entry">
        <LockKeyhole />
        <input
          id={id}
          required
          {...field}
          onInput={event=>setLength(event.currentTarget.value.length)}
          aria-invalid={!!error}
          aria-describedby={error?id+"-error":undefined}
          minLength={12}
          maxLength={256}
          type={visible ? "text" : "password"}
          autoComplete={login ? "current-password" : "new-password"}
          placeholder={
            confirm
              ? "Repeat your password"
              : login
                ? "Enter your password"
                : "Choose a password"
          }
        />
        <button
          type="button"
          aria-label={
            (visible ? "Hide " : "Show ") +
            (confirm ? "confirmation password" : "password")
          }
          onClick={() => toggle(!visible)}
        >
          <Icon key={String(visible)} />
        </button>
      </div>
      {error&&<span id={id+"-error"} role="alert" className="field-error">{error}</span>}
    </div>
  );
}
