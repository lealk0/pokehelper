import test from "node:test";
import assert from "node:assert/strict";
import { color, dex, findSpecies, forGame, games } from "./src/data.ts";
test("initial totals", () =>
  assert.deepEqual(
    [dex[2], dex[5]].map((s) => forGame(s, 0).total),
    [525, 534],
  ));
test("stat boundaries", () =>
  assert.deepEqual([29, 30, 59, 60, 89, 90, 119, 120, 149, 150].map(color), [
    "#ff6377",
    "#ff9450",
    "#ff9450",
    "#ffda44",
    "#ffda44",
    "#acf154",
    "#acf154",
    "#48d98c",
    "#48d98c",
    "#44e1d1",
  ]));
test("search", () =>
  assert.deepEqual(findSpecies("  cHaRiZarD "), findSpecies("#006")));
test("profiles", () => {
  for (const i of games.keys())
    for (const s of dex) {
      assert.equal(s.stats.length, 6);
      assert.ok(forGame(s, i).total > 0);
    }
  assert.equal(forGame(dex[142], 0).line, "Snorlax");
  assert.match(forGame(dex[142], 5).line, /Munchlax/);
});
test("National Pokédex", () => {
  assert.equal(dex.length, 1025);
  for (const [i, s] of dex.entries()) {
    assert.equal(s.id, i + 1);
    for (const game of [0, 5, 8]) {
      const d = forGame(s, game);
      assert.ok(d.stats.every((v) => v > 0 && v <= 255));
      assert.ok(d.types.length && d.types.every(Boolean));
      assert.ok(d.ability !== "—");
    }
  }
  assert.equal(findSpecies("Pecharunt")[0].id, 1025);
  assert.equal(findSpecies("Nidoran♀")[0].id, 29);
  assert.equal(findSpecies("Codigo cero")[0].id, 772);
  assert.equal(findSpecies("Mr Mime")[0].id, 122);
  assert.equal(findSpecies("25").length, 1);
  assert.equal(forGame(dex[24], 0).total, 300);
  assert.equal(forGame(dex[24], 8).total, 320);
  assert.equal(forGame(dex[34], 0).types[0], "Normal");
  assert.equal(forGame(dex[34], 8).types[0], "Fairy");
  assert.equal(forGame(dex[1024], 0).fallback, true);
  assert.match(forGame(dex[5], 8).weak, /Roca ×4/);
});
import { readFileSync } from "node:fs";
import { unzipSync, strFromU8 } from "fflate";
test("bundled offline animation frames for each species", () => {
  const seen = new Set();
  for (let i = 0; i < 26; i++) {
    const files = unzipSync(readFileSync("public/art/" + i + ".zip"));
    const meta = JSON.parse(strFromU8(files["index.json"]));
    for (const { id, w, h, times, rows } of Object.values(meta)) {
      assert.equal(Math.floor((id - 1) / 40), i);
      assert.ok(times.length > 1 && times.every((t) => t > 0));
      const png = Buffer.from(files[id + ".png"]);
      assert.equal(png.readUInt32BE(16), times.length * w);
      assert.equal(png.readUInt32BE(20), h * rows);
      seen.add(id);
    }
  }
  assert.deepEqual(
    [...seen],
    dex.map((s) => s.id),
  );
});
import { matcher, advance, empty } from "./src/match.ts";
const read = matcher(dex);
test("OCR recognizes names, rejects ambiguity and menu lines", () => {
  for (const [text, id] of [
    ["CHARlZARD", 6],
    ["PlKACHU Lv.25", 25],
    ["GARCH0MP", 445],
    ["Código Cero", 772],
    ["Mr. Mime", 122],
    ["Nidoran♀", 29],
    ["Nidoran", 0],
    ["Pikachu\nEevee", 0],
    ["Mochila", 0],
    ["", 0],
    ["CHARIZRD", 6],
  ])
    assert.equal(read(text), id, text);
  for (const s of dex)
    for (const key of [s.es, s.name]) assert.equal(read(key), s.id, key);
});
test("OCR tolerates blanks and a wrong frame, then swaps directly or expires", () => {
  const first = advance(empty(), 25, 0);
  assert.equal(first.id, 0);
  const stable = advance(advance(first, 0, 300), 25, 700);
  assert.equal(stable.id, 25);
  const wrong = advance(stable, 6, 800);
  assert.equal(wrong.id, 25);
  const recovered = advance(wrong, 25, 900);
  assert.equal(advance(recovered, 6, 1000).id, 25);
  const gap = advance(recovered, 0, 2400);
  assert.equal(gap.id, 25);
  assert.equal(advance(gap, 0, 2900).id, 0);
  assert.equal(advance(advance(wrong, 0, 1200), 6, 1450).id, 6);
  assert.equal(advance(first, 25, 2000).id, 0);
});

