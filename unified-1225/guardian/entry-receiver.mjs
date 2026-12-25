import {readEntryContext,renderEntryContext} from './entry-context.mjs';
const host=document.querySelector('#clinic-entry-context');
if(host){const context=readEntryContext(location.search);host.hidden=!context;if(context)renderEntryContext(document,host,location.search);}
