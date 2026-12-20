(() => {
  const standalone = () =>
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;

  const button = document.createElement("button");
  button.type = "button";
  button.className = "pwa-install-button";
  button.textContent = "↓ INSTALL NEON";
  button.setAttribute("aria-label", "Install NEON System");
  Object.assign(button.style, {
    display:"flex",width:"calc(100% - 8px)",minHeight:"36px",alignItems:"center",
    justifyContent:"center",margin:"0 4px 13px",padding:"8px 12px",
    border:"1px solid rgba(111,194,255,.32)",borderRadius:"9px",
    background:"rgba(18,31,54,.72)",color:"#c9eaff",
    font:"700 10px/1.3 Inter,system-ui,sans-serif",letterSpacing:".09em",
    cursor:"pointer",boxSizing:"border-box"
  });

  const help = document.createElement("div");
  help.setAttribute("role","status");
  help.setAttribute("aria-live","polite");
  Object.assign(help.style,{
    display:"none",margin:"0 4px 12px",padding:"10px 11px",
    border:"1px solid rgba(111,194,255,.25)",borderRadius:"8px",
    background:"rgba(7,13,27,.96)",color:"#d7e4ff",
    font:"500 11px/1.55 Inter,system-ui,sans-serif",boxSizing:"border-box"
  });

  const mount = () => {
    const header = document.querySelector("#sidebar .sidebar-header");
    if (header && !button.isConnected) {
      header.insertAdjacentElement("afterend",button);
      button.insertAdjacentElement("afterend",help);
    } else if (!button.isConnected && document.body) {
      Object.assign(button.style,{
        position:"fixed",right:"16px",bottom:"max(16px, env(safe-area-inset-bottom))",
        zIndex:"1000",width:"auto",margin:"0",padding:"11px 14px",
        boxShadow:"0 8px 28px rgba(0,0,0,.28)"
      });
      document.body.append(button,help);
    }
  };

  const showHelp = () => {
    const isiOS = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    help.textContent = isiOS
      ? "On iPhone or iPad: open the Share menu in Safari, choose “Add to Home Screen”, then tap “Add”."
      : "Use your browser’s “Install app” option, usually in the address bar or browser menu (⋮).";
    help.style.display = "block";
  };

  let deferredPrompt = null;
  mount();
  if (standalone()) button.style.display = "none";

  window.addEventListener("beforeinstallprompt",(event) => {
    event.preventDefault();
    deferredPrompt = event;
  });
  window.addEventListener("appinstalled",() => {
    deferredPrompt = null;
    button.style.display = "none";
    help.style.display = "none";
  });

  button.addEventListener("click",async () => {
    if (!deferredPrompt) { showHelp(); return; }
    const promptEvent = deferredPrompt;
    deferredPrompt = null;
    help.style.display = "none";
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice && choice.outcome === "accepted") button.style.display = "none";
    } catch { showHelp(); }
  });
  button.addEventListener("mouseenter",() => {button.style.background="rgba(35,59,96,.86)";button.style.borderColor="#6fc2ff";});
  button.addEventListener("mouseleave",() => {button.style.background="rgba(18,31,54,.72)";button.style.borderColor="rgba(111,194,255,.32)";});

  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    window.addEventListener("load",() => {
      navigator.serviceWorker.register("/sw.js",{scope:"/"}).catch((error) => {
        console.warn("NEON PWA service worker registration failed:",error);
      });
    },{once:true});
  }
})();
