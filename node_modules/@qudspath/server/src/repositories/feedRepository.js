function id(value) {
  return value == null ? null : String(value);
}

function sameId(left, right) {
  return id(left) === id(right);
}

function presentAuthor(user, authorId) {
  return {
    id: id(user?._id || authorId),
    displayName: user?.displayName || user?.name || 'QudsPath explorer',
  };
}

function presentPost(post, { users, places, journeys, userId } = {}) {
  const authorId = id(post.authorId);
  const place = places?.get(id(post.placeId));
  const journey = journeys?.get(id(post.journeyId));
  const author = presentAuthor(users?.get(authorId), authorId);
  return {
    id: id(post._id),
    imageUrl: post.imageUrl,
    caption: post.caption || null,
    authorDisplayName: author.displayName,
    placeName: place?.name || null,
    visibility: post.visibility,
    status: post.status,
    author,
    place: place ? { id: id(place._id), name: place.name } : null,
    journey: journey ? { id: id(journey._id) } : null,
    journeyId: id(post.journeyId),
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
    canDelete: Boolean(userId && sameId(authorId, userId)),
  };
}

async function hydratePosts(models, posts, userId) {
  const { User, Place, Journey } = models;
  const authorIds = [...new Set(posts.map(post => id(post.authorId)).filter(Boolean))];
  const placeIds = [...new Set(posts.map(post => id(post.placeId)).filter(Boolean))];
  const journeyIds = [...new Set(posts.map(post => id(post.journeyId)).filter(Boolean))];
  const [users, places, journeys] = await Promise.all([
    authorIds.length ? User.find({ _id: { $in: authorIds } }).select('_id name displayName').lean() : [],
    placeIds.length ? Place.find({ _id: { $in: placeIds } }).select('_id name').lean() : [],
    journeyIds.length ? Journey.find({ _id: { $in: journeyIds } }).select('_id').lean() : [],
  ]);
  return posts.map(post => presentPost(post, {
    users: new Map(users.map(user => [id(user._id), user])),
    places: new Map(places.map(place => [id(place._id), place])),
    journeys: new Map(journeys.map(journey => [id(journey._id), journey])),
    userId,
  }));
}

export function createFeedRepository(models) {
  const { FeedPost, Journey, Place } = models;
  return Object.freeze({
    async validateLinks({ authorId, journeyId = null, placeId = null } = {}) {
      let journey = null;
      if (journeyId) {
        journey = await Journey.findOne({ _id: journeyId, userId: id(authorId) }).lean();
        if (!journey) return { error: 'JOURNEY_NOT_FOUND' };
        if (placeId && !(journey.orderedStops || []).some(stop => sameId(stop.placeId, placeId))) {
          return { error: 'PLACE_NOT_IN_JOURNEY' };
        }
      }
      if (placeId) {
        const place = await Place.findById(placeId).select('_id name').lean();
        if (!place) return { error: 'PLACE_NOT_FOUND' };
      }
      return { data: { journey } };
    },

    async create({ authorId, journeyId = null, placeId = null, imageUrl, storagePublicId = null, caption = null }) {
      const post = await FeedPost.create({
        authorId,
        journeyId,
        placeId,
        imageUrl,
        storagePublicId,
        caption,
        visibility: 'public',
        status: 'published',
      });
      const [presented] = await hydratePosts(models, [post.toObject()], authorId);
      return { data: presented };
    },

    async listPublic({ page = 1, limit = 10, userId = null } = {}) {
      const query = { status: 'published', visibility: 'public' };
      const [posts, total] = await Promise.all([
        FeedPost.find(query).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
        FeedPost.countDocuments(query),
      ]);
      return {
        data: await hydratePosts(models, posts, userId),
        meta: {
          page,
          limit,
          count: posts.length,
          total,
          totalPages: total ? Math.ceil(total / limit) : 0,
          hasMore: page * limit < total,
        },
      };
    },

    async listForAuthor({ userId, page = 1, limit = 10 } = {}) {
      const query = { authorId: userId, status: { $ne: 'archived' } };
      const [posts, total] = await Promise.all([
        FeedPost.find(query).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
        FeedPost.countDocuments(query),
      ]);
      return {
        data: await hydratePosts(models, posts, userId),
        meta: {
          page,
          limit,
          count: posts.length,
          total,
          totalPages: total ? Math.ceil(total / limit) : 0,
          hasMore: page * limit < total,
        },
      };
    },

    async findById(postId, userId = null) {
      const query = userId
        ? { _id: postId, $or: [{ status: 'published', visibility: 'public' }, { authorId: userId, status: { $ne: 'archived' } }] }
        : { _id: postId, status: 'published', visibility: 'public' };
      const post = await FeedPost.findOne(query).lean();
      if (!post) return null;
      const [presented] = await hydratePosts(models, [post], userId);
      return { data: presented };
    },

    async deleteById(postId, { userId = null, isAdmin = false } = {}) {
      const post = await FeedPost.findById(postId).lean();
      if (!post) return { error: 'NOT_FOUND' };
      if (!isAdmin && !sameId(post.authorId, userId)) return { error: 'FORBIDDEN' };
      await FeedPost.deleteOne({ _id: postId });
      return { data: { id: id(post._id), storagePublicId: post.storagePublicId || null } };
    },
  });
}
