"use client";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import type { ThemeModePreference } from "@openuidev/react-ui";

const CHOICES: { value: ThemeModePreference; label: string; Icon: typeof Sun }[] = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "system", label: "System", Icon: Monitor },
];

/**
 * Light, Dark or System, at the top right of the chat. The choice is kept in this browser
 * (OpenUI's useThemeModePreference saves it); System follows the computer's setting.
 */
export function ThemeMenu({
  preference,
  onChange,
}: {
  preference: ThemeModePreference;
  onChange: (next: ThemeModePreference) => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const current = CHOICES.find((c) => c.value === preference) ?? CHOICES[2];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    items.current[CHOICES.indexOf(current)]?.focus();
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open, current]);

  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  const onMenuKey = (e: KeyboardEvent) => {
    const at = items.current.indexOf(document.activeElement as HTMLButtonElement);
    let next = -1;
    if (e.key === "ArrowDown") next = (at + 1) % CHOICES.length;
    else if (e.key === "ArrowUp") next = (at - 1 + CHOICES.length) % CHOICES.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = CHOICES.length - 1;
    else if (e.key === "Escape") close();
    else if (e.key === "Tab") setOpen(false);
    else return;
    if (e.key !== "Tab") e.preventDefault();
    if (next >= 0) items.current[next]?.focus();
  };

  return (
    <div className="theme-menu" ref={root}>
      <button
        ref={button}
        type="button"
        className="theme-menu__button"
        title={`Theme: ${current.label}`}
        aria-label={`Theme: ${current.label}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <current.Icon size={16} aria-hidden="true" />
      </button>
      {open && (
        <div className="theme-menu__list" role="menu" aria-label="Theme" onKeyDown={onMenuKey}>
          <div className="account-menu__heading">Theme</div>
          {CHOICES.map(({ value, label, Icon }, i) => (
            <button
              key={value}
              ref={(el) => {
                items.current[i] = el;
              }}
              type="button"
              role="menuitemradio"
              aria-checked={value === preference}
              className="theme-menu__item"
              onClick={() => {
                onChange(value);
                close();
              }}
            >
              <Icon size={15} aria-hidden="true" />
              {label}
              <span className="account-menu__check" aria-hidden="true">
                {value === preference ? "✓" : ""}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