import {
  signature,
  compile,
  resolveSide,
  textual,
  visual,
  unpackRGB,
} from "./src/vision.ts";
function sample(x0 = 0, body = [45, 160, 70], background = [240, 245, 240]) {
  const pixels = new Uint8Array(64 * 64 * 3);
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 64; x++) {
      const d = (x - 32 - x0) ** 2 + (y - 32) ** 2;
      pixels.set(
        d > 400
          ? background
          : d > 325
            ? [0, 0, 0]
            : d < 60
              ? [245, 224, 32]
              : body,
        3 * (y * 64 + x),
      );
    }
  return pixels;
}
test("visual signatures ignore translation, separate sides, reject empty and ambiguous results", () => {
  const key = signature(sample());
  const ref = { side: 0, id: 3, key };
  const lookup = compile([ref]);
  assert.equal(
    lookup(
      unpackRGB(
        Buffer.from(sample(3, undefined, [120, 180, 220])).toString("base64"),
      ),
      0,
    ),
    3,
  );
  assert.equal(lookup(key, 1), 0);
  assert.equal(lookup(signature(new Uint8Array(12288)), 0), 0);
  assert.equal(lookup(signature(sample(0, [180, 40, 230])), 0), 0);
  assert.equal(compile([ref, { ...ref, id: 6 }])(key, 0), 0);
});
test("name, visual, hybrid and Nuzlocke policies", () => {
  assert.equal(resolveSide("names", 0, 25, 3), 25);
  assert.equal(resolveSide("sprites", 0, 25, 0), 0);
  assert.equal(resolveSide("hybrid", 0, 25, 3), 3);
  assert.equal(resolveSide("hybrid", 1, 25, 3), 25);
  assert.equal(resolveSide("hybrid", 1, 0, 3), 3);
  assert.equal(resolveSide("nuzlocke", 0, 25, 0), 0);
  assert.equal(resolveSide("nuzlocke", 1, 25, 3), 25);
  assert.equal(textual("nuzlocke", 0), false);
  assert.equal(visual("nuzlocke", 1), false);
});

