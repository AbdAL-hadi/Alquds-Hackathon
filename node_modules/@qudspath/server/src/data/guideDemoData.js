export const GUIDE_DEMO_DEFAULTS = Object.freeze({
  guideEmail: 'guide@qudspath.demo',
  guidePassword: 'GuideDemo123!',
  guideDisplayName: 'Jerusalem Heritage Guide',
  travelerEmail: 'traveler@qudspath.demo',
  travelerPassword: 'TravelerDemo123!',
  travelerDisplayName: 'QudsPath Demo Traveler',
});

export const GUIDE_DEMO_ROUTES = Object.freeze([
  {
    title: 'Old City Heritage Walk',
    description: 'A calm, evidence-aware walk through the Old City heritage core.',
    visibility: 'public',
    placeSlugs: [
      'damascus-gate-bab-al-amud',
      'souq-al-qattanin-cotton-merchants-market',
      'al-aqsa-mosque-al-haram-al-sharif',
      'via-dolorosa-jerusalem',
      'church-of-the-holy-sepulchre',
    ],
    notes: ['Meet by the main gate.', 'Pause for the market context.', 'Respect active worship.', 'Check access conditions.', 'End near the church courtyard.'],
  },
  {
    title: 'Hidden Jerusalem Walk',
    description: 'A smaller private route for a focused guide demonstration.',
    visibility: 'private',
    placeSlugs: [
      'via-dolorosa-jerusalem',
      'church-of-the-holy-sepulchre',
      'western-wall',
      'jerusalem-cardo',
    ],
    notes: ['Start with the route context.', 'Keep the group together.', 'Leave quiet space at the Wall.', 'Finish in the Cardo.'],
  },
]);
