import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PARTICIPANT_SESSION_POLL_MS,
  createParticipantSessionPoller,
  shouldPollParticipantSession,
} from '../src/participantSessionPolling.js';

const settle = () => new Promise(resolve => setImmediate(resolve));

function apiError(status) {
  const error = new Error(`HTTP ${status}`);
  error.status = status;
  return error;
}

function harness(responses, { initialSession = null, visibility = 'visible' } = {}) {
  const timers = [];
  const listeners = [];
  const sessions = [];
  const backgroundErrors = [];
  let calls = 0;
  let accessErrors = 0;
  let initialErrors = 0;
  let aborts = 0;
  let currentVisibility = visibility;

  const poller = createParticipantSessionPoller({
    initialSession,
    getSession: () => {
      calls += 1;
      const response = responses.shift();
      return response instanceof Error ? Promise.reject(response) : Promise.resolve({ data: response });
    },
    visibilityState: () => currentVisibility,
    onVisibilityChange: handler => {
      listeners.push(handler);
      return () => {
        const index = listeners.indexOf(handler);
        if (index >= 0) listeners.splice(index, 1);
      };
    },
    setTimer: (fn, ms) => {
      const timer = { fn, ms, active: true };
      timers.push(timer);
      return timer;
    },
    clearTimer: timer => {
      if (timer) timer.active = false;
    },
    createAbortController: () => ({ signal: {}, abort: () => { aborts += 1; } }),
    onSession: session => sessions.push(session),
    onInitialError: () => { initialErrors += 1; },
    onBackgroundError: error => { if (error) backgroundErrors.push(error); },
    onAccessError: () => { accessErrors += 1; },
  });

  const activeTimers = () => timers.filter(timer => timer.active);
  const runNextTimer = () => {
    const timer = activeTimers()[0];
    assert(timer, 'expected an active timer');
    timer.active = false;
    timer.fn();
  };
  const setVisibility = state => {
    currentVisibility = state;
    for (const listener of [...listeners]) listener();
  };

  return {
    poller,
    sessions,
    backgroundErrors,
    activeTimers,
    runNextTimer,
    setVisibility,
    stats: () => ({ calls, accessErrors, initialErrors, aborts }),
  };
}

test('participant session polling fetches immediately and polls scheduled/live every four seconds', async () => {
  assert.equal(shouldPollParticipantSession({ status: 'scheduled' }), true);
  assert.equal(shouldPollParticipantSession({ status: 'live' }), true);

  const scheduled = harness([{ id: 's1', status: 'scheduled' }, { id: 's1', status: 'scheduled' }]);
  await scheduled.poller.start();
  assert.equal(scheduled.stats().calls, 1);
  assert.equal(scheduled.activeTimers()[0].ms, PARTICIPANT_SESSION_POLL_MS);
  scheduled.runNextTimer();
  await settle();
  assert.equal(scheduled.stats().calls, 2);

  const live = harness([{ id: 's2', status: 'live' }, { id: 's2', status: 'live', currentStopIndex: 1 }]);
  await live.poller.start();
  assert.equal(live.activeTimers()[0].ms, 4000);
  live.runNextTimer();
  await settle();
  assert.equal(live.sessions.at(-1).currentStopIndex, 1);
});

test('ended and cancelled participant sessions do not keep polling', async () => {
  assert.equal(shouldPollParticipantSession({ status: 'ended' }), false);
  assert.equal(shouldPollParticipantSession({ status: 'cancelled' }), false);

  for (const status of ['ended', 'cancelled']) {
    const sync = harness([{ id: status, status }]);
    await sync.poller.start();
    assert.equal(sync.stats().calls, 1);
    assert.equal(sync.activeTimers().length, 0);
  }
});

