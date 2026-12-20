import {IMAGE_LIMITS} from '../core/custom-images.mjs';
import {validateProject,missingResources} from '../core/project.mjs';
import {verifyProjectImages} from './custom-images.mjs';
import {readJson} from './request-security.mjs';

const projectBody=request=>readJson(request,IMAGE_LIMITS.projectBytes);

// Called after the shared local-session and notice checks. The normal API
// still returns complete records. An editor saving its own snapshot needs
// only the acknowledgement, including the revision for the next write.
export async function projectRoute(request,response,url,{store,catalog}){
 const {pathname,searchParams}=url;
 const method=request.method;
 const savedResponse=(id,record,status=200)=>{
  const {revision,savedAt}=record;
  return {status,data:searchParams.get('summary')==='1'?{id,revision,savedAt}:record};
 };
 if(pathname==='/api/projects'){
  if(method==='GET'){
   const data=searchParams.get('exists')==='1'?{exists:await store.hasProjects()}:await store.list();
   return {status:200,data};
  }
  if(method==='POST'){
   const record=await store.create(await projectBody(request));
   return savedResponse(record.id,record,201);
  }
  return null;
 }
 if(pathname==='/api/projects/check'&&method==='POST'){
  const project=verifyProjectImages(validateProject(await projectBody(request)));
  return {status:200,data:{project,missing:missingResources(project,catalog),catalogChanged:project.catalogVersion!==catalog.version}};
 }
 const match=pathname.match(/^\/api\/projects\/([\w-]+)(\/download)?$/);
 if(!match)return null;
 const [,id,download]=match;
 if(method==='DELETE'&&!download){
  return {status:200,data:await store.delete(id,await readJson(request,1024))};
 }
 if(method==='GET'){
  if(download){
   const saved=await store.open(id);
   response.setHeader('Content-Disposition','attachment; filename="'+id+'.gf2story.json"');
   return {status:200,data:saved.project};
  }
  const saved=await store.openWithRecovery(id);
  const missing=missingResources(saved.project,catalog);
  const recoveryMissing=saved.recovery?missingResources(saved.recovery.project,catalog):undefined;
  return {status:200,data:{...saved,missing,recoveryMissing,catalogChanged:saved.project.catalogVersion!==catalog.version}};
 }
 if((method==='PUT'||method==='PATCH')&&!download){
  const {project,expectedRevision}=await projectBody(request);
  return savedResponse(id,await store.save(id,project,{expectedRevision,recovery:method==='PATCH'}));
 }
 return null;
}
