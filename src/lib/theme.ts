export const THEME_KEY = "radar-tema";

export type Theme = "light" | "dark";

/** Usa a escolha salva ou, sem ela, o tema do aparelho. Roda antes da tela. */
export const THEME_SCRIPT = `(function(){var t;try{t=localStorage.getItem("${THEME_KEY}")}catch(e){}if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.setAttribute("data-theme",t)})()`;
