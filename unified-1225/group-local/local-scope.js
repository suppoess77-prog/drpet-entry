// No tokens or API calls. Separate local data per current verified member and room.
const localScope=new URLSearchParams(location.search).get('localScope')||'';
const localScopeValid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}_[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(localScope);
const GROUP_LOCAL_KEY='doctorpet-operating-group-local-v1:'+(localScopeValid?localScope:'standalone');
