// The campus server on Cloudflare: one Durable Object holds the whole world. local.mjs does the same on your own computer.
// How to put it there is in the README.
import { World, TICK } from './world.mjs';

export default {
  fetch(req, env) {
    const from = req.headers.get('origin') || '';
    if (new URL(req.url).pathname !== '/campus' || req.headers.get('upgrade') !== 'websocket')
      return new Response('Not here', { status: 404 });
    if (!(env.SITES || '').split(' ').includes(from)) return new Response('Not from there', { status: 403 });
    // It stays for good where it is first made, so say where. Measured from India on 30 December 2026: Paris 140 ms there and
    // back, Asia 340, because some providers there send workers.dev through France first. Another place needs another name.
    return env.CAMPUS.get(env.CAMPUS.idFromName('campus'), { locationHint: 'weur' }).fetch(req);
  },
};
export class Campus {
  constructor(ctx, env) {
    this.db = ctx.storage;
    this.world = new World({ most: +env.DAY || 0 });
    this.n = 0;
    this.beat = null;
    this.kept = 0;
    // how much of today is used up, in case Cloudflare restarted us
    ctx.blockConcurrencyWhile(async () => {
      const [day, spent] = (await this.db.get('day')) || [];
      if (day === this.world.day) this.world.spent = this.kept = spent;
    });
  }
  keep(at) {
    const w = this.world;
    if (Math.abs(w.spent - this.kept) < at) return;
    this.kept = w.spent;
    this.db.put('day', [w.day, w.spent]).catch(() => {}); // a budget is not worth breaking the campus for
  }
  tick() {
    try {
      this.world.tick();
      this.keep(200);
    } catch (e) {
      console.error('tick', e?.stack || e);
    }
  }
  fetch(req) {
    const { 0: theirs, 1: ours } = new WebSocketPair();
    ours.accept();
    const p = this.world.join((m) => {
      try {
        ours.send(m);
      } catch {
        // closed a moment ago; the event below tidies up
      }
    }, req.headers.get('cf-connecting-ip'));
    p.shut = () => {
      try {
        ours.close(1000);
      } catch {}
    };
    let on = true;
    const gone = () => {
      if (!on) return;
      on = false;
      this.world.leave(p);
      p.shut();
      if (--this.n) return;
      clearInterval(this.beat); // nobody left: no timer, so the object can go to sleep
      this.beat = null;
      this.keep(1);
    };
    ours.addEventListener('message', (e) => {
      try {
        this.world.hear(p, e.data);
      } catch (x) {
        console.error('hear', x?.stack || x); // one bad message must not end it for everybody
      }
    });
    ours.addEventListener('close', gone);
    ours.addEventListener('error', gone);
    this.n++;
    this.beat ??= setInterval(() => this.tick(), TICK);
    return new Response(null, { status: 101, webSocket: theirs });
  }
}
