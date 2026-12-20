import {token} from '/bootstrap.mjs';
import {t} from './i18n.mjs';

// One local API boundary for editor data, media uploads and rendered frames.
// The release checker runs in its own worker and never imports this module.
export async function api(route,{
 method='GET',body,type='application/json',headers={},signal,
 download=false,fallback='本地服务请求失败',
}={}){
 const response=await fetch('/api'+route,{
  method,signal,
  headers:{...headers,'x-gf2-token':token,'content-type':type},
  body:type==='application/json'?JSON.stringify(body):body,
 });
 if(download&&response.ok)return response.blob();
 const data=await response.json();
 if(!response.ok){
  const error=new Error(data?.error??t(fallback));
  error.status=response.status;
  throw error;
 }
 return data;
}