import { relativeMasks } from "./src/vision.ts";
function covered(body, rect, color) {
  const pixels = sample(0, body);
  for (let y = rect[1]; y < rect[3]; y++)
    for (let x = rect[0]; x < rect[2]; x++) pixels.set(color, (y * 64 + x) * 3);
  return pixels;
}
test("partial match across a UI bar, with and without explicit exclusion", () => {
  const key = signature(sample()),
    read = compile([{ id: 3, side: 0, key }]);
  const strip = [0, 35, 64, 46],
    hidden = covered(undefined, strip, [65, 67, 90]);
  const ignore = [strip.map((v) => v / 64)];
  assert.equal(read(signature(hidden), 0), 3);
  assert.equal(read(signature(hidden, ignore), 0), 3);
  assert.equal(
    read(signature(covered([200, 30, 240], strip, [65, 67, 90]), ignore), 0),
    0,
  );
  assert.equal(
    read(signature(covered(undefined, [0, 0, 64, 64], [65, 67, 90])), 0),
    0,
  );
  assert.equal(read(signature(hidden, [[0, 0, 1, 1]]), 0), 0);
  assert.equal(read(signature(hidden), 1), 0);
  const old = btoa(atob(key).slice(0, 785));
  assert.equal(compile([{ id: 3, side: 0, key: old }])(key, 0), 3);
  assert.deepEqual(
    relativeMasks(
      [0.25, 0.25, 0.75, 0.75],
      [
        [0, 0, 0.5, 0.5],
        [0.8, 0.8, 1, 1],
      ],
    ),
    [[0, 0, 0.5, 0.5]],
  );
});
test("independent revisions cannot confirm duplicate frames during switches", () => {
  let states = [empty(), empty()];
  function step(a, b) {
    states = states.map((s, i) => advance(s, [a, b][i]));
    return states.map((s) => s.id);
  }
  assert.deepEqual(step(25, 781), [0, 0]);
  assert.deepEqual(step(25, null), [25, 0]);
  assert.deepEqual(step(null, 781), [25, 781]);
  assert.deepEqual(step(null, 0), [25, 781]);
  assert.deepEqual(step(null, 6), [25, 781]);
  assert.deepEqual(step(25, null), [25, 781]);
  assert.deepEqual(step(null, 445), [25, 781]);
  assert.deepEqual(step(null, 445), [25, 445]);
  assert.deepEqual(step(0, null), [25, 445]);
});
import {
  nick,
  nicknameID,
  validTeam,
  slots,
  identifyIcon,
} from "./src/team.ts";
const iconIndex = [0, 82, 200].map((v, i) => ({
  id: i + 1,
  icon: btoa(String.fromCharCode(160, v, v, v).repeat(36)),
}));
test("party grid has six distinct aligned icon-name pairs", () => {
  const pairs = slots([0.125, 0, 0.875, 1]);
  assert.equal(pairs.length, 6);
  for (const { sprite, name } of pairs) {
    assert.ok(
      sprite[2] <= name[0] + 1e-8 && name[1] > sprite[1] && name[3] < sprite[3],
    );
    assert.ok(name[2] <= 0.875 && sprite[0] >= 0.125);
  }
  assert.equal(new Set(pairs.map((p) => p.name.join())).size, 6);
});
test("party resolves only known unique aliases and keeps the rival independent", () => {
  const team = [
    { nickname: "Tiburón", id: 445, icon: "" },
    { nickname: "Eevee", id: 25, icon: "" },
  ];
  assert.ok(validTeam(team));
  assert.equal(nick("TIBURÓN ♀ Nv.75"), "tiburon");
  assert.equal(nicknameID(team, "TIBURON ♀"), 445);
  assert.equal(nicknameID(team, "Eevee"), 25);
  assert.equal(nicknameID(team, "Charmander"), 0);
  assert.equal(read("Eevee"), 133);
  assert.equal(textual("party", 0), true);
  assert.equal(textual("party", 1), true);
  assert.equal(visual("party", 0), false);
  assert.ok(!validTeam([...team, { ...team[0], nickname: "tiburon" }]));
  assert.ok(!validTeam([]));
  assert.equal(nicknameID([...team, team[0]], "Tiburon"), 0);
});
test("party patterns reject conflicting matches and work after reordering", () => {
  for (const v of iconIndex)
    assert.equal(identifyIcon(v.icon, [...iconIndex].reverse()), v.id);
  const first = iconIndex[0];
  assert.equal(identifyIcon(first.icon, [first, { ...first, id: 1025 }]), 0);
  assert.equal(identifyIcon("", iconIndex), 0);
});
import gallery from "./src/gallery.json" with { type: "json" };
test("one offline icon descriptor per species", () => {
  assert.equal(gallery.length, 1025);
  for (const icon of gallery) assert.equal(atob(icon).length, 144);
});
import { importParty } from "./src/team.ts";
test("local imports reject invalid species and duplicate aliases", () => {
  const row = { nickname: "Test", id: 6 };
  assert.equal(importParty(JSON.stringify({ members: [row] }))[0].id, 6);
  assert.throws(() => importParty(JSON.stringify({ members: [row, row] })));
  assert.throws(() =>
    importParty(JSON.stringify({ members: [{ ...row, id: 9999 }] })),
  );
});
import { editBoxes } from "./src/team.ts";
test("individual name and linked sprite editing preserve unrelated crops", () => {
  const base = slots([0, 0, 1, 1]);
  const moved = editBoxes(base, 2, "name", [0.02, -0.02, 0.01, 0.04], false);
  assert.equal(moved[2].name[0], base[2].name[0] + 0.02);
  assert.deepEqual(moved[2].sprite, base[2].sprite);
  assert.deepEqual(moved[0], base[0]);
  const linked = editBoxes(moved, 1, "sprite", [0.02, 0.02, 0.02, 0.02], true);
  linked.forEach((v, i) => {
    assert.deepEqual(v.name, moved[i].name);
    assert.equal(v.sprite[0], base[i].sprite[0] + 0.02);
    assert.ok(v.sprite[3] > base[i].sprite[3]);
  });
  for (const {
    name: [x, y, r, b],
  } of editBoxes(base, 0, "name", [2, -1, -2, 4], true)) {
    assert.ok(x >= 0 && x < r && r <= 1 && y >= 0 && y < b && b <= 1);
  }
});

