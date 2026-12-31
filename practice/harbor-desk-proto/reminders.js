'use strict';
const assert = require('node:assert/strict');
// Synthetic dataset v1; all references and times are invented, for one day.
const times = ['08:00','08:15','08:30','09:00','09:30','10:00','10:30','11:00','11:30','12:00','12:30','13:00','13:30','14:00','14:30','15:00','15:30','16:00','16:30','17:00'];
const appointments = times.map((time, i) => ({ reference: `P-${String(i + 1).padStart(3, '0')}`, time }));
const minutes = time => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const inside = minute => minute >= 480 && minute <= 1020;
const a = appointments.map(() => 18 * 60); // Previous day, 18:00.
const b = appointments.map(({ time }) => Math.max(420, minutes(time) - 120));
const count = schedule => ({ inside: schedule.filter(inside).length, outside: schedule.filter(t => !inside(t)).length });
// Independent ground truth by references: A none inside; B P-006..P-020 inside.
assert.equal(appointments.length, 20);
assert.equal(new Set(appointments.map(a => a.reference)).size, 20);
assert.deepEqual(count(a), { inside: 0, outside: 20 });
assert.deepEqual(count(b), { inside: 15, outside: 5 });
assert.ok(b.every(t => t >= 420));
assert.deepEqual(b.slice(0, 5), [420, 420, 420, 420, 450]);
console.log('Synthetic dataset: v1; appointments: 20; office hours: 08:00-17:00 inclusive');
console.log(`Schedule A: inside=${count(a).inside}, outside=${count(a).outside}`);
console.log(`Schedule B: inside=${count(b).inside}, outside=${count(b).outside}`);
console.log('Assertions: passed');
