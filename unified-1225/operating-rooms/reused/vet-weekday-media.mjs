// Pure calendar selection. Index is Sunday=0 ... Saturday=6 in Asia/Seoul.
const DAY=86400000,OFFSET=9*3600000;
export function kstWeekday(now=Date.now()){
 const t=Number(now);if(!Number.isFinite(t))throw new TypeError('A finite timestamp is required');
 return new Date(t+OFFSET).getUTCDay();
}
export function millisecondsToNextKstDay(now=Date.now()){
 const t=Number(now);if(!Number.isFinite(t))throw new TypeError('A finite timestamp is required');
 const remainder=((t+OFFSET)%DAY+DAY)%DAY;
 return DAY-remainder;
}
export function selectWeekdayMedia(verifiedSeven,now=Date.now()){
 if(!Array.isArray(verifiedSeven)||verifiedSeven.length!==7||verifiedSeven.some(m=>!m?.src||!m?.poster||!m?.source||!m?.license))throw new TypeError('Seven verified local media records are required');
 return verifiedSeven[kstWeekday(now)];
}

export const WEEKDAY_MEDIA=Object.freeze([
  {
    "theme": "sunset",
    "label": "잔잔한 노을",
    "src": "./assets/healing-sunset.mp4",
    "poster": "./assets/healing-sunset-poster.jpg",
    "source": "https://www.pexels.com/video/sunset-view-from-the-beach-shore-5457918/",
    "license": "https://www.pexels.com/license/",
    "author": "Peggy Anke",
    "sha256": "0f5caf4d7be996273245273f3ec99b8260dded56cebfa245ec1c15f208a3eeed",
    "duration": 13.75
  },
  {
    "theme": "forest",
    "label": "햇살이 드는 숲",
    "src": "./assets/healing-forest.mp4",
    "poster": "./assets/healing-forest-poster.jpg",
    "source": "https://www.pexels.com/video/a-shot-of-sun-flare-behind-the-trees-4340871/",
    "license": "https://www.pexels.com/license/",
    "author": "Peggy Anke",
    "sha256": "4f4662ea8fd3630971b4a33bece9bbe8ef7916d8b68179ac6f1036fcc2d397c6",
    "duration": 6.033333
  },
  {
    "theme": "stream",
    "label": "숲속 계곡",
    "src": "./assets/healing-stream.mp4",
    "poster": "./assets/healing-stream-poster.jpg",
    "source": "https://www.pexels.com/video/tranquil-forest-stream-in-lush-greenery-29472653/",
    "license": "https://www.pexels.com/license/",
    "author": "Vasilis Karkalas",
    "sha256": "fe8911956f16b8e04f4aa148e8a979b6f00522b7a9fc5372b55a1a27af9a1372",
    "duration": 9.6096
  },
  {
    "theme": "waterfall",
    "label": "폭포",
    "src": "./assets/healing-waterfall.mp4",
    "poster": "./assets/healing-waterfall-poster.jpg",
    "source": "https://www.pexels.com/video/vertical-video-of-a-waterfalls-8859850/",
    "license": "https://www.pexels.com/license/",
    "author": "Pavel Danilyuk",
    "sha256": "719bde5eccced2dea03efed1ed42ff831de971dab94eeb1bdc191f6a0ad55189",
    "duration": 14.6
  },
  {
    "theme": "lake",
    "label": "산과 호수",
    "src": "./assets/healing-lake.mp4",
    "poster": "./assets/healing-lake-poster.jpg",
    "source": "https://www.pexels.com/video/peaceful-mountain-lake-shoreline-scene-32109763/",
    "license": "https://www.pexels.com/license/",
    "author": "Lindsey Mateo",
    "sha256": "2f6d32ab6bd30ae2f4ad2974f619f6ea7f464665d38c44933daaa32d048120c2",
    "duration": 12.166667
  },
  {
    "theme": "clouds",
    "label": "하늘과 구름",
    "src": "./assets/healing-clouds.mp4",
    "poster": "./assets/healing-clouds-poster.jpg",
    "source": "https://www.pexels.com/video/clouds-in-blue-sky-12278359/",
    "license": "https://www.pexels.com/license/",
    "author": "Altaf Shah",
    "sha256": "51e77a32bb985f07bd1f57d4f4101350af884406b11aa1b189b523f2709a371c",
    "duration": 15.466667
  },
  {
    "theme": "sea",
    "label": "잔잔한 바다",
    "src": "./assets/ocean-8820113-720p.mp4",
    "poster": "./assets/ocean-8820113-poster.jpg",
    "source": "https://www.pexels.com/video/waves-in-the-ocean-8820113/",
    "license": "https://www.pexels.com/license/",
    "author": "Taryn Elliott",
    "sha256": "a18e2de5d4f33d9f12d64e6dd6a08afe475ebf11b009d07210298b283aac4a04",
    "duration": 10.4
  }
].map(Object.freeze));