import {aiZones, aiSpecies} from "./src/vision.ts";
test("AI uses only sprite crops and accepts IDs inside the national dex",()=>{
  for(const side of [0,1]){
    assert.ok(visual("ai",side));
    assert.equal(textual("ai",side),false);
    assert.equal(resolveSide("ai",side,25,975),975);
  }
  for(const bad of ["","Swalot","0","1026","3.2","-1"])assert.equal(aiSpecies(bad),0)
  assert.equal(aiSpecies("1025"),1025)
});
test("AI zones fit a centered 4:3 viewport and keep sides separate",()=>{
  for(const [w,h] of [[1920,1080],[640,480],[1280,800]]){
    const [a,b]=aiZones(w,h);
    assert.ok(a[2]<b[0]&&a[1]>b[1]);
    assert.ok([...a,...b].every(v=>v>=0&&v<=1))
    assert.ok(Math.abs(w*a[0]-Math.max(0,(w-4*h/3)/2))<.01)
  }
});

import { advanceBattle } from "./src/match.ts";
test("Oricorio variants update typing and defenses after confirmation", () => {
  let r = advanceBattle(empty(),741,100,14);
  r = advanceBattle(r,741,400,14);
  const profile = () => forGame(dex[740],8,1,r.form?.id);
  assert.deepEqual(profile().types,["Psychic","Flying"]);
  assert.match(profile().weak,/Dark/);
  r = advanceBattle(r,741,650,8);
  r = advanceBattle(r,0,900,0);
  assert.equal(r.form.id,14);
  r = advanceBattle(r,741,1100,8);
  assert.equal(r.form.id,8);
  assert.match(profile().immune,/Normal/);
  assert.deepEqual(forGame(dex[740],8,1,13).types,["Electric","Flying"]);
  assert.deepEqual(forGame(dex[740],8,1).types,["Fire","Flying"]);
  r = advanceBattle(advanceBattle(r,25,1200,0),25,1300,0);
  assert.equal(r.form,undefined);
});

