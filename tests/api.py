from pathlib import Path
import base64,json,subprocess,sys,tempfile,time,urllib.request,urllib.error
import socket
HERE=Path(__file__).resolve().parents[1]
ROOT=HERE/'examples'
with tempfile.TemporaryDirectory() as tmp:
    project=Path(tmp)/'project'
    subprocess.run([sys.executable,str(HERE/'manga.py'),'init',str(project)],check=True,stdout=subprocess.DEVNULL)
    with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
    proc=subprocess.Popen([sys.executable,str(HERE/'manga.py'),'serve',str(project),'--port',str(port)],stdout=subprocess.PIPE)
    try:
        assert proc.stdout.readline()
        origin=f'http://127.0.0.1:{port}'
        token=''
        def req(path,method='GET',body=None,auth=True,headers=None,expect=200):
            h={'Content-Type':'application/json'}
            if auth:h['X-Manga-Token']=token
            h.update(headers or {})
            request=urllib.request.Request(origin+path,json.dumps(body).encode() if body is not None else None,h,method=method)
            try:r=urllib.request.urlopen(request,timeout=30)
            except urllib.error.HTTPError as e:r=e
            with r:
                assert r.status==expect,(r.status,r.read())
                return r.read()
        def j(*a,**kw):return json.loads(req(*a,**kw))
        assert b'Manga Motion' in req('/')
        assert b'const canvas' in req('/app.js')
        token=j('/api/session')['token']
        assert j('/api/project')['revision']==0
        assert 'error' in j('/api/project','PUT',{},auth=False,expect=403)
        assert 'error' in j('/api/project','GET',headers={'Host':'elsewhere.test'},expect=403)
        assert 'error' in j('/api/project','GET',headers={'Origin':'https://elsewhere.test'},expect=403)
        d=ROOT/'extracted';m=json.loads((d/'layers.json').read_text(encoding='utf-8'))
        files={l['file']:base64.b64encode((d/l['file']).read_bytes()).decode() for l in m['layers']}
        p=j('/api/layers/import','POST',{'manifest':m,'files':files})
        assert len(p['panels'][0]['layers'])==4
        q=p['panels'][0];q['seconds']=.5;q['layers'][1]['x']+=12
        ref=q['layers'][1]['asset']
        assert req('/asset/'+ref).startswith(b'\x89PNG')
        p2=j('/api/project','PUT',p)
        assert p2['revision']==2
        assert 'error' in j('/api/project','PUT',p,expect=400)
        exp=j('/api/render','POST',{})
        assert exp['width']==720 and exp['frames']==12
        assert req(exp['path'],headers={'Range':'bytes=0-31'},expect=206)[4:8]==b'ftyp'
        assert 'error' in j('/api/exports/latest',headers={'Range':'bytes=9999999999-'},expect=416)
        print('REST: read, denied unauthenticated/external origin, import, update, stale save, 12-frame render and download passed')
    finally:
        proc.terminate();proc.wait()
