export const videoLibrary = Object.freeze([
  {
    id: 'jerusalem-story-1',
    title: 'القدس قديماً',
    description: 'Supplied Jerusalem story video.',
    posterUrl: 'https://www.jerusalemstory.com/sites/default/files/styles/width_1500/public/2025-10/master-pnp-matpc-00900-00959u-rsfw.png?itok=HskMACPB',
    videoUrl: '/videos/copy_7C209143-A0C4-4D4D-83E7-1F2B90C9416A.mov',
    relatedPlaceSlugs: [],
  },
  {
    id: 'jerusalem-story-2',
    title: 'سوق القطانين',
    description: 'Supplied Jerusalem story video.',
    posterUrl: 'https://www.enjoyjerusalem.org/sites/default/files/styles/attraction-slider-normal/public/images/attractions/_mg_2618.jpg?itok=VryQr6PG',
    videoUrl: '/videos/copy_29382864-2B53-4FBD-83D0-C556FB923D48.mov',
    relatedPlaceSlugs: [],
  },
  {
    id: 'jerusalem-story-3',
    title: 'محطة القطار العثمانية',
    description: 'Supplied Jerusalem story video.',
    posterUrl: 'https://upload.wikimedia.org/wikipedia/commons/f/fa/Jerusalem_station_1890s.jpg',
    videoUrl: '/videos/2ce88bacb4aa4993a6738fc963580a14.mov',
    relatedPlaceSlugs: [],
  },
  {
    id: 'jerusalem-story-4',
    title: 'حارة المغاربة',
    description: 'Supplied Jerusalem story video.',
    posterUrl: 'https://gate.ahram.org.eg/Media/News/2018/6/9/2018-636641557739429280-942.jpg',
    videoUrl: '/videos/6576dad7071e45a79076da3ff74c8068.mov',
    relatedPlaceSlugs: [],
  },
  {
    id: 'jerusalem-story-5',
    title: 'سوق اللحامين',
    description: 'Supplied Jerusalem story video.',
    posterUrl: 'https://www.aljazeera.net/wp-content/uploads/2016/06/a52bafb0-7235-43a4-a37e-75359b0712b0.jpeg?quality=80&resize=686%2C513',
    videoUrl: '/videos/copy_0C880C6D-24C4-4C10-914C-AA1AF6186E09.mov',
    relatedPlaceSlugs: [],
  },
]);

export function getVideoById(id) {
  return videoLibrary.find(video => video.id === id) || null;
}

export function videosForPlace(slug) {
  if (!slug) return [];
  return videoLibrary.filter(video => video.relatedPlaceSlugs.includes(slug));
}
