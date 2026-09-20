const DEFAULT_COMMUNITY = {
  nameAr: 'التراث والتاريخ',
  nameEn: 'Heritage and History',
  slug: 'heritage-history',
  descriptionAr: 'مجتمع يهتم بحكايات القدس وتراثها وذاكرتها المحلية.',
  descriptionEn: 'A community for Jerusalem heritage, history, and local memory.',
  category: 'heritage-history',
  coverImage: 'https://images.unsplash.com/photo-1565486514269-c07271f0a794?w=900&h=600&fit=crop&auto=format',
  locationName: 'البلدة القديمة في القدس',
  latitude: 31.7785,
  longitude: 35.2296,
};

const DEFAULT_GUIDE = {
  nameAr: 'ليان الخطيب',
  nameEn: 'Layan Al-Khatib',
  bioAr: 'مرشدة محلية وباحثة في قصص القدس الشفوية وتراث أحيائها.',
  bioEn: 'A local guide and researcher focused on Jerusalem oral history and neighborhood heritage.',
  profileImage: null,
  languages: ['ar', 'en'],
  expertise: ['التراث المحلي', 'التاريخ الشفوي', 'البلدة القديمة'],
  isVerified: true,
  isActive: true,
};

export async function seedCommunityGuidesData(models, { createdBy = null } = {}) {
  const { Community, CommunityGuide, Event } = models;
  const community = await Community.findOneAndUpdate(
    { slug: DEFAULT_COMMUNITY.slug },
    { $set: { ...DEFAULT_COMMUNITY, isActive: true, createdBy } },
    { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true },
  ).lean();
  const guide = await CommunityGuide.findOneAndUpdate(
    { communityId: community._id, nameAr: DEFAULT_GUIDE.nameAr },
    { $set: { ...DEFAULT_GUIDE, communityId: community._id, createdBy } },
    { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true },
  ).lean();
  await Community.updateOne({ _id: community._id }, { $set: { primaryGuideId: guide._id } });
  const linked = await Event.updateMany(
    { $or: [{ communityId: null }, { communityId: { $exists: false } }] },
    { $set: { communityId: community._id } },
  );
  return { data: { communityId: String(community._id), guideId: String(guide._id), eventsLinked: linked.modifiedCount || 0 } };
}

export { DEFAULT_COMMUNITY, DEFAULT_GUIDE };
