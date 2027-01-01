"""Offline Qwen3-TTS rendering for the bilingual park. Run from the project root."""
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import time
import numpy as np
import soundfile as sf

os.environ.update(HF_HUB_OFFLINE="1", PYTORCH_ENABLE_MPS_FALLBACK="1")
PARK = Path(__file__).resolve().parents[2] / "prototype/park-3d"
MODEL = Path.home() / "AI/Qwen3-TTS/models/Base"
CACHE = Path(tempfile.gettempdir()) / "happy-world-kids-v1"
REFERENCES = PARK.parents[1] / "docs/park-3d/voice-preview"
REFERENCE_TEXT = "鲸鲨。看，它的背上，有好多白色的小点点，像不像星星呀？"


def speaker(job):
    return "boy" if job[1] == "ask" else "girl"


def resident_jobs():
    rooms = json.loads((PARK/"assets/facilities.json").read_text())["interiors"]
    halls = {room["walk"]["theme"]: key for key, room in rooms.items() if "walk" in room}
    for lang in ("zh", "en"):
        script = f'import {{residentData}} from "./interiors/walk/resident-data.ts"; console.log(JSON.stringify(residentData((zh,en)=>{lang})))'
        for animal in json.loads(subprocess.check_output(["node","--input-type=module","-e",script],cwd=PARK)):
            theme, key = animal["theme"], animal["id"]
            title, q, (a,b), _, why = animal["lesson"]
            prompt = q+" 是"+a+"，还是"+b+"？" if lang=="zh" else q+" "+a+", or "+b+"?"
            yield lang,"guide",halls[theme]+"/"+key,title,why
            yield lang,"ask",theme+"/"+key,title,prompt
            yield lang,"explain",theme+"/"+key,"",why


def jobs():
    cn = json.loads((PARK/"assets/facilities.json").read_text())
    stops = {k+"/"+h["id"]:[h["title"],h["desc"]] for k,v in cn["interiors"].items() for h in v.get("hotspots",[])}
    for key,title,desc in re.findall(r'id: "([^"]+)", title: "([^"]+)", at: .*?desc: "([^"]+)"', (PARK/"main.ts").read_text()):
        stops["gate/"+key]=[title,desc]
    lessons = json.loads(subprocess.check_output(["node","--input-type=module","-e",'import {lessons} from "./interiors/walk/lessons-zh.ts";console.log(JSON.stringify(lessons))'],cwd=PARK))
    for lang in ["zh","en"]:
        if lang=="en":
            stops=json.loads((PARK/"locale/stops.json").read_text())
            lessons=json.loads((PARK/"locale/questions.json").read_text())
        for key,(title,desc) in stops.items():
            yield lang,"guide",key,title,desc
        for key,values in lessons.items():
            title,q,*_,why=values
            a,b=values[2] if lang=="zh" else values[2:4]
            title=title.split(" · ")[0 if "whale_shark" in key else -1]
            prompt=q+" 是"+a+"，还是"+b+"？" if lang=="zh" else q+" "+a+", or "+b+"?"
            yield lang,"ask",key,title,prompt
            yield lang,"explain",key,"",why

def train_jobs():
    stations = json.loads((PARK/"assets/facilities.json").read_text())["stations"]
    for station in stations:
        name = station["name"].replace("5D", "五迪")
        yield "zh", "train", station["id"], "", f"下一站，{name}。"
        name = station["nameEn"].title().replace("5D", "Five D")
        yield "en", "train", station["id"], "", f"Next stop, {name}."


def sentence(job):
    lang,_,_,title,body=job
    text = (title+("。" if lang=="zh" else ". ") if title else "")+body
    # TTS pronunciation only. Qwen misreads 鲼 in 蝠鲼 (fú fèn).
    return text.replace("蝠鲼", "浮奋") if lang=="zh" else text

def units(lang,text):
    return len(re.findall(r'[一-龥]',text)) if lang=="zh" else len(text.split())

def estimate(job):
    return units(job[0],sentence(job))/(3.6 if job[0]=="zh" else 2.1)

