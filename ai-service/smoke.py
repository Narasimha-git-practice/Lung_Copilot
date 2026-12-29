"""Synthetic transport checks. This does not measure diagnostic performance."""
import io, json, uuid, urllib.request, urllib.error
from PIL import Image
import numpy as np
from pathlib import Path
import os

host=os.getenv('AI_TEST_URL','http://127.0.0.1:8001')
sid='1234567890abcdef12345678'
def send(path,data,target=None,mime='image/png',expected=200):
    b=uuid.uuid4().hex
    payload=b''
    for key,value in [('scanId',sid),('targetClass',target)]:
        if value is not None:
            payload+=f'--{b}\r\nContent-Disposition: form-data; name="{key}"\r\n\r\n{value}\r\n'.encode()
    payload+=f'--{b}\r\nContent-Disposition: form-data; name="file"; filename="test.png"\r\nContent-Type: {mime}\r\n\r\n'.encode()+data+f'\r\n--{b}--\r\n'.encode()
    req=urllib.request.Request(host+path,data=payload,headers={'Content-Type':f'multipart/form-data; boundary={b}'})
    try:
        with urllib.request.urlopen(req,timeout=60) as res:
            assert res.status==expected
            return res.read(),res.headers
    except urllib.error.HTTPError as e:
        assert e.code==expected,(e.code,e.read())
def fixture():
    img=Image.fromarray(np.random.default_rng(42).integers(0,256,(256,320),dtype=np.uint8))
    f=io.BytesIO()
    img.save(f,'PNG')
    return f.getvalue()
if __name__=='__main__':
    data=fixture()
    info=json.load(urllib.request.urlopen(host+'/model-info'))
    assert json.load(urllib.request.urlopen(host+'/health'))['ready']
    result=json.loads(send('/predict',data)[0])
    assert result['scanId']==sid and result['modelVersion']==info['modelVersion']
    assert len(result['conditions'])==4
    for c,n,t in zip(result['conditions'],info['labels'],info['thresholds']):
        assert c['name']==n and c['threshold']==t and 0<=c['confidence']<=1
        assert c['predictedPositive']==(c['confidence']>=t)
        raw,h=send('/gradcam',data,n)
        im=Image.open(io.BytesIO(raw))
        assert im.size==(320,256) and im.mode=='RGBA' and im.format=='PNG'
        assert im.getchannel('A').getextrema()[1]>0
        assert h['x-target-class']==n and h['x-model-version']==info['modelVersion'] and h['x-scan-id']==sid
    send('/gradcam',data,'Unknown',expected=422)
    send('/predict',b'broken',expected=422)
    send('/predict',data,mime='application/dicom',expected=415)
    print('PASS: model metadata, 4 scores, 4 PNG maps, invalid target, corrupt image, DICOM rejection')
