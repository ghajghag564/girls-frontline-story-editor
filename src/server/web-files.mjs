const webModules = ['project-transfer','api','actor-info','asset-picker','outline','update-worker','app','music','export','image-import','audio-import','tutorial','actors','credits','i18n','translations','video-library','video-frames'];
const coreModules = ['project-package',
 'editor-document','asset-search','update-check','timeline','project','audio-mixer','stage','project-budget','custom-images','local-audio','speakers','video',
 'rights-notice','project-save-queue','model-renderer','actor-state','eye-blink','story-order',
 'story-interface','subtitle-settings','interface-language','catalog-labels','editor-view',
 'example-language','starter-example','asset-categories','background-labels','music-labels','scene-effects',
];
export const staticFiles = new Map([
 ['/','src/web/index.html'],
 ['/style.css','src/web/style.css'],
 ...webModules.map(name=>['/'+name+'.mjs','src/web/'+name+'.mjs']),
 ...coreModules.map(name=>['/core/'+name+'.mjs','src/core/'+name+'.mjs']),
]);
export const staticMimeTypes = {
 '.html':'text/html; charset=utf-8',
 '.css':'text/css; charset=utf-8',
 '.mjs':'text/javascript; charset=utf-8',
 '.ttf':'font/ttf',
 '.woff2':'font/woff2',
};