test('scheduled to live, stop advance, ended, and cancelled responses update state and stop terminal polling', async () => {
  const sync = harness([
    { id: 'tour', status: 'scheduled', currentStopIndex: null },
    { id: 'tour', status: 'live', currentStopIndex: 0 },
    { id: 'tour', status: 'live', currentStopIndex: 1 },
    { id: 'tour', status: 'ended', currentStopIndex: 1 },
  ]);

  await sync.poller.start();
  sync.runNextTimer();
  await settle();
  assert.equal(sync.sessions.at(-1).status, 'live');
  sync.runNextTimer();
  await settle();
  assert.equal(sync.sessions.at(-1).currentStopIndex, 1);
  sync.runNextTimer();
  await settle();
  assert.equal(sync.sessions.at(-1).status, 'ended');
  assert.equal(sync.activeTimers().length, 0);

  const cancelled = harness([{ id: 'tour', status: 'scheduled' }, { id: 'tour', status: 'cancelled' }]);
  await cancelled.poller.start();
  cancelled.runNextTimer();
  await settle();
  assert.equal(cancelled.sessions.at(-1).status, 'cancelled');
  assert.equal(cancelled.activeTimers().length, 0);
});

test('hidden documents pause polling and visible documents fetch immediately', async () => {
  const sync = harness([{ id: 'tour', status: 'scheduled' }, { id: 'tour', status: 'live' }]);
  await sync.poller.start();
  assert.equal(sync.activeTimers().length, 1);

  sync.setVisibility('hidden');
  assert.equal(sync.activeTimers().length, 0);
  sync.setVisibility('visible');
  await settle();

  assert.equal(sync.stats().calls, 2);
  assert.equal(sync.sessions.at(-1).status, 'live');
  assert.equal(sync.activeTimers().length, 1);
});

test('manual refresh and timers do not overlap in-flight participant requests', async () => {
  let resolveRequest;
  const sync = harness([]);
  sync.poller.stop();

  const poller = createParticipantSessionPoller({
    initialSession: { id: 'tour', status: 'live' },
    getSession: () => new Promise(resolve => { resolveRequest = resolve; }),
    setTimer: () => ({ active: true }),
    clearTimer: () => {},
    onVisibilityChange: () => () => {},
  });

  const first = poller.start();
  const second = poller.refresh();
  assert.equal(first, second);
  await settle();
  resolveRequest({ data: { id: 'tour', status: 'live' } });
  await first;
});

test('temporary polling failures preserve last session and retry later', async () => {
  const sync = harness([
    { id: 'tour', status: 'live', currentStopIndex: 0 },
    new Error('network down'),
    { id: 'tour', status: 'live', currentStopIndex: 1 },
  ]);

  await sync.poller.start();
  sync.runNextTimer();
  await settle();
  assert.equal(sync.sessions.at(-1).currentStopIndex, 0);
  assert.equal(sync.backgroundErrors.length, 1);
  assert.equal(sync.activeTimers().length, 1);

  sync.runNextTimer();
  await settle();
  assert.equal(sync.sessions.at(-1).currentStopIndex, 1);
});

test('authorization failures stop automatic participant polling', async () => {
  const sync = harness([{ id: 'tour', status: 'live' }, apiError(403), { id: 'tour', status: 'live', currentStopIndex: 1 }]);
  await sync.poller.start();
  sync.runNextTimer();
  await settle();

  assert.equal(sync.stats().accessErrors, 1);
  assert.equal(sync.activeTimers().length, 0);
  sync.setVisibility('visible');
  await settle();
  assert.equal(sync.stats().calls, 2);
});

test('polling cleanup clears timers and aborts the current request', async () => {
  let resolveRequest;
  let aborts = 0;
  const timers = [];
  const poller = createParticipantSessionPoller({
    initialSession: { id: 'tour-a', status: 'live' },
    getSession: () => new Promise(resolve => { resolveRequest = resolve; }),
    setTimer: (fn, ms) => {
      const timer = { fn, ms, active: true };
      timers.push(timer);
      return timer;
    },
    clearTimer: timer => { if (timer) timer.active = false; },
    onVisibilityChange: () => () => {},
    createAbortController: () => ({ signal: {}, abort: () => { aborts += 1; } }),
  });

  const request = poller.start();
  await settle();
  poller.stop();
  resolveRequest({ data: { id: 'tour-a', status: 'live' } });
  await request;
  assert.equal(aborts, 1);
  assert.equal(timers.filter(timer => timer.active).length, 0);
});