import { formOptions } from "./src/data.ts";
import variants from "./src/variants.json" with { type: "json" };
test("Moltres switches form independently of the national ID", () => {
  const g = forGame(dex[145],0,0,10171);
  assert.deepEqual(g.types,["Dark","Flying"]);
  assert.equal(g.region,"Galar");
  assert.equal(g.ability,"Cólera");
  assert.deepEqual(g.stats,[90,85,90,100,125,90]);
  assert.match(g.immune,/Psíquico/);
  assert.match(g.weak,/Roca ×2/);
  assert.deepEqual(forGame(dex[145],8).types,["Fire","Flying"]);
  assert.deepEqual(forGame(dex[5],8,0,10171).types,["Fire","Flying"]);
  let r = empty();
  for (const [frame,style,expected] of [[1,10171,0],[2,10171,10171],[3,146,10171],
    [4,10171,10171],[5,0,10171],[6,146,10171],[7,146,146]]) {
    r = advanceBattle(r,146,frame*220,style);
    assert.equal(r.form?.id ?? 0,expected);
  }
  assert.equal(advanceBattle(r,0,4000,0).id,0);
});
test("Variant profiles have valid combat fields and isolated base records", () => {
  for (const [key,[id]] of Object.entries(variants)) {
    const base = forGame(dex[id-1],8);
    for (const lang of [0,1]) {
      const x = forGame(dex[id-1],8,lang,Number(key));
      assert.equal(x.id,id);
      assert.ok(formOptions(id,lang).find(o=>o.key===Number(key) && o.label===x.formLabel));
      assert.ok(x.types.length && x.types.every(Boolean));
      assert.ok(x.ability && x.stats.length===6 && x.stats.every(n=>n>0));
    }
    assert.deepEqual(forGame(dex[id-1],8),base);
  }
  assert.deepEqual(forGame(dex[5],8,1,10034).types,["Fire","Dragon"]);
  assert.deepEqual(forGame(dex[5],8,1,10035).types,["Fire","Flying"]);
  assert.deepEqual(forGame(dex[491],8,1,10006).types,["Grass","Flying"]);
});
test("every selectable form has a distinct offline portrait", () => {
  const choices = new Set();
  for (const s of dex) {
    assert.equal(forGame(s, 8).artId, s.id);
    for (const {key} of formOptions(s.id, 0)) {
      const {artId} = forGame(s, 8, 0, key);
      assert.ok(artId > dex.length && !choices.has(artId));
      choices.add(artId);
    }
  }
  assert.equal(choices.size,264);
  assert.equal(forGame(dex[5],8,0,10171).artId,6);
  const kinds = {};
  for (const batch of new Set([...choices].map(id=>Math.floor((id-1)/40)))) {
    const files = unzipSync(readFileSync("public/art/"+batch+".zip"));
    for (const m of JSON.parse(strFromU8(files["index.json"]))) {
      assert.ok(choices.delete(m.id));
      assert.equal(Math.floor((m.id-1)/40),batch);
      kinds[m.kind]=(kinds[m.kind]||0)+1;
      const data=Buffer.from(files[m.id+(m.native?".gif":".png")]);
      assert.ok(m.times.every(t=>t>0));
      if (m.native) {
        assert.equal(data.toString("ascii",0,3),"GIF");
        assert.equal(data.readUInt16LE(6),m.w);
        assert.equal(data.readUInt16LE(8),m.h);
      } else {
        assert.equal(data.readUInt32BE(16),m.w*m.times.length);
        assert.equal(data.readUInt32BE(20),m.h*m.rows);
        assert.equal(m.times.length===1,m.kind==="Fija");
      }
    }
  }
  assert.equal(choices.size,0);
  assert.deepEqual(kinds,{Idle:151, Walk:4, GIF:28, Fija:81});
});

test("Arcanine keeps national ID when the confirmed form switches on either side", () => {
  for (const [style, next] of [[59, 10230],[10230,59]]) {
    let r = empty();
    for (const [i,value] of [style,style,next,0,style,next,next].entries()) {
      r=advanceBattle(r,59,200*i,value);
      if(i===0)continue;
      const expected=i<6?style:next;
      const s=forGame(dex[r.id-1],8,0,r.form.id);
      assert.equal(s.artId,expected);
      assert.equal(s.region, expected===59?"Kanto":"Hisui");
      assert.deepEqual(s.types,expected===59?["Fire"]:["Fire","Rock"]);
    }
  }
});

