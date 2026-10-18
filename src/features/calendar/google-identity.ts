export type GoogleTokenResponse={access_token?:string;expires_in?:number;scope?:string;error?:string};
type TokenConfig={client_id:string;scope:string;include_granted_scopes:boolean;callback:(response:GoogleTokenResponse)=>void;error_callback:(error:{type:string})=>void};
type GoogleOAuth={initTokenClient:(config:TokenConfig)=>{requestAccessToken:(config:{prompt:string})=>void};revoke:(token:string,callback:(response:{successful:boolean})=>void)=>void;hasGrantedAllScopes:(response:GoogleTokenResponse,...scopes:string[])=>boolean};
declare global {interface Window {google?:{accounts:{oauth2:GoogleOAuth}}}}
let loading:Promise<GoogleOAuth>|null=null;
export function loadGoogleIdentity():Promise<GoogleOAuth>{
  if(window.google?.accounts.oauth2)return Promise.resolve(window.google.accounts.oauth2);
  if(loading)return loading;
  loading=new Promise<GoogleOAuth>((resolve,reject)=>{
    const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;script.referrerPolicy='strict-origin-when-cross-origin';
    const timeout=window.setTimeout(()=>fail(),15000);
    function fail(){window.clearTimeout(timeout);script.remove();loading=null;reject(new Error('Não foi possível abrir a conexão Google. Confira sua internet e tente novamente.'));}
    script.onerror=fail;
    script.onload=()=>{window.clearTimeout(timeout);const sdk=window.google?.accounts.oauth2;if(sdk)resolve(sdk);else fail();};
    document.head.append(script);
  });
  return loading;
}
