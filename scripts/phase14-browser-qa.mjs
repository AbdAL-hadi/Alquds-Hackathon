import { spawn } from 'node:child_process';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const chromePath = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const appUrl = 'http://127.0.0.1:5173/';
const apiUrl = 'http://127.0.0.1:3001/api';
const outDir = resolve('test-results', 'phase14');
const userDataDir = resolve('.chrome-phase14-qa');
const port = 9334;
const widths = [360, 390, 430];
const height = 844;

await mkdir(outDir, { recursive: true });
await rm(userDataDir, { recursive: true, force: true });
await mkdir(userDataDir, { recursive: true });

const chrome = spawn(chromePath, [
  '--headless=new',
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${userDataDir}`,
  '--disable-gpu',
  '--remote-allow-origins=*',
  '--no-first-run',
  '--no-default-browser-check',
  'about:blank',
], { stdio: 'ignore' });

function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function getJson(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return response.json();
}

async function waitForChrome() {
  for (let index = 0; index < 40; index += 1) {
    try {
      const tabs = await getJson(`http://127.0.0.1:${port}/json`);
      if (tabs[0]?.webSocketDebuggerUrl) return tabs[0].webSocketDebuggerUrl;
    } catch {
      await wait(250);
    }
  }
  throw new Error('Chrome DevTools did not start');
}

class Cdp {
  constructor(url) {
    this.nextId = 1;
    this.pending = new Map();
    this.events = [];
    this.opened = new Promise((resolve, reject) => {
      this.openResolve = resolve;
      this.openReject = reject;
    });
    this.ws = new WebSocket(url);
    this.ws.onopen = () => this.openResolve();
    this.ws.onerror = error => this.openReject(error);
    this.ws.onmessage = message => {
      const data = JSON.parse(message.data);
      if (data.id && this.pending.has(data.id)) {
        const { resolve, reject } = this.pending.get(data.id);
        this.pending.delete(data.id);
        data.error ? reject(new Error(data.error.message)) : resolve(data.result || {});
      } else if (data.method) {
        this.events.push(data);
      }
    };
  }
  async open() {
    await this.opened;
  }
  send(method, params = {}) {
    const id = this.nextId++;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
  close() {
    this.ws.close();
  }
}

const wsUrl = await waitForChrome();
const cdp = new Cdp(wsUrl);
await cdp.open();
await cdp.send('Page.enable');
await cdp.send('Runtime.enable');

async function setViewport(width) {
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: true,
  });
}

async function evaluate(expression) {
  const result = await cdp.send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text || 'Runtime evaluation failed');
  return result.result?.value;
}

async function navigate(url = appUrl) {
  await cdp.send('Page.navigate', { url });
  for (let index = 0; index < 80; index += 1) {
    const ready = await evaluate('document.readyState');
    if (ready === 'complete') break;
    await wait(100);
  }
  await wait(600);
}

async function waitForText(pattern, timeout = 6000) {
  const source = String(pattern);
  const started = Date.now();
  while (Date.now() - started < timeout) {
    const found = await evaluate(`new RegExp(${JSON.stringify(source)}, 'i').test(document.body.innerText)`);
    if (found) return true;
    await wait(250);
  }
  return false;
}

async function clickText(pattern) {
  const source = String(pattern);
  const clicked = await evaluate(`(() => {
    const re = new RegExp(${JSON.stringify(source)}, 'i');
    const nodes = [...document.querySelectorAll('button, a, [role="button"], .home-public-guided-row, .guide-route-card')];
    const node = nodes.find(item => re.test(item.innerText || item.textContent || item.getAttribute('aria-label') || ''));
    if (!node) return false;
    node.click();
    return true;
  })()`);
  await wait(700);
  return clicked;
}

async function metrics() {
  return evaluate(`(() => {
    const root = document.documentElement;
    const body = document.body;
    const viewportWidth = window.innerWidth;
    const wide = [...document.querySelectorAll('body *')].filter(el => {
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && (rect.right > viewportWidth + 1 || rect.left < -1);
    }).slice(0, 8).map(el => ({
      tag: el.tagName.toLowerCase(),
      className: String(el.className || ''),
      text: (el.innerText || el.textContent || '').trim().slice(0, 80),
      left: Math.round(el.getBoundingClientRect().left),
      right: Math.round(el.getBoundingClientRect().right),
    }));
    return {
      title: document.title,
      heading: document.querySelector('h1,h2')?.innerText || '',
      text: document.body.innerText.slice(0, 500),
      viewportWidth,
      scrollWidth: Math.max(root.scrollWidth, body.scrollWidth),
      overflow: Math.max(root.scrollWidth, body.scrollWidth) > viewportWidth + 1,
      wide,
    };
  })()`);
}

async function screenshot(name, width) {
  await setViewport(width);
  await wait(250);
  const result = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true });
  const path = resolve(outDir, `${name}-${width}.png`);
  await writeFile(path, Buffer.from(result.data, 'base64'));
  return { path, metrics: await metrics() };
}

async function captureWidths(name) {
  const results = [];
  for (const width of widths) results.push(await screenshot(name, width));
  return results;
}

