import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../src/GuideSessionScreen.jsx', import.meta.url), 'utf8');

test('GuideSessionCreate source covers creation fields and private route rules', () => {
  assert.match(source, /Create Session/);
  assert.match(source, /type="datetime-local"/);
  assert.match(source, /type="number" min="1" max="50"/);
  assert.match(source, /Private routes can only create private sessions/);
  assert.match(source, /disabled=\{privateRoute && value === 'public'\}/);
  assert.match(source, /Use a number from 1 to 50/);
  assert.match(source, /Session code/);
});

test('GuideSession screens use lifecycle APIs and Phase 9 guide controls only', () => {
  assert.match(source, /createGuideSession/);
  assert.match(source, /startGuideSession/);
  assert.match(source, /endGuideSession/);
  assert.match(source, /advanceGuideSessionToNextStop\(session\.id\)/);
  assert.match(source, /This session is scheduled for later\. Start now\?/);
  assert.match(source, /End this guided session\?/);
  assert.match(source, /Next Stop/);
  assert.match(source, /Final stop\. End the session when the group is finished\./);
  assert.match(source, /<RouteMap[\s\S]*geometry=\{snapshot\.geometry\}/);
  assert.match(source, /currentIndex = session\.currentStopIndex \?\? 0/);
  assert.doesNotMatch(source, /Previous Stop|join-by-code|QRCode|QR|WebSocket|remove participant|participant names|booking|payment|passport/i);
});

test('GuideSessionJoin previews by code before joining and stops at confirmation', () => {
  assert.match(source, /export function GuideSessionJoin/);
  assert.match(source, /previewGuideSessionByCode\(cleanCode\)/);
  assert.match(source, /joinGuideSession\(cleanCode\)/);
  assert.match(source, /Join a guided journey/);
  assert.match(source, /Enter the session code shared by your guide/);
  assert.match(source, /We couldn't find that session code/);
  assert.match(source, /This guided session is no longer available to join/);
  assert.match(source, /Session full/);
  assert.match(source, /You've already joined this guided session/);
  assert.match(source, /Joined/);
  assert.match(source, /Back Home/);
  assert.doesNotMatch(source, /Live tracking|currentStopIndex participant|participant GPS|Guide controls/);
});

test('participant guided journey is read-only and polls active sessions without realtime services', () => {
  assert.match(source, /export function GuideSessionParticipant/);
  assert.match(source, /export function MyGuidedSessions/);
  assert.match(source, /createParticipantSessionPoller/);
  assert.match(source, /getParticipantGuideSession\(id, \{ signal \}\)/);
  assert.match(source, /PARTICIPANT_SESSION_POLL_MS/);
  assert.match(source, /Waiting for the guide to start/);
  assert.match(source, /Guided journey is live/);
  assert.match(source, /Guided journey completed/);
  assert.match(source, /This guided journey was cancelled/);
  assert.match(source, /Completed/);
  assert.match(source, /Current/);
  assert.match(source, /Upcoming/);
  assert.match(source, /This screen updates automatically while the journey is active/);
  assert.match(source, /Current stop updated to/);
  const participant = source.slice(source.indexOf('function ParticipantSessionView'), source.indexOf('function StopTimeline'));
  assert.doesNotMatch(participant, /Next Stop|End Session|startGuideSession|endGuideSession|advanceGuideSessionToNextStop|guideNotes/);
  assert.doesNotMatch(source, /setInterval|WebSocket|EventSource|socket\.io|Live tracking/i);
});
