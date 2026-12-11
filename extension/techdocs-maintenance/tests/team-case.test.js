import {test} from 'node:test';
import assert from 'node:assert/strict';
import bridge from '../../../classroom/guidance-team-bridge.js';
import {findTeamCase} from '../team-case.js';
import {checkSource} from '../capture.js';

const reader=bridge.get(bridge.defaultReader);

test('the published team reader maps to the checked handoff without permitting capture',()=>{
  const pilot=findTeamCase(reader.reader_url,bridge);
  assert.equal(pilot.readOnly,true);
  assert.equal(pilot.record.reported_version,'6.2.23');
  assert.equal(pilot.record.reader_document_edition,'6.2');
  assert.deepEqual(pilot.record.source_urls,[]);
  assert.equal(pilot.guide,'http://127.0.0.1:3000/answer-guidance.html?reader=dw62-intent-receiver#teamWorkspace');
  assert.throws(()=>checkSource(reader.reader_url));
});

test('official and forum counterparts resolve without broadening recognized URLs',()=>{
  const {official}=findTeamCase(reader.reader_url,bridge);
  assert.equal(findTeamCase(official,bridge).readOnly,false);
  assert.equal(findTeamCase(reader.report_url,bridge).record.reader_key,reader.key);
  assert.equal(checkSource(official).kind,'techdocs');
  for(const url of [reader.reader_url.replace('#','?extra=#'),reader.reader_url.replace('.app/','.app.example/'),
    'https://techdocs.zebra.com/datawedge/6-8/guide/api/softscantrigger/',undefined])
    assert.equal(findTeamCase(url,bridge),null);
});