async function apiLogin(email, password) {
  const response = await fetch(`${apiUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!response.ok) throw new Error(`Login failed for ${email}`);
  return response.headers.get('set-cookie').split(';')[0];
}

async function api(cookie, path, options = {}) {
  const response = await fetch(`${apiUrl}${path}`, {
    ...options,
    headers: {
      cookie,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`${options.method || 'GET'} ${path} failed: ${JSON.stringify(data)}`);
  return data;
}

const report = [];
try {
  const guideCookie = await apiLogin('guide@qudspath.demo', 'GuideDemo123!');
  const guideSessions = (await api(guideCookie, '/guide-sessions')).data;
  const publicSession = guideSessions.find(session => session.visibility === 'public' && session.status === 'scheduled');
  const privateSession = guideSessions.find(session => session.visibility === 'private' && session.status === 'scheduled');
  if (!publicSession || !privateSession) throw new Error('Expected scheduled public and private demo sessions');

  await setViewport(390);
  await navigate(appUrl);
  report.push(['home', await captureWidths('home')]);

  await clickText('Guided Journeys');
  await waitForText('Old City Heritage Walk');
  report.push(['public-list', await captureWidths('public-list')]);

  await clickText('Old City Heritage Walk');
  await waitForText('Join|Sign in|Old City Heritage Walk');
  report.push(['public-detail', await captureWidths('public-detail')]);

  await evaluate(`fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ email: 'traveler@qudspath.demo', password: 'TravelerDemo123!' }) })`);
  await navigate(`${appUrl}#join=${publicSession.joinCode}`);
  await waitForText('Join a guided journey|Old City Heritage Walk');
  await clickText('Join guided journey');
  await waitForText('Waiting for the guide to start|Open Guided Journey');
  await clickText('Open Guided Journey');
  await waitForText('Waiting for the guide to start');
  report.push(['participant-waiting', await captureWidths('participant-waiting')]);

  await api(guideCookie, `/guide-sessions/${publicSession.id}/start`, { method: 'POST', body: '{}' });
  await waitForText('Guided journey is live|Stop 1', 8000);
  report.push(['participant-live', await captureWidths('participant-live')]);
  await api(guideCookie, `/guide-sessions/${publicSession.id}/next-stop`, { method: 'POST', body: '{}' });
  await waitForText('Stop 2|Current stop updated', 8000);
  report.push(['participant-next-stop', await captureWidths('participant-next-stop')]);
  await api(guideCookie, `/guide-sessions/${publicSession.id}/end`, { method: 'POST', body: '{}' });
  await waitForText('Guided journey completed|completed', 8000);
  report.push(['participant-ended', await captureWidths('participant-ended')]);

  await evaluate(`fetch('/api/auth/logout', { method: 'POST', credentials: 'include' })`);
  await evaluate(`fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ email: 'guide@qudspath.demo', password: 'GuideDemo123!' }) })`);
  await navigate(appUrl);
  await clickText('Guide');
  await waitForText('Routes|Old City Heritage Walk');
  report.push(['guide-routes', await captureWidths('guide-routes')]);

  await clickText('Sessions');
  await waitForText('Hidden Jerusalem Walk|Old City Heritage Walk');
  report.push(['guide-sessions', await captureWidths('guide-sessions')]);
  await clickText('Manage/View');
  await waitForText('Session code|Hidden Jerusalem Walk|Old City Heritage Walk');
  report.push(['guide-scheduled-session', await captureWidths('guide-scheduled-session')]);
  await clickText('Share session');
  await waitForText('Share guided journey|Session code');
  report.push(['guide-share-qr', await captureWidths('guide-share-qr')]);

  await navigate(appUrl);
  await clickText('Guide');
  await waitForText('Routes');
  await clickText('Create Session');
  await waitForText('Create Session|Max Participants');
  report.push(['guide-create-session', await captureWidths('guide-create-session')]);

  await navigate(appUrl);
  await clickText('Guide');
  await waitForText('Routes');
  await clickText('Edit');
  await waitForText('Route Details|Map Preview|Publish');
  report.push(['guide-route-editor', await captureWidths('guide-route-editor')]);

  await api(guideCookie, `/guide-sessions/${privateSession.id}/start`, { method: 'POST', body: '{}' });
  await navigate(appUrl);
  await clickText('Guide');
  await waitForText('Routes|Sessions');
  await clickText('Sessions');
  await clickText('Live');
  await waitForText('Hidden Jerusalem Walk');
  await clickText('Open Live Session');
  await waitForText('Next Stop|End Session');
  report.push(['guide-live-session', await captureWidths('guide-live-session')]);
  await api(guideCookie, `/guide-sessions/${privateSession.id}/next-stop`, { method: 'POST', body: '{}' });
  await api(guideCookie, `/guide-sessions/${privateSession.id}/next-stop`, { method: 'POST', body: '{}' });
  await navigate(appUrl);
  await clickText('Guide');
  await clickText('Sessions');
  await clickText('Live');
  await clickText('Open Live Session');
  await waitForText('Final stop|End Session');
  report.push(['guide-final-stop', await captureWidths('guide-final-stop')]);
  await api(guideCookie, `/guide-sessions/${privateSession.id}/end`, { method: 'POST', body: '{}' });
  await navigate(appUrl);
  await clickText('Guide');
  await clickText('Sessions');
  await clickText('Past');
  await waitForText('Hidden Jerusalem Walk');
  await clickText('View Summary');
  await waitForText('Ended|Duration');
  report.push(['guide-ended-session', await captureWidths('guide-ended-session')]);

  const compact = report.map(([name, captures]) => ({
    name,
    captures: captures.map(item => ({
      file: item.path,
      width: item.metrics.viewportWidth,
      heading: item.metrics.heading,
      overflow: item.metrics.overflow,
      scrollWidth: item.metrics.scrollWidth,
      wide: item.metrics.wide,
    })),
  }));
  console.log(JSON.stringify(compact, null, 2));
} finally {
  cdp.close();
  chrome.kill();
  await rm(userDataDir, { recursive: true, force: true });
}
