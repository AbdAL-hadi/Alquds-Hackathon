const DEFAULT_FORM = {
  title: '',
  description: '',
  languages: ['ar'],
  visibility: 'private',
  meetingPointMode: 'place',
  meetingPlaceId: '',
  customMeetingName: '',
  customMeetingLng: '',
  customMeetingLat: '',
  stops: [],
};

function toCoordinateString(value, index) {
  const coordinate = value?.coordinates?.[index];
  return Number.isFinite(coordinate) ? String(coordinate) : '';
}

export function routeFormFromData(route = null) {
  const custom = route?.meetingPoint?.type === 'custom';
  return {
    ...DEFAULT_FORM,
    title: route?.title || '',
    description: route?.description || '',
    languages: route?.languages?.length ? route.languages : ['ar'],
    visibility: route?.visibility || 'private',
    meetingPointMode: custom ? 'custom' : 'place',
    meetingPlaceId: custom ? '' : route?.meetingPoint?.placeId || '',
    customMeetingName: custom ? route.meetingPoint?.name || '' : '',
    customMeetingLng: custom ? toCoordinateString(route.meetingPoint?.location, 0) : '',
    customMeetingLat: custom ? toCoordinateString(route.meetingPoint?.location, 1) : '',
    stops: (route?.stops || []).map(stop => ({ placeId: String(stop.placeId || ''), guideNotes: stop.guideNotes || '' })),
  };
}

export function hasDuplicateStops(stops = []) {
  const ids = stops.map(stop => String(stop.placeId || '')).filter(Boolean);
  return new Set(ids).size !== ids.length;
}

export function buildGuideRoutePayload(form) {
  const payload = {
    title: form.title.trim(),
    description: form.description.trim() || null,
    languages: form.languages,
    visibility: form.visibility,
    meetingPoint: null,
    stops: form.stops.map(stop => ({
      placeId: stop.placeId,
      guideNotes: stop.guideNotes.trim() || null,
    })),
  };
  if (form.meetingPointMode === 'place' && form.meetingPlaceId) {
    payload.meetingPoint = { type: 'place', placeId: form.meetingPlaceId };
  }
  if (form.meetingPointMode === 'custom') {
    payload.meetingPoint = {
      type: 'custom',
      name: form.customMeetingName.trim(),
      location: {
        type: 'Point',
        coordinates: [Number(form.customMeetingLng), Number(form.customMeetingLat)],
      },
    };
  }
  return payload;
}

export function validateRouteForm(form, action = 'draft') {
  const errors = {};
  if (!form.title.trim()) errors.title = 'Title is required.';
  if (!form.languages.length) errors.languages = 'Choose at least one language.';
  if (!['private', 'public'].includes(form.visibility)) errors.visibility = 'Choose route visibility.';
  if (form.meetingPointMode === 'place' && !form.meetingPlaceId) errors.meetingPoint = 'Choose a meeting place.';
  if (form.meetingPointMode === 'custom') {
    const lng = Number(form.customMeetingLng);
    const lat = Number(form.customMeetingLat);
    if (!form.customMeetingName.trim()) errors.meetingPoint = 'Name the custom meeting point.';
    else if (!Number.isFinite(lng) || lng < -180 || lng > 180 || !Number.isFinite(lat) || lat < -90 || lat > 90) {
      errors.meetingPoint = 'Enter valid longitude and latitude.';
    }
  }
  if (hasDuplicateStops(form.stops)) errors.stops = 'Each stop can appear only once.';
  if (action !== 'draft') {
    if (form.stops.length < 2) errors.stops = 'Add at least 2 stops.';
    if (form.stops.length > 12) errors.stops = 'Routes can include up to 12 stops.';
  }
  return errors;
}
