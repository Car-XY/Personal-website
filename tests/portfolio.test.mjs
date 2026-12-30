import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync,existsSync} from 'node:fs';
import {projects,teams,podcast,road,awards,skills,dataset,availability,signDetails,about} from '../src/data.js';
import {BEATS} from '../src/drive-story.js';
import {SIGNS,LABELLED} from '../src/signs.js';
import {prefersStaticVisuals} from '../src/visuals.js';

test('motion/data preferences and the shareable static view skip automatic 3D',()=>{
  assert.equal(prefersStaticVisuals(),false);
  for(const options of [{reducedMotion:true},{saveData:true},{search:'?view=static'},{search:'?x=1&view=static'}])assert.equal(prefersStaticVisuals(options),true);
  assert.equal(prefersStaticVisuals({search:'?view=interactive'}),false);
});

test('every entry is complete, its links are https, and its image exists at the stated size',()=>{
  for(const entry of [...teams,...projects,podcast]){
    assert.ok(entry.name&&entry.summary&&entry.points.length>=2,entry.name);
    for(const [,href] of entry.links||[['',entry.href]])assert.equal(new URL(href).protocol,'https:');
    if(entry.image){assert.ok(existsSync('public'+entry.image.src));assert.ok(entry.image.alt.length>20);}
  }
  for(const name of ['anchor','kera','bridge-sim'])assert.ok(statSync(`public/images/projects/${name}.webp`).size<70000);
  const anchor=projects.find(p=>p.id==='anchor').links.filter(([,href])=>href.includes('railway.app'));
  assert.deepEqual(anchor,[['Try Anchor','https://anchor-v2-production.up.railway.app/']]);
});

test('facts match the candidate profile of Dec 17, 2026, everywhere they appear',()=>{
  const all=JSON.stringify([teams,projects,podcast,road,awards,skills,about,availability]);
  for(const fact of ['Cone Detection Project Lead','Energy Simulation Developer','15.96 g/L','42 colour features','18,317 impressions','2,100+ subscribers','14,100+ views','7 episodes','35 instructors','1 of 387','41 / 45','10th of 300+','2030'])assert.ok(all.includes(fact),`missing: ${fact}`);
  assert.equal(dataset.cone+dataset.notCone+dataset.unknown,dataset.labelled);assert.equal(LABELLED.done,dataset.labelled);assert.equal(LABELLED.total,dataset.clusters);
  // Things the profile says never to claim, and claims from older versions of the site it no longer supports.
  assert.doesNotMatch(all+JSON.stringify(BEATS)+Object.values(SIGNS).map(s=>s.label).join(),/GPA|XGBoost|CNN|skin.disease|team of 30|unit tests|open.source|Minds in Motion|won Hack|Anchor 2/i);
});

test('every clickable sign opens something',()=>{
  for(const id of Object.keys(signDetails)){assert.ok(BEATS.find(b=>b.id===id)?.sign);assert.ok(signDetails[id].entries.length);}
});

test('without JavaScript the page still says who this is, and a slow load offers the portfolio',()=>{
  const html=readFileSync('index.html','utf8');
  assert.match(html,/Cary Li<\/h1>/);assert.match(html,/first-year Engineering Science/);assert.match(html,/href="\/portfolio\/"/);
  assert.doesNotMatch(html,/<img/);assert.doesNotMatch(html+readFileSync('portfolio/index.html','utf8'),/fonts\.googleapis/,'fonts are served from this site');
  assert.ok(statSync('public/images/drive-poster.webp').size<250000);
});

test('the portrait only appears on the portfolio page',()=>{
  for(const file of ['index.html','src/main.jsx','src/DriveStory.jsx','src/DriveScene.jsx','src/drive.css','src/Entry.jsx'])assert.doesNotMatch(readFileSync(file,'utf8'),/cary\.(jpg|webp)|portrait\.src|\{\.\.\.portrait/);
  assert.match(readFileSync('src/Portfolio.jsx','utf8'),/\{\.\.\.portrait\}/);
});

test('both pages open on the loading screen, and both take it away',()=>{
  for(const file of ['index.html','portfolio/index.html'])assert.match(readFileSync(file,'utf8'),/<!--loader <a href="[^"]+">.+<\/a>-->/);
  assert.match(readFileSync('src/loader.html','utf8'),/id="loader"/);
  for(const file of ['src/DriveStory.jsx','src/Portfolio.jsx'])assert.match(readFileSync(file,'utf8'),/hideLoaderWhenDrawn\(/);
});
