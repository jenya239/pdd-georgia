import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import test from "node:test";

const read = path => readFileSync(path, "utf8");
const lesson = id => read(`site/lessons/${id === "ep07" || id === "ep08" ? id + ".html" : id + "-plain.html"}`);
const text = html => html.replace(/<[^>]+>/g, " ").replace(/&[a-z]+;/g, " ").replace(/\s+/g, " ").trim();
const beforeTickets = id => lesson(id).split("<!--AFTER-TICKETS-->")[0];
const paragraphs = html => [...html.matchAll(/<p\b[^>]*>[\s\S]*?<\/p>/g)].map(m => m[0]);
const expected = [
  { ep:"ep02", ticket:265, norm:"st31-p18", patterns:[/обочин/i,/затор/i,/не становятся|нельзя|не относятся/i] },
  { ep:"ep03", ticket:2, norm:"st25-p7", patterns:[/выезжает со стоянки/i,/пешеход/i,/нет зебры/i,/неверен/i] },
  { ep:"ep04", ticket:288, norm:"st34-p11", patterns:[/обгон/i,/пешеход/i,/запрещ/i,/неверн/i] },
  { ep:"ep04", ticket:418, norm:"st39-p2-a", patterns:[/переезд/i,/встречн/i,/запрещ/i,/открыт/i] },
  { ep:"ep06", ticket:75, norm:"st36-p2", patterns:[/отключ/i,/нерегулируем/i,/трамва/i,/ошибка|ловушк/i] },
  { ep:"ep07", ticket:357, norm:null, patterns:[/пяти минут/i,/посадк|груз/i,/русском переводе/i,/грузинск/i] },
];

test("selected high-safety tickets have a complete reading passage, not just a number", () => {
  for(const {ep,ticket,norm,patterns} of expected) {
    const html=beforeTickets(ep);
    const hit=paragraphs(html).filter(p => p.includes(`№${ticket}`));
    assert.equal(hit.length,1,`${ep} ticket #${ticket}: exactly one integrated paragraph`);
    const content=text(hit[0]);
    assert.ok(content.length >= 290,`${ep} #${ticket}: passage too brief to explain the trap`);
    for(const pattern of patterns) assert.match(content,pattern,`${ep} #${ticket}: missing decisive condition or rejected inference`);
    if(norm) assert.ok(hit[0].includes(`norm/${norm}.html`),`${ep} #${ticket} missing relevant statute`);
    const path=`content/breakdowns/${ticket}.json`;
    assert.ok(existsSync(path),`official ticket #${ticket}: curated explanation absent`);
    const breakdown=JSON.parse(read(path));
    assert.equal(breakdown.ticket,ticket);
    assert.ok(breakdown.steps.length >= 2 && Object.keys(breakdown.why_not ?? {}).length > 0,`ticket #${ticket}: source reasoning/distractors missing`);
  }
});

test("all eight lessons include their curated cases while honest gaps stay explicit", () => {
  const d=JSON.parse(read("content/plan/visual-editorial-review.json"));
  const o=JSON.parse(read("content/ontology/lessons.json"));
  const report=JSON.parse(read("content/ontology/generated/report.json"));
  assert.equal(o.length,8);
  assert.equal(o.reduce((n,e)=>n+e.introduces.length,0),76);
  assert.equal(report.stats.annotated_tickets,84);
  assert.deepEqual(Object.keys(report.assignment.blocked_tickets).map(Number), [21, 59, 224, 605, 614, 1262]);
  assert.equal(report.gaps.untaught_concepts.length,6);
  assert.equal(d.episodes.reduce((n,e)=>n+e.integratedTickets.length,0),26);
  for(const entry of d.episodes) {
    const html=beforeTickets(entry.id);
    for(const ticket of entry.integratedTickets) {
      assert.ok(html.includes(`№${ticket}`),`${entry.id} lists #${ticket} as integrated, but no contextual explanation found`);
      assert.ok(existsSync(`content/breakdowns/${ticket}.json`),`#${ticket} needs original ticket breakdown`);
    }
  }
  const narrative=read("docs/block-0-1-completeness-safety-audit.md");
  for(const phrase of ["6 заблокированных","6 ещё не преподаваемых","№794","№1262","26 репрезентативных"])
    assert.ok(narrative.includes(phrase),`must not conceal unresolved gap ${phrase}`);
});

