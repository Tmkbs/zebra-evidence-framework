const official='https://techdocs.zebra.com/datawedge/6-2/guide/setup/#intentoutput';

export function findTeamCase(url,bridge){
  const record=bridge.handoff(bridge.defaultReader);
  const readerPage=record.reader_url.split('#')[0];
  const matchesReader=url===readerPage||url===record.reader_url;
  const matchesOfficial=url===official||url===official.split('#')[0];
  if(!matchesReader&&!matchesOfficial&&url!==record.report_url)return null;
  return {
    record,
    readOnly:matchesReader,
    official,
    guide:'http://127.0.0.1:3000/answer-guidance.html?reader='+encodeURIComponent(record.reader_key)+'#teamWorkspace'
  };
}
