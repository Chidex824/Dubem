import { useEffect, useRef, useState } from "react";

const SCRIPT_URL = "https://accounts.google.com/gsi/client";

export default function GoogleSignInButton({ onCredential, onError }) {
  const buttonRef = useRef(null);
  const callbacks = useRef({ onCredential, onError });
  const [scriptError, setScriptError] = useState("");
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim();

  useEffect(() => {
    callbacks.current = { onCredential, onError };
  }, [onCredential, onError]);

  useEffect(() => {
    if (!clientId) return undefined;

    let active = true;
    const renderButton = () => {
      if (!active || !window.google?.accounts?.id || !buttonRef.current) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: ({ credential }) => {
          if (credential) callbacks.current.onCredential(credential);
          else callbacks.current.onError("Google did not return an ID token.");
        },
      });
      window.google.accounts.id.renderButton(buttonRef.current, {
        theme: "outline",
        size: "large",
        text: "continue_with",
        shape: "rectangular",
        width: 360,
      });
    };
    const handleError = () => {
      if (active) setScriptError("Google sign-in could not be loaded. Please try again later.");
    };

    let script = document.querySelector(`script[src="${SCRIPT_URL}"]`);
    if (window.google?.accounts?.id) {
      renderButton();
    } else {
      if (!script) {
        script = document.createElement("script");
        script.src = SCRIPT_URL;
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      }
      script.addEventListener("load", renderButton);
      script.addEventListener("error", handleError);
    }

    return () => {
      active = false;
      if (script) {
        script.removeEventListener("load", renderButton);
        script.removeEventListener("error", handleError);
      }
    };
  }, [clientId]);

  if (!clientId) {
    return <p className="note" role="status">Google sign-in is not configured for this app.</p>;
  }

  return (
    <>
      <div ref={buttonRef} />
      {scriptError && <p className="note" role="alert">{scriptError}</p>}
    </>
  );
}