import { gunzipSync as inflatePatterns } from "node:zlib";
test("pattern banks cover both views with valid geometry and form IDs", () => {
  const bytes=inflatePatterns(readFileSync("native/models/patterns.gz"));
  let p=0;
  for(let side=0;side<2;side++){
    const count=bytes.readUInt16BE(p);p+=2;
    const seen=new Set(), keys=new Set();
    for(let j=0;j<count;j++){
      const id=bytes.readUInt16BE(p), form=bytes.readUInt16BE(p+2);
      const w=bytes[p+4],h=bytes[p+5],n=bytes[p+6],samples=bytes[p+7];p+=8;
      assert.ok(id>0 && id<=1025 && (id===form || formOptions(id,0).some(x=>x.key===form)));
      seen.add(id); keys.add(form);
      assert.ok(n>=3 && n<=14 && samples>0 && w<=120 && h<=120);
      p+=13*n;
      for(let a=0;a<samples;a++,p+=3)
        assert.ok(bytes[p]<w && bytes[p+1]<h && bytes[p+2]<n);
    }
    assert.equal(seen.size,1025);
    const megaKeys=Object.keys(variants).filter(k=>variants[k][1].startsWith("Mega"));
    assert.equal(megaKeys.length,97);
    const legendaryIds = new Set([144, 145, 146, 150, 243, 244, 245, 249, 250, 377, 378, 379, 380, 381, 382, 383, 384, 480, 481, 482, 483, 484, 485, 486, 487, 488, 638, 639, 640, 641, 642, 643, 644, 645, 646, 716, 717, 718, 772, 773, 785, 786, 787, 788, 789, 790, 791, 792, 800, 888, 889, 890, 891, 892, 894, 895, 896, 897, 898, 905, 1001, 1002, 1003, 1004, 1007, 1008, 1014, 1015, 1016, 1017, 1024]);
    const legendaryForms = Object.keys(variants).filter(k=>legendaryIds.has(variants[k][0]));
    assert.equal(legendaryIds.size,71);
    assert.equal(legendaryForms.length,39);
    for(const key of [...Array.from({length:33},(_,i)=>10195+i),...megaKeys,...legendaryIds,...legendaryForms])
      assert.ok(keys.has(Number(key)), "missing form "+key+" side "+side);
  }
  // Two pairs of RGB detail patches in player/opponent order.
  for (let patchIndex=0;patchIndex<4;patchIndex++){
    const patch=bytes.subarray(p,p+20*16*3);
    assert.ok(new Set(patch).size>32);
    p+=patch.length;
  }
  assert.equal(p,bytes.length);
});

import { MEGA_CHOICE, resolveMega } from "./src/match.ts";
test("only repeated Mega ties prompt and the answer expires on a switch", () => {
  let r=advanceBattle(empty(),MEGA_CHOICE,100,0);
  assert.equal(r.id,0);
  r=advanceBattle(r,MEGA_CHOICE,400,0);
  assert.equal(r.id,MEGA_CHOICE);
  assert.equal(resolveMega(r).id,0);
  r={...r,choice:381};
  r=advanceBattle(r,MEGA_CHOICE,700,0);
  assert.equal(resolveMega(r).form.id,10063);
  assert.equal(resolveMega({...r,choice:380}).form.id,10062);
  assert.equal(resolveMega(advanceBattle(r,0,1000,0)).id,381);
  assert.equal(resolveMega(advanceBattle(r,0,3000,0)).id,0);
  r=advanceBattle(advanceBattle(r,6,800,0),6,1200,0);
  assert.equal(resolveMega(r).id,6);
  r=advanceBattle(advanceBattle(r,MEGA_CHOICE,1500,0),MEGA_CHOICE,1700,0);
  assert.equal(resolveMega(r).id,0);
});

test("Stellar Terapagos and Roaring Moon have independent profiles", () => {
  const stellar=forGame(dex[1023],8,0,10277);
  assert.equal(stellar.formLabel,"Astral");
  assert.equal(stellar.total,700);
  assert.equal(forGame(dex[1023],8,1,10277).formLabel,"Stellar");
  assert.equal(forGame(dex[1023],8,0,10276).total,600);
  assert.equal(forGame(dex[1004],8,0,10277).formLabel,"");
  assert.equal(forGame(dex[1004],8,0).total,590);
});

import { spriteBounds } from "./src/spriteBounds.ts";
test("battle frame keeps all poses centered in a single crop", () => {
  const pixels = new Uint8ClampedArray(2*12*10*4);
  pixels[4*(24*2+4)+3]=255;
  pixels[4*(24*8+12+8)+3]=255;
  assert.deepEqual(spriteBounds(pixels,12,10,2),{x:4,y:2,width:5,height:7,pad:0});
  pixels.fill(0);
  assert.deepEqual(spriteBounds(pixels,12,10,2),{x:0,y:0,width:12,height:10,pad:0});
  pixels[3]=pixels[4*23+3]=255;
  assert.deepEqual(spriteBounds(pixels,12,10,2),{x:0,y:0,width:12,height:1,pad:4});
});

