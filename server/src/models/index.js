import {
  createContentSchema,
  createJourneySchema,
  createPassportSchema,
  createPlaceSchema,
  createRouteEdgeSchema,
  createRouteNodeSchema,
  createSourceSchema,
} from './schemas.js';

export function createModels(connection) {
  return Object.freeze({
    Source: connection.models.Source || connection.model('Source', createSourceSchema()),
    Place: connection.models.Place || connection.model('Place', createPlaceSchema()),
    RouteNode: connection.models.RouteNode || connection.model('RouteNode', createRouteNodeSchema()),
    RouteEdge: connection.models.RouteEdge || connection.model('RouteEdge', createRouteEdgeSchema()),
    Content: connection.models.Content || connection.model('Content', createContentSchema()),
    Journey: connection.models.Journey || connection.model('Journey', createJourneySchema()),
    Passport: connection.models.Passport || connection.model('Passport', createPassportSchema()),
  });
}

export * from './constants.js';