def path(job):
    import hashlib
    lang,part,key,_,_=job
    digest=hashlib.sha256((sentence(job)+speaker(job)).encode()).hexdigest()[:10]
    return CACHE/(lang+"-"+part+"-"+key.replace("/","-")+"-"+digest+".wav")

def render(todo):
    import torch
    from qwen_tts import Qwen3TTSModel
    assert torch.backends.mps.is_available()
    model=Qwen3TTSModel.from_pretrained(str(MODEL),device_map="mps",dtype=torch.float32,attn_implementation="eager")
    prompts = {}
    for role in ("girl", "boy"):
        prompts[role] = model.create_voice_clone_prompt(
            ref_audio=str(REFERENCES / (role + ".wav")), ref_text=REFERENCE_TEXT
        )[0]
    CACHE.mkdir(exist_ok=True)
    start=time.monotonic()
    size=int(os.getenv("PARK_BATCH","10"))
    for index in range(0,len(todo),size):
        batch=todo[index:index+size]
        print("batch",len(todo)-index,batch[0][:3],flush=True)
        limit = int(12.5 * (max(map(estimate, batch)) * 1.8 + 5))
        waves,sr=model.generate_voice_clone(
            text=[sentence(j) for j in batch],
            language=["Chinese" if j[0]=="zh" else "English" for j in batch],
            voice_clone_prompt=[prompts[speaker(j)] for j in batch],
            max_new_tokens=limit, temperature=.75,
        )
        for job,w in zip(batch,waves,strict=True):
            dur=len(w)/sr
            print(job[:3],round(dur,2),round(time.monotonic()-start,1),flush=True)
            if not (np.isfinite(w).all() and np.max(np.abs(w))>.01 and estimate(job)*.41 < dur < min(estimate(job)*2+3, (limit-1)/12.5)):
                print("review",job,flush=True)
                continue
            sf.write(path(job),w,sr)
        torch.mps.empty_cache()
        if index+size>=24 and len(todo)>index+size:
            # Restart periodically to release GPU memory. Guard against repeated bad generations.
            if index + size == sum(not path(j).exists() for j in todo[:index+size]):
                raise RuntimeError("No valid recordings in this chunk")
            os.execv(sys.executable,[sys.executable,*sys.argv])


