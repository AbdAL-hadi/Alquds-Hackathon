export const videoLibrary = Object.freeze([
  {
    id: 'jerusalem-story-1',
    title: 'Jerusalem Story 1',
    description: 'Supplied Jerusalem story video.',
    videoUrl: '/videos/copy_7C209143-A0C4-4D4D-83E7-1F2B90C9416A.mov',
    relatedPlaceSlugs: [],
  },
  {
    id: 'jerusalem-story-2',
    title: 'Jerusalem Story 2',
    description: 'Supplied Jerusalem story video.',
    videoUrl: '/videos/copy_29382864-2B53-4FBD-83D0-C556FB923D48.mov',
    relatedPlaceSlugs: [],
  },
  {
    id: 'jerusalem-story-3',
    title: 'Jerusalem Story 3',
    description: 'Supplied Jerusalem story video.',
    videoUrl: '/videos/2ce88bacb4aa4993a6738fc963580a14.mov',
    relatedPlaceSlugs: [],
  },
  {
    id: 'jerusalem-story-4',
    title: 'Jerusalem Story 4',
    description: 'Supplied Jerusalem story video.',
    videoUrl: '/videos/6576dad7071e45a79076da3ff74c8068.mov',
    relatedPlaceSlugs: [],
  },
  {
    id: 'jerusalem-story-5',
    title: 'Jerusalem Story 5',
    description: 'Supplied Jerusalem story video.',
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
