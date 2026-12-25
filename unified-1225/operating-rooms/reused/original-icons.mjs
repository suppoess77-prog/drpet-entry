// Original 032 icon definitions only. No runtime imported.
const paths = {
 home:'M3 11 12 3l9 8M5 10v11h5v-6h4v6h5V10', calendar:'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16m-11 4h2m3 0h2m-7 4h2',
 campaign:'M4 10v5h4l10 5V5L8 10H4zm4 5 2 6m10-13 3-2m-3 9 3 2', support:'M12 21S3 15 3 8a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 7-9 13-9 13Z',
 users:'M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2m13-18a4 4 0 0 1 0 8m5 10v-2a4 4 0 0 0-3-4M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
 business:'M3 21h18M5 21V5h14v16M9 5V3h6v2M9 9h1m4 0h1m-6 4h1m4 0h1m-6 4h1m4 0h1', bell:'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4',
 grid:'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z', arrow:'M5 12h14m-5-5 5 5-5 5', back:'m14 5-7 7 7 7', menu:'M4 6h16M4 12h16M4 18h16', close:'m5 5 14 14M5 19 19 5', shield:'M12 3 3 7v6c0 5 9 9 9 9s9-4 9-9V7L12 3Zm-5 9 3 3 7-7', check:'m5 12 4 4L19 6', user:'M20 21v-2a7 7 0 0 0-14 0v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z', search:'m21 21-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z', paw:'M8 13c2-4 6-4 8 0s5 7 0 7c-2 0-2-1-4-1s-2 1-4 1c-5 0-2-5 0-7ZM5 6v2m5-5v3m5-3v3m5 0v2'
};
export const icon=(name='grid')=>`<svg class="dp-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]||paths.grid}"/></svg>`;
