import { useState } from "react";
import { Eye, EyeOff, LockKeyhole } from "lucide-react";

export function AccessArt() {
  return (
    <svg
      className="tidal"
      aria-hidden="true"
      viewBox="0 0 1440 700"
      preserveAspectRatio="none"
    >
      <defs>
        {["#95caff", "#518fff", "#225fff", "#103bd6"].map((color, i) => (
          <linearGradient key={color} id={"sea" + i} x2="0" y2="1">
            <stop stopColor={color} />
            <stop offset="1" stopColor="#0929b8" />
          </linearGradient>
        ))}
      </defs>
      {Array.from({ length: 4 }, (_, i) => {
        const y = 130 + i * 95;
        const path = `M-10 ${y} C210 ${y - 190} 360 ${650 - i * 50} 720 ${480 + i * 56} S1150 ${y - 240} 1450 ${y + 90}`;
        return (
          <g
            key={i}
            transform={i % 2 ? "translate(1440 0) scale(-1 1)" : undefined}
          >
            <path d={path + " V900 H-10Z"} fill={"url(#sea" + i + ")"} />
            {Array.from({ length: 35 }, (_, n) => (
              <path
                key={n}
                d={path}
                fill="none"
                stroke="white"
                opacity={n === 0 ? 0.8 : 0.25}
                strokeWidth=".8"
                transform={`translate(0 ${n * 6}) skewY(${-n * 0.14})`}
              />
            ))}
          </g>
        );
      })}
    </svg>
  );
}

export function PasswordField({ confirm = false, login = false }) {
  const [visible, toggle] = useState(false);
  const id = confirm ? "confirm_password" : "password";
  const Icon = visible ? EyeOff : Eye;
  return (
    <div>
      <label htmlFor={id}>
        {confirm ? "Confirm password" : "Password"}
        {!confirm && !login && <small>12 characters minimum</small>}
      </label>
      <div className="entry">
        <LockKeyhole />
        <input
          id={id}
          required
          name={id}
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
          <Icon />
        </button>
      </div>
    </div>
  );
}