test("safety guidance is integrated without inventing fine amounts", () => {
  const p={
    ep01:beforeTickets("ep01"),
    ep02:beforeTickets("ep02"),
    ep03:beforeTickets("ep03"),
    ep04:beforeTickets("ep04"),
    ep05:beforeTickets("ep05"),
    ep06:beforeTickets("ep06"),
    ep07:beforeTickets("ep07"),
    ep08:beforeTickets("ep08"),
  };
  assert.ok(p.ep01.includes("matsne.gov.ge/ka/document/view/28216"));
  assert.ok(p.ep02.includes("norm/st5-p15.html"),"carriageway defined in article 5(15), not road 5(12)");
  const carriageway=paragraphs(p.ep02).find(x=>x.includes("<em>проезжая часть</em> — элемент"));
  assert.ok(carriageway?.includes("st5-p15.html") && !carriageway.includes("st5-p12.html"));
  for(const [id,words] of [
    ["ep02",["обочине","пешеход"]],
    ["ep03",["нет зебры","закрыть обзор"]],
    ["ep04",["пешеход","обгон","рельс","перед"]],
    ["ep05",["нужно учитывать приближающихся","не создавать угрозу"]],
    ["ep06",["неработающий светофор","нерегулируем"]],
    ["ep07",["не даёт ему права","пяти минут"]],
    ["ep08",["неожиданно изменить скорость","приоритет"]],
  ]) {
    for(const word of words) assert.ok(text(p[id]).includes(word),`${id}: missing practical safety connection ${word}`);
  }
  for(const {ep,ticket} of expected) {
    const hit=paragraphs(p[ep]).find(x=>x.includes(`№${ticket}`));
    assert.doesNotMatch(hit,/\b\d+\s*(?:лари|GEL)\b/i,`${ep} #${ticket}: fine amount needs case-specific legal verification`);
  }
});

test("ep04 railway scenarios teach transferable decisions, not memorized ticket answers", () => {
  const html=beforeTickets("ep04");
  const section=html.split('<h2 id="railway">')[1]?.split('<h2 id="town">')[0];
  assert.ok(section, "railway teaching section must exist");
  const prose=text(section);
  for(const pattern of [
    /брус поднят, но горит запрещающий сигнал/i,
    /сигнал разрешает движение, но шлагбаум ещё поднимается/i,
    /очередь сдвинулась и впереди появилось место/i,
    /это устраняет именно препятствие за путями/i,
    /остановиться не ближе пяти метров/i,
    /не менее десяти метров до ближайшего рельса/i,
    /№422/, /№418/,
  ]) assert.match(prose, pattern, "railway transfer condition missing");
  assert.ok(html.includes('norm/st39-p3.html'), "railway stop hierarchy must retain legal source");
});


test("ep05 passenger exception and real ticket 811 distractor", () => {
  const prose = text(beforeTickets("ep05"));
  assert.match(prose, /только вне населённых пунктов/);
  assert.doesNotMatch(prose, /можно при любых условиях/);
  assert.match(prose, /Свободная проезжая часть сама по себе не разрешает/);
  assert.match(prose, /Другой выход недоступен, но открывать дверь всё равно рано/);
  assert.ok(beforeTickets("ep05").includes("norm/st5-p87.html"));
  assert.ok(beforeTickets("ep05").includes("norm/st24-p6.html"));
  const b = JSON.parse(read("content/breakdowns/811.json"));
  assert.deepEqual(Object.keys(b.why_not).sort(), ["0", "2"]);
});

test("the published image cases join the actual deciding rule to the picture", () => {
  const site = JSON.parse(read("site/data/tickets.json")).tickets;
  for (const [ticket, answer, pattern] of [
    [47, 1, /едет прямо.*грузовик приближается справа/i],
    [314, 1, /уже за переходом.*в правой полосе/i],
    [794, 2, /синем знаке III белая надпись/i],
  ]) {
    const entry = site.find(item => item.id === ticket);
    assert.equal(entry.c, answer);
    assert.ok(existsSync("site/" + entry.img), String(ticket));
    assert.match(JSON.stringify(entry.br), pattern);
  }
  assert.match(beforeTickets("ep04"), /img\/eac6b507c3bb612b42221c183267cc9a\.jpg/);
});

test("railway approach signs do not measure the vehicle's distance", () => {
  const html = beforeTickets("ep04");
  const diagram = html.match(/<svg viewBox="0 0 640 330"[^>]*aria-label="Железнодорожный переезд:[\s\S]*?<\/svg>/)?.[0];
  assert.ok(diagram, "railway stopping and restriction diagram");
  assert.doesNotMatch(diagram, /150–300|sign_1_1/);
  const visible = text(html);
  for (const pattern of [/три полосы.*две.*одна полоса/, /150–300 метров.*50–100 метров/, /к месту установки, а не к положению автомобиля/, /до переезда осталось 80 м/])
    assert.match(visible, pattern);
});

test("railway follow-up ships six image-based explanations without changing the bank key", () => {
  const bank = JSON.parse(read("data/tickets/tickets_ru.json")).questions;
  const published = JSON.parse(read("site/data/tickets.json")).tickets;
  for (const id of [256, 274, 425, 434, 436, 618]) {
    const original = bank.find(row => row.id === id);
    const ticket = published.find(row => row.id === id);
    const breakdown = JSON.parse(read("content/breakdowns/" + id + ".json"));
    assert.equal(ticket.c, original.correct - 1, String(id));
    assert.equal(ticket.lesson, "ep04", String(id));
    assert.ok(existsSync("site/" + ticket.img), String(id));
    assert.ok(ticket.br, String(id));
    const wrong = ticket.a.ru.flatMap((_, i) => i === ticket.c ? [] : [String(i)]);
    assert.deepEqual(Object.keys(breakdown.why_not), wrong, String(id));
    if ([274, 434, 436].includes(id))
      assert.match(JSON.stringify(ticket.br), /рисунк|схем/i);
  }
});
