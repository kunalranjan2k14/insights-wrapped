import { parseChatText } from '../src/wraps/chat/parse.js';
import { analyse } from '../src/wraps/chat/personas.js';
import { sampleChat } from '../src/wraps/chat/sample.js';
import assert from 'node:assert/strict';

// Android, 12-hour, day first
const android = `12/03/2026, 9:01 am - Messages and calls are end-to-end encrypted. Only people in this chat can read them.
12/03/2026, 9:02 am - Papa: Good morning 🌞
12/03/2026, 9:05 am - Priya: Haha 😂
this is a second line
12/03/2026, 11:40 pm - Rohan: <Media omitted>
13/03/2026, 1:15 am - Rohan: This message was deleted
13/03/2026, 1:16 am - Priya: On my way <This message was edited>
13/03/2026, 7:00 am - Papa added Bua Ji`;
const a = parseChatText(android);
assert.equal(a.messages.length, 5);
assert.equal(a.messages[1].text, 'Haha 😂\nthis is a second line');
assert.equal(a.messages[2].kind, 'media');
assert.equal(a.messages[3].kind, 'deleted');
assert.equal(a.messages[4].edited, true);
assert.equal(a.messages[2].at.getHours(), 23);
assert.equal(a.messages[0].at.getMonth(), 2); // March: day first
assert.equal(a.system, 2);

// iPhone, with invisible marks and narrow spaces, month first (US locale)
const ios = `\u200e[3/12/26, 9:02:11\u202fAM] Papa: Good morning
[3/12/26, 9:05:01\u202fAM] Priya: Haha
[3/13/26, 10:00:00\u202fPM] Rohan: \u200esticker omitted
[3/14/26, 10:00:00\u202fPM] Rohan: \u200eaudio omitted
[3/15/26, 10:00:00\u202fPM] Priya: https://example.com/x look`;
const b = parseChatText(ios);
assert.equal(b.messages.length, 5);
assert.equal(b.messages[0].at.getMonth(), 2);
assert.equal(b.messages[0].at.getDate(), 12);
assert.equal(b.messages[2].kind, 'sticker');
assert.equal(b.messages[3].kind, 'voice');
assert.equal(b.messages[4].kind, 'link');

// Personas on the sample group
const s = analyse(sampleChat());
const titles = s.eligible.map((p) => `${p.name}: ${p.persona.title}`);
console.log(titles.join('\n'));
console.log('chat:', s.chatPersona.title, '|', s.chatPersona.line);
assert.equal(new Set(s.eligible.map((p) => p.persona.title)).size, s.eligible.length, 'personas are unique');
console.log('chat tests ok');
