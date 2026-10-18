export type GoogleCodeResponse = { code?: string; error?: string };
type CodeClientConfig = {
  client_id: string;
  scope: string;
  ux_mode: "popup";
  redirect_uri: string;
  callback: (response: GoogleCodeResponse) => void;
  error_callback: (error: { type: string }) => void;
};
type GoogleOAuth = {
  initCodeClient: (config: CodeClientConfig) => {
    requestCode: (config: { prompt: string }) => void;
  };
};

declare global {
  interface Window {
    google?: { accounts: { oauth2: GoogleOAuth } };
  }
}

let loading: Promise<GoogleOAuth> | null = null;

export function loadGoogleIdentity(): Promise<GoogleOAuth> {
  if (window.google?.accounts.oauth2) return Promise.resolve(window.google.accounts.oauth2);
  if (loading) return loading;

  loading = new Promise<GoogleOAuth>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.referrerPolicy = "strict-origin-when-cross-origin";
    const timeout = window.setTimeout(() => fail(), 15_000);
    function fail() {
      window.clearTimeout(timeout);
      script.remove();
      loading = null;
      reject(new Error("Não foi possível abrir a conexão Google. Confira sua internet e tente novamente."));
    }
    script.onerror = fail;
    script.onload = () => {
      window.clearTimeout(timeout);
      const sdk = window.google?.accounts.oauth2;
      if (sdk) resolve(sdk);
      else fail();
    };
    document.head.append(script);
  });
  return loading;
}
