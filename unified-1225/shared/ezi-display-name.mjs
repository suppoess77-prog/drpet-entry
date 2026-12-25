// Presentation only: keep the existing hospital name and its exact spacing.
export function formatEziDisplayName(node,value){
 if(typeof value!=='string'||!/^(?:24시\s*)?이지\s*동물\s*의료\s*센터$/.test(value))return false;
 const match=value.match(/^(24시)(\s*)(.*)$/);
 const doc=node.ownerDocument, part=doc.createElement('span');
 part.textContent=match?match[3]:value;
 part.style.cssText='display:inline-block;white-space:nowrap;word-break:keep-all;overflow-wrap:normal;font-size:inherit';
 node.classList.add('dp-ezi-display-name');
 if(match)node.replaceChildren(doc.createTextNode(match[1]+match[2]),doc.createElement('wbr'),part);
 else node.replaceChildren(part);
 return true;
}