test("full-body art covers every portrait-only species with offline PNG fallback", () => {
  const files = unzipSync(readFileSync("public/art/fullbody.zip"));
  const index = JSON.parse(readFileSync("src/fullbody.json","utf8"));
  const portraits = [...readFileSync("src/CREDITOS.txt","utf8").matchAll(/^(\d{4}) .*retrato Normal\.png/gm)];
  assert.equal(portraits.length,37);
  assert.deepEqual(Object.keys(index).map(Number),portraits.map(m=>Number(m[1])));
  assert.ok(index[516].gif);
  assert.equal(Object.values(index).filter(m=>m.gif).length,20);
  for(const [id,m] of Object.entries(index)){
    const png=Buffer.from(files[id+".png"]);
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],m.png);
    if(m.gif){
      const gif=Buffer.from(files[id+".gif"]);
      assert.equal(gif.toString("ascii",0,3),"GIF");
      assert.deepEqual([gif.readUInt16LE(6),gif.readUInt16LE(8)],m.gif);
    }
  }
});

test("mega and fusion profiles keep distinct stats and labels", () => {
  assert.deepEqual(forGame(dex[5],8,0,10034).stats,[78,130,111,130,85,100]);
  assert.equal(forGame(dex[645],8,0,10023).stats[3],170);
  assert.equal(forGame(dex[645],8,0,10022).stats[1],170);
  const shared=forGame(dex[677],8,0,11020);
  assert.equal(shared.formLabel,"Mega");
  assert.deepEqual(shared.stats,forGame(dex[677],8,0,10326).stats);
  assert.equal(forGame(dex[5],8,0,11020).formLabel,"");
});

import ptBR from "./src/pt-BR.json" with { type: "json" };
import languageRules from "./src/rules.json" with { type: "json" };
test("Portuguese covers interface strings, forms, species and ability slots", () => {
  for (const file of ["main","TeamPanel","Scanner","LocalSprites"]) {
    const source=readFileSync("src/"+file+".tsx","utf8");
    for (const [,key] of source.matchAll(/\bt\(\s*"[^"]*"\s*,\s*"([^"]+)"/g))
      assert.ok(ptBR.ui[key],key);
  }
  for (const s of dex) {
    for (const key of [0,...formOptions(s.id,2).map(f=>f.key)]) {
      const br=forGame(s,8,2,key), en=forGame(s,8,1,key);
      assert.deepEqual(br.stats,en.stats);
      assert.deepEqual(br.types,en.types);
      assert.equal(br.artId,en.artId);
      if(key) assert.ok(br.formLabel);
      if(variants[key])assert.ok(ptBR.forms[variants[key][2]]);
      for(const slot of br.slots.filter(Boolean))
        assert.ok(ptBR.abilities[languageRules.abilities[slot][1]],String(slot));
    }
  }
  assert.equal(forGame(dex[5],8,2).ability,"Chamas");
  assert.equal(forGame(dex[5],8,1).ability,"Blaze");
  assert.match(forGame(dex[5],8,2).weak,/Pedra ×4/);
  assert.equal(forGame(dex[645],8,2,10023).formLabel,"Branco");
});

test("shared Gigamax art only accepts the current pair and resets on switch",()=>{
  for(const [token,choices] of [[-2,[841,842]],[-3,[10219,10228]]]){
    const r=advanceBattle(advanceBattle(empty(),token,100,0),token,300,0);
    assert.equal(resolveMega(r).id,0);
    assert.equal(resolveMega({...r,choice:381}).id,0);
    for(const choice of choices){
      const picked=advanceBattle({...r,choice},token,500,0);
      const out=resolveMega(picked);
      assert.equal(out.id,token===-2?choice:849);
      assert.equal(out.form.id,token===-2?choice+9375:choice);
      assert.equal(resolveMega(advanceBattle(advanceBattle(picked,-1,700,0),-1,900,0)).id,0);
    }
  }
});

test("Gigamax profiles keep distinct styles and do not invent a weight",()=>{
  for (let k=10195;k<=10228;k++){
    const s=forGame(dex[variants[k][0]-1],8,0,k);
    assert.ok(s.formLabel.startsWith("Gigamax"));
    assert.ok(s.size.endsWith("? kg"));
  }
  assert.deepEqual(forGame(dex[891],8,1,10226).types,["Fighting","Dark"]);
  assert.deepEqual(forGame(dex[891],8,1,10227).types,["Fighting","Water"]);
  assert.notDeepEqual(forGame(dex[848],8,1,10219).slots,forGame(dex[848],8,1,10228).slots);
});
