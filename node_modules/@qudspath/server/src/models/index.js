import {
  createContentSchema,
  createFeedPostSchema,
  createGuideRouteSchema,
  createGuideSessionSchema,
  createJourneySchema,
  createPassportSchema,
  createPlaceSchema,
  createRouteEdgeSchema,
  createRouteNodeSchema,
  createSourceSchema,
  createUserSchema,
  createUserSessionSchema,
} from './schemas.js';

export function createModels(connection) {
  return Object.freeze({
    Source: connection.models.Source || connection.model('Source', createSourceSchema()),
    Place: connection.models.Place || connection.model('Place', createPlaceSchema()),
    RouteNode: connection.models.RouteNode || connection.model('RouteNode', createRouteNodeSchema()),
    RouteEdge: connection.models.RouteEdge || connection.model('RouteEdge', createRouteEdgeSchema()),
    Content: connection.models.Content || connection.model('Content', createContentSchema()),
    FeedPost: connection.models.FeedPost || connection.model('FeedPost', createFeedPostSchema()),
    GuideRoute: connection.models.GuideRoute || connection.model('GuideRoute', createGuideRouteSchema()),
    GuideSession: connection.models.GuideSession || connection.model('GuideSession', createGuideSessionSchema()),
    Journey: connection.models.Journey || connection.model('Journey', createJourneySchema()),
    Passport: connection.models.Passport || connection.model('Passport', createPassportSchema()),
    User: connection.models.User || connection.model('User', createUserSchema()),
    UserSession: connection.models.UserSession || connection.model('UserSession', createUserSessionSchema()),
  });
}

export * from './constants.js';
