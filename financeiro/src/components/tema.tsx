"use client";

import { Moon, Sun } from "lucide-react";
import { Button } from "./ui";


export function BotaoTema() {
  return (
    <Button
      variant="ghost"
      size="icon"
      type="button"
      aria-label="Alternar tema claro/escuro"
      title="Alternar tema"
      onClick={() => {
        const escuro = document.documentElement.classList.toggle("dark");
        localStorage.setItem("tema", escuro ? "escuro" : "claro");
      }}
    >
      <Sun className="hidden h-4 w-4 dark:block" />
      <Moon className="h-4 w-4 dark:hidden" />
    </Button>
  );
}
