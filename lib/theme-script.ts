// Server-safe module (no "use client"): imported by app/layout.tsx.
/** Inline script for <head>: sets data-theme before first paint, no flash. */
export const themeBootScript = `(function(){try{var s=JSON.parse(localStorage.getItem("cvcraft:settings")||"{}");var t=(s.state&&s.state.theme)||"system";if(t==="system"){t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme="light"}})();`;
