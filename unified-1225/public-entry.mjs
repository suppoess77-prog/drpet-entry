import {publicHomeEntryDestination} from './public-home-navigation.mjs?v=20261122-home-alignment';

const destination = publicHomeEntryDestination(window.location.href);
if (destination) window.location.replace(destination);
else await import('./app.mjs?v=20261125-homepage-entry2');