def pause_after_name(wave, sr, lang, name):
    """Find a quiet gap after the opening noun, never split inside a syllable."""
    frame = sr // 100
    frames = wave[:len(wave) // frame * frame].reshape(-1, frame)
    rms = np.sqrt(np.mean(frames ** 2, axis=1))
    voice = np.flatnonzero(rms > .035 * rms.max())
    origin = int(voice[0])
    expected = max(.55, units(lang, name) / (3.1 if lang == "zh" else 1.9))
    silence = rms < .025 * rms.max()
    edges = np.diff(np.r_[0, silence.astype(int), 0])
    gaps = [(b-a-40*abs((a-origin)/100-expected), a, b)
            for a,b in zip(np.where(edges==1)[0],np.where(edges==-1)[0])
            if max(.17, expected*.34) < (a-origin)/100 < expected*2.35+.36 and b-a>=11]
    if not gaps:
        return None
    _,a,b = max(gaps)
    return int((a+b)//2*frame), (b-a)/100


def stretch(wave, sr, speed, folder):
    """Rubber Band changes duration without lowering the child’s pitch."""
    if speed >= .99:
        return wave
    src, dst = folder/"in.wav", folder/"out.wav"
    sf.write(src, wave, sr)
    subprocess.run(["rubberband","-q","-3","--tempo",str(speed),str(src),str(dst)],check=True)
    return sf.read(dst)[0]


def encode(job, folder, target):
    lang, part, key, name, body = job
    wave,sr = sf.read(path(job))
    # Remove reference lead-in silence before measuring the name's speaking rate.
    voiced = np.flatnonzero(np.abs(wave) > .025 * np.max(np.abs(wave)))
    wave = wave[max(0, voiced[0] - int(sr*.14)):voiced[-1]+int(sr*.2)]
    gap = pause_after_name(wave,sr,lang,name) if name else None
    # The first noun is slower than the narration, with space to repeat it.
    rate = 2.85 if lang=="zh" else 1.48
    if gap:
        cut, silence = gap
        name_rate = 1.85 if lang=="zh" else 1.03
        name_seconds = max(.1, cut/sr - silence/2 - .14)
        name_speed = min(1., max(.65, name_rate * name_seconds / units(lang,name)))
        lead = stretch(wave[:cut],sr,name_speed,folder)
        rest = wave[cut:]
        words = body
        lead = np.r_[lead, np.zeros(int(sr*max(0,.88-silence)))]
    else:
        lead,rest,words = [],wave,sentence(job)
        if name:
            print("No separate name gap",lang,part,key,flush=True)
    speed = min(1.,max(.72,rate*len(rest)/sr/max(1,units(lang,words))))
    result = np.r_[lead,stretch(rest,sr,speed,folder),np.zeros(int(sr*.25))]
    wav = folder/"final.wav"
    sf.write(wav,result,sr)
    target.parent.mkdir(exist_ok=True,parents=True)
    subprocess.run(["ffmpeg","-loglevel","error","-y","-i",str(wav),"-af",
                    "loudnorm=I=-18:TP=-2:LRA=9","-ar","24000","-ac","1","-b:a","64k",str(target)],check=True)
    return round(float(subprocess.check_output(["ffprobe","-v","error","-show_entries",
          "format=duration","-of","csv=p=0",str(target)])),2)


def publish(all_jobs, output):
    manifests = {}
    with tempfile.TemporaryDirectory() as tmp:
        for job in all_jobs:
            lang,part,key,title,_ = job
            guide = part in ("guide", "train")
            base = output/("guide-voice" if guide else "lesson-voice")
            if part=="train":
                base = output/"train-voice"
            if lang=="en":
                base /= "en"
            if not guide:
                if lang=="zh" and key=="beluga/beluga":
                    key="polar/beluga"
                theme,animal=key.split("/")
                key=f"{theme}-{animal}-{part}"
            file=key+".mp3"
            dur=encode(job,Path(tmp),base/file)
            clips=manifests.setdefault(base,{"model":"Qwen3-TTS-1.7B-Base","speaker":"girl" if guide else "mixed","clips":{}})["clips"]
            data={"title":title} if guide else {"theme":theme,"id":animal,"part":part}
            if part=="train":
                data={"text":sentence(job)}
            clips[key]={"file":file,"dur":dur,"speaker":speaker(job),**data}
            print(lang,part,key,dur,flush=True)
    for base,manifest in manifests.items():
        index = base/"index.json"
        if index.exists():
            manifest["clips"] = {**json.loads(index.read_text())["clips"], **manifest["clips"]}
        index.write_text(json.dumps(manifest,ensure_ascii=False,indent=1)+"\n")

if __name__=="__main__":
    if "--savanna" in sys.argv:
        all_jobs = [j for j in resident_jobs() if j[2].startswith("savanna/")]
    elif "--residents" in sys.argv:
        all_jobs=list(resident_jobs())
    elif "--train" in sys.argv:
        all_jobs=list(train_jobs())
    else:
        all_jobs=list(jobs())
        all_jobs.extend(resident_jobs())
    if "--sample" in sys.argv:
        all_jobs = [j for j in all_jobs if j[2].endswith("/whale_shark")]
    todo=[j for j in all_jobs if not path(j).exists()]
    todo.sort(key=lambda j:(not (j[2]=="whale_shark/whale_shark" or j[2]=="aquarium/whale_shark"),estimate(j)))
    if todo:
        render(todo)
    missing = [j for j in all_jobs if not path(j).exists()]
    if missing:
        raise SystemExit(f"Re-run for {len(missing)} rejected clips")
    if "--sample" in sys.argv:
        publish(all_jobs, CACHE/"sample")
    elif "--publish" in sys.argv:
        publish(all_jobs, PARK/"assets")
