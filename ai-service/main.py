"""Private research inference service. Express handles users and scan access."""
import hashlib
import io
import json
import os
import threading
from pathlib import Path

import numpy as np
import torch
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import Response
from PIL import Image
from torch.nn.functional import interpolate
from torchvision.models import densenet121

ROOT = Path(__file__).resolve().parent / 'models'
WEIGHTS = ROOT / 'best_model.pth'
DIGEST = 'bcb9fad788497df3e3a7bdafef35075b42b64f4009092718f937072e98a1053e'
LABELS = ['Infiltration', 'Effusion', 'Atelectasis', 'Nodule']
VERSION = 'DenseNet121-V4-CPU-Head-e7-' + DIGEST[:12]
LAYER = 'features.denseblock3-14x14'
NOTICE = 'Research prototype. Uncalibrated scores and activation maps require physician review.'
torch.set_num_threads(max(1, min(8, int(os.getenv('AI_CPU_THREADS', '2')))))
if hashlib.sha256(WEIGHTS.read_bytes()).hexdigest() != DIGEST:
    raise RuntimeError('Unexpected checkpoint. Verify the V4 export.')
cfg = json.loads((ROOT / 'config.json').read_text())
checkpoint = torch.load(WEIGHTS, map_location='cpu', weights_only=True)
weights = checkpoint.pop('state_dict')
if checkpoint != cfg or cfg['labels'] != LABELS or cfg['size'] != 224 or cfg['epoch'] != 7:
    raise RuntimeError('Checkpoint and configuration disagree.')
net = densenet121(weights=None, num_classes=4)
net.load_state_dict(weights, strict=True)
del checkpoint, weights
net.eval().requires_grad_(False)
layers = list(net.features.children())
if layers[8] is not net.features.denseblock3:
    raise RuntimeError('Unexpected DenseNet layout')
mean, std = [torch.tensor(cfg[k]).view(1,3,1,1) for k in ('mean','std')]
with torch.inference_mode():
    check = net(torch.zeros(1,3,224,224))
    if check.shape != (1,4) or not torch.isfinite(check).all():
        raise RuntimeError('Model startup check failed')
gate = threading.Lock()
app = FastAPI(title='Lung Co-Pilot CPU', version=VERSION, docs_url=None, redoc_url=None)

@app.middleware('http')
async def protect(request, call_next):
    length = request.headers.get('content-length')
    if length and (not length.isdigit() or int(length) > 21*1024*1024):
        return Response(status_code=413)
    response = await call_next(request)
    response.headers['Cache-Control'] = 'private, no-store'
    return response

@app.get('/health')
def health():
    return dict(status='healthy', ready=True, device='cpu', modelVersion=VERSION)

@app.get('/model-info')
def info():
    return dict(**cfg, modelVersion=VERSION, sha256=DIGEST, layer=LAYER,
                supportedFormats=['PNG','JPEG','WebP'], notice=NOTICE)

def prepare(file):
    raw = file.file.read(20*1024*1024+1)
    if len(raw) > 20*1024*1024:
        raise HTTPException(413, 'Maximum 20 MiB')
    if file.content_type == 'application/dicom' or raw[128:132] == b'DICM':
        raise HTTPException(415, 'DICOM inference is unavailable')
    try:
        with Image.open(io.BytesIO(raw), formats=['PNG','JPEG','WEBP']) as im:
            w,h = im.size
            if w*h > 20_000_000 or min(w,h) < 32 or max(w,h)>8192:
                raise HTTPException(422,'Unsupported image dimensions')
            if getattr(im,'n_frames',1) != 1 or im.getexif().get(274,1) != 1:
                raise HTTPException(422,'Use a single image in native orientation')
            if im.mode not in ('L','RGB','RGBA','P','LA'):
                raise HTTPException(415,'Use a standard 8-bit image')
            im.load()
            gray = im.convert('L').resize((224,224),Image.Resampling.LANCZOS)
            arr = np.array(gray,dtype=np.uint8)
    except (OSError,ValueError,SyntaxError,Image.DecompressionBombError) as exc:
        raise HTTPException(422,'Unreadable PNG, JPEG or WebP') from exc
    if np.ptp(arr)==0:
        raise HTTPException(422,'Blank image')
    return (torch.from_numpy(arr)[None,None].float()/255-mean)/std, (w,h)

@app.post('/predict')
def predict(scanId: str = Form(...,pattern=r'^[a-fA-F0-9]{24}$'), file: UploadFile = File(...)):
    with gate, torch.inference_mode():
        x,_ = prepare(file)
        scores = net(x).sigmoid()[0]
        if not torch.isfinite(scores).all():
            raise HTTPException(503,'Invalid model output')
        conditions = [dict(name=n,confidence=s,threshold=t,predictedPositive=s>=t)
                      for n,s,t in zip(LABELS,scores.tolist(),cfg['thresholds'],strict=True)]
        return dict(scanId=scanId,conditions=conditions,modelVersion=VERSION,
                    provider='pytorch-cpu',notice=NOTICE)

def activation(x,j):
    with torch.no_grad():
        for layer in layers[:9]:
            x = layer(x)
    with torch.enable_grad():
        mid = x.detach().requires_grad_(True)
        z = mid
        for layer in layers[9:]:
            z = layer(z)
        logit = net.classifier(z.relu().mean((2,3)))[0,j]
        grad, = torch.autograd.grad(logit,mid)
        cam = (mid.detach()*grad.mean((2,3),keepdim=True)).sum(1,keepdim=True).relu()
    if cam.shape[-2:] != (14,14) or not torch.isfinite(cam).all():
        raise HTTPException(503,'Invalid activation map')
    a = interpolate(cam,(224,224),mode='bilinear',align_corners=False)[0,0].numpy()
    if a.max()<=1e-12 or np.ptp(a)<=1e-12:
        raise HTTPException(422,'No positive localization signal')
    return a/a.max()

@app.post('/gradcam')
def gradcam(scanId: str = Form(...,pattern=r'^[a-fA-F0-9]{24}$'),
            targetClass: str = Form(...), file: UploadFile = File(...)):
    if targetClass not in LABELS:
        raise HTTPException(422,'Unknown targetClass')
    with gate:
        x,wh = prepare(file)
        heat = activation(x,LABELS.index(targetClass))
        # Transparent low values and yellow peaks for the existing React overlay.
        rgba = np.stack([np.ones_like(heat),heat**2,heat*0.12,heat],axis=-1)
        image = Image.fromarray((rgba*255).round().astype('uint8'))
        buf = io.BytesIO()
        image.resize(wh,Image.Resampling.BILINEAR).save(buf,'PNG')
        return Response(buf.getvalue(),media_type='image/png',headers={
            'x-model-version':VERSION,'x-gradcam-layer':LAYER,
            'x-scan-id':scanId,'x-target-class':targetClass})
